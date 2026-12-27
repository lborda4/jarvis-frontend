import { describe, expect, it, vi } from 'vitest'
import { ADVISOR_DEMO_SELECTION, selectCompany } from './selectCompany'
import { SIIGO_DEMO_PATH, SIIGO_DEMO_SELECTION } from '../constants/siigoDemo'

describe('selección de empresa del comercial', () => {
  const companies = [{ id: 'real', name: 'Empresa real', nit: '123' }, { id: 'second', name: 'Otra empresa', nit: '456' }]
  const setup = () => ({ companies, activeCompanyId: 'real', advisor: true, switchCompany: vi.fn().mockResolvedValue(undefined), navigate: vi.fn() })

  it('abre demo Siigo para asesor o admin sin solicitar una sesión de empresa al servidor', async () => {
    for (const advisor of [true, false]) {
      const state = { ...setup(), advisor, canOpenSiigoDemo: true }
      await selectCompany({ ...state, selection: SIIGO_DEMO_SELECTION })
      expect(state.navigate).toHaveBeenCalledWith(SIIGO_DEMO_PATH)
      expect(state.switchCompany).not.toHaveBeenCalled()
    }
  })

  it('sale de la demo local hacia la empresa del administrador aunque ya sea la activa', async () => {
    const state = { ...setup(), advisor: false, fromSiigoDemo: true }
    await selectCompany({ ...state, selection: 'real' })
    expect(state.switchCompany).not.toHaveBeenCalled()
    expect(state.navigate).toHaveBeenCalledWith('/inicio')
  })

  it('no ofrece la demo local a roles sin acceso comercial o de administración', async () => {
    const state = { ...setup(), advisor: false }
    await expect(selectCompany({ ...state, selection: SIIGO_DEMO_SELECTION })).rejects.toThrow()
    expect(state.navigate).not.toHaveBeenCalled()
  })

  it('permite al administrador entrar en la demo desde el selector usando una sesión normal', async () => {
    const state = { ...setup(), advisor: false, companies: [...companies, { id: 'demo', name: 'Empresa demo', nit: '900', isDemo: true }] }
    await selectCompany({ ...state, selection: 'demo' })
    expect(state.switchCompany).toHaveBeenCalledWith('demo')
    expect(state.navigate).toHaveBeenCalledWith('/inicio')
  })

  it('abre la demo sin cambiar el token ni seleccionar una empresa operativa', async () => {
    const state = setup()
    await selectCompany({ ...state, selection: ADVISOR_DEMO_SELECTION })
    expect(state.switchCompany).not.toHaveBeenCalled()
    expect(state.navigate).toHaveBeenCalledWith('/asesor/demo')
  })

  it('vuelve desde la demo a la empresa activa sin solicitar otro token', async () => {
    const state = setup()
    await selectCompany({ ...state, selection: 'real' })
    expect(state.switchCompany).not.toHaveBeenCalled()
    expect(state.navigate).toHaveBeenCalledWith('/inicio')
  })

  it('cambia la sesión antes de abrir otra empresa y no navega ante errores', async () => {
    const state = setup()
    await selectCompany({ ...state, selection: 'second' })
    expect(state.switchCompany).toHaveBeenCalledWith('second')
    expect(state.navigate).toHaveBeenCalledWith('/inicio')
    state.navigate.mockClear()
    state.switchCompany.mockRejectedValueOnce(new Error('Sin acceso'))
    await expect(selectCompany({ ...state, selection: 'second' })).rejects.toThrow('Sin acceso')
    expect(state.navigate).not.toHaveBeenCalled()
  })

  it('cambia del tenant demo a cualquiera de las empresas reales vinculadas', async () => {
    for (const company of companies) {
      const state = { ...setup(), activeCompanyId: 'shared-demo-company' }
      await selectCompany({ ...state, selection: company.id })
      expect(state.switchCompany).toHaveBeenCalledWith(company.id)
      expect(state.navigate).toHaveBeenCalledWith('/inicio')
    }
  })

  it('rechaza opciones ajenas y mantiene el cambio normal sin redirección', async () => {
    const state = setup()
    await expect(selectCompany({ ...state, selection: 'other' })).rejects.toThrow()
    expect(state.switchCompany).not.toHaveBeenCalled()
    await selectCompany({ ...state, advisor: false, selection: 'second' })
    expect(state.switchCompany).toHaveBeenCalledWith('second')
    expect(state.navigate).not.toHaveBeenCalled()
  })
})
