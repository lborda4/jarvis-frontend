import type { AuthCompany } from '../types/auth'
import { SIIGO_DEMO_PATH, SIIGO_DEMO_SELECTION } from '../constants/siigoDemo'

export const ADVISOR_DEMO_SELECTION = '__advisor_demo__'

export async function selectCompany({
  selection, companies, activeCompanyId, advisor, canOpenSiigoDemo = advisor, fromSiigoDemo = false, switchCompany, navigate,
}: {
  selection: string
  companies: AuthCompany[]
  activeCompanyId?: string
  advisor: boolean
  canOpenSiigoDemo?: boolean
  fromSiigoDemo?: boolean
  switchCompany: (companyId: string) => Promise<void>
  navigate: (path: string) => void
}): Promise<void> {
  if (selection === SIIGO_DEMO_SELECTION && canOpenSiigoDemo) {
    navigate(SIIGO_DEMO_PATH)
    return
  }
  if (selection === ADVISOR_DEMO_SELECTION && advisor) {
    navigate('/asesor/demo')
    return
  }
  if (!companies.some(company => company.id === selection)) {
    throw new Error('La empresa seleccionada no está disponible.')
  }
  if (selection !== activeCompanyId) await switchCompany(selection)
  if (fromSiigoDemo || advisor || companies.some(company => company.id === selection && company.isDemo)) navigate('/inicio')
}
