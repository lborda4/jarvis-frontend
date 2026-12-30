import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { readActiveSupportDraft, rememberActiveSupportDraft, clearActiveSupportDraft } from './activeSupportDraft'

const context = vi.hoisted(() => ({ company: 'company-a' as string | null, user: 'user-a' as string | null }))
vi.mock('./queryCache', () => ({ getActiveCompanyId: () => context.company }))
vi.mock('./persistentQueryCache', () => ({ queryCacheScope: () => context.user }))
beforeEach(() => {
  context.company = 'company-a'; context.user = 'user-a'
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  })
})
afterEach(() => vi.unstubAllGlobals())

it('retoma el mismo borrador despues de salir y permite seleccionar otro explicitamente', () => {
  rememberActiveSupportDraft('draft-1')
  expect(readActiveSupportDraft()).toBe('draft-1')
  rememberActiveSupportDraft('draft-2')
  expect(readActiveSupportDraft()).toBe('draft-2')
})
it('aisla el borrador por usuario y empresa', () => {
  rememberActiveSupportDraft('draft-1')
  context.company = 'company-b'
  expect(readActiveSupportDraft()).toBeNull()
  context.company = 'company-a'; context.user = 'user-b'
  expect(readActiveSupportDraft()).toBeNull()
  context.user = 'user-a'
  expect(readActiveSupportDraft()).toBe('draft-1')
})
it('enviar o eliminar otro documento no borra el pendiente seleccionado', () => {
  rememberActiveSupportDraft('draft-1')
  clearActiveSupportDraft('draft-2')
  expect(readActiveSupportDraft()).toBe('draft-1')
  clearActiveSupportDraft('draft-1')
  expect(readActiveSupportDraft()).toBeNull()
})
it('no guarda referencias sin usuario o sin empresa', () => {
  context.user = null
  rememberActiveSupportDraft('draft-1')
  expect(readActiveSupportDraft()).toBeNull()
  context.user = 'user-a'; context.company = null
  rememberActiveSupportDraft('draft-2')
  expect(readActiveSupportDraft()).toBeNull()
})
it('tolera almacenamiento bloqueado sin interrumpir el guardado del servidor', () => {
  vi.stubGlobal('localStorage', { getItem: () => { throw Error('blocked') }, setItem: () => { throw Error('blocked') } })
  expect(() => rememberActiveSupportDraft('draft-1')).not.toThrow()
  expect(readActiveSupportDraft()).toBeNull()
  expect(() => clearActiveSupportDraft('draft-1')).not.toThrow()
})
