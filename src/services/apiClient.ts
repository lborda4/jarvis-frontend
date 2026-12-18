import { invalidateBusinessReads } from './businessCacheInvalidation'
import { isSiigoTokenPlanCode } from '../types/integration'
import { isPanelPath } from '../utils/panelScope'
import { radianVerificationError } from '../utils/radianVerificationError'
import { dianRejectionError } from '../utils/dianRejectionError'
import { CLIENT_ERROR_FALLBACK, clientFacingError } from '../utils/clientFacingError'
import { blockedSubscriptionRequest } from './subscriptionAccessStore'
import { companyQueryKey, getActiveCompanyId, peekCachedQuery } from './queryCache'
import axios, {
  type AxiosError,
  type InternalAxiosRequestConfig,
} from 'axios'
import { API_BASE_URL } from '../constants/api'
import { extractAuthTokens } from '../utils/authTokens'
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  notifySessionExpired,
  setTokens,
} from './authStorage'
import { isAuthRequestUrl } from '../constants/authEndpoints'

export { API_BASE_URL }

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Administración de Bold para una empresa seleccionada; el servidor valida permisos. */
    boldAdministration?: boolean
  }
}

const API_REQUEST_TIMEOUT_MS = 30_000

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_REQUEST_TIMEOUT_MS,
})

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
}

let refreshPromise: Promise<string | null> | null = null

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken()

  if (!refreshToken) {
    clearTokens()
    return null
  }

  if (!refreshPromise) {
    refreshPromise = axios
      .post(
        `${API_BASE_URL}/auth/refresh`,
        { refreshToken, ...(isPanelPath() ? { context: 'panel' } : {}) },
        { timeout: API_REQUEST_TIMEOUT_MS },
      )
      .then((response) => {
        const tokens = extractAuthTokens(response.data)

        if (!tokens) {
          clearTokens()
          return null
        }

        setTokens(tokens)
        return tokens.accessToken
      })
      .catch(() => {
        clearTokens()
        notifySessionExpired()
        return null
      })
      .finally(() => {
        refreshPromise = null
      })
  }

  return refreshPromise
}

apiClient.interceptors.request.use((config) => {
  const requestUrl = config.url ?? ''
  const requestPath = new URL(requestUrl, `${config.baseURL ?? API_BASE_URL}/`).pathname
  const blocked = blockedSubscriptionRequest(getActiveCompanyId(), config.method ?? 'get', requestPath)
  if (blocked) throw new Error(blocked)
  if (/^\/(?:bold|integrations\/bold)(?:\/|$)/i.test(requestPath)) {
    const providers = peekCachedQuery<{ providers: string[] }>(
      companyQueryKey(['integrations', 'providers']),
    )?.providers
    if (!config.boldAdministration && providers?.includes('JARVIS') && !providers.includes('SIIGO')) {
      throw new axios.CanceledError('La integración Jarvis no permite peticiones a Bold.')
    }
  }
  // No sale ninguna petición SIIGO sin integración confirmada para la empresa activa.
  if (/\/integrations\/siigo(?:[/?#]|$)/.test(requestUrl)) {
    const integration = peekCachedQuery<{ providers: string[]; siigoPlanCode?: string | null }>(
      companyQueryKey(['integrations', 'providers']),
    )
    if (isSiigoTokenPlanCode(integration?.siigoPlanCode)) {
      throw new axios.CanceledError('Tu token no incluye causación ni conexión contable con Siigo.')
    }
    if (!getActiveCompanyId() || !integration?.providers.includes('SIIGO')) {
      throw new axios.CanceledError('La empresa activa no tiene integración SIIGO confirmada.')
    }
  }

  if (isAuthRequestUrl(requestUrl)) {
    return config
  }

  const accessToken = getAccessToken()

  if (accessToken) {
    config.headers.set('Authorization', `Bearer ${accessToken}`)
  }

  return config
})

apiClient.interceptors.response.use(
  (response) => {
    invalidateBusinessReads(response.config.method ?? 'get', response.config.url ?? '')
    return response
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as RetriableRequestConfig | undefined

    if (
      !originalRequest ||
      error.response?.status !== 401 ||
      originalRequest._retry ||
      isAuthRequestUrl(originalRequest.url)
    ) {
      return Promise.reject(error)
    }

    originalRequest._retry = true

    const newAccessToken = await refreshAccessToken()

    if (!newAccessToken) {
      notifySessionExpired()
      return Promise.reject(error)
    }

    originalRequest.headers.set('Authorization', `Bearer ${newAccessToken}`)
    return apiClient(originalRequest)
  },
)

export function getApiErrorMessage(
  error: unknown,
  fallbackMessage: string,
): string {
  const sanitize = (message: string) =>
    clientFacingError(message, fallbackMessage)
      .replace(/NEXTPYME_API_TOKEN/gi, 'el token de integración')
      .replace(/\s*(?:en|a|de|hacia|vía|via)\s+Next\s*Pyme\b/gi, '')
      .replace(/\bNext\s*Pyme\b/gi, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+([.,;:])/g, '$1')
      .replace(/\.\s*\./g, '.')
      .trim()

  if (axios.isAxiosError(error)) {
    const dianMessage = dianRejectionError(error.response?.data)
    if (dianMessage) return dianMessage
    if ((error.response?.status ?? 0) >= 500) return radianVerificationError(error.response?.data) ?? CLIENT_ERROR_FALLBACK
    const data = error.response?.data

    if (typeof data === 'object' && data !== null && 'message' in data) {
      const message = data.message
      if (typeof message === 'string') return sanitize(message) || fallbackMessage
      if (Array.isArray(message)) {
        const joined = message
          .filter((item): item is string => typeof item === 'string')
          .join(', ')
        return sanitize(joined) || fallbackMessage
      }
    }

    // Un cuerpo de respuesta en texto plano NO se muestra: nuestro backend
    // siempre responde el error como JSON { message }, así que un string
    // viene de otra capa (el 404 "Cannot GET /ruta" de Express, una página de
    // error de un proxy, HTML de nginx) y son mensajes técnicos que exponen
    // rutas internas y no le dicen nada al usuario. Se cae al mensaje por
    // estado o al fallback de quien llama.
    if (error.response?.status) {
      return sanitize(fallbackMessage) || CLIENT_ERROR_FALLBACK
    }

    if (error.code === 'ERR_NETWORK') {
      return 'No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo.'
    }

    return sanitize(error.message) || fallbackMessage
  }

  if (error instanceof Error) {
    return sanitize(error.message) || fallbackMessage
  }

  return fallbackMessage
}

export function requireDocumentId(
  documentId: string | null | undefined,
): string {
  const normalizedDocumentId = documentId?.trim()

  if (!normalizedDocumentId) {
    throw new Error(
      'No se encontró el documentId. Vuelva a cargar el archivo XML.',
    )
  }

  return normalizedDocumentId
}
