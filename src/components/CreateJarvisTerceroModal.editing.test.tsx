import { type ReactNode, Children, isValidElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import CreateJarvisTerceroModal from './CreateJarvisTerceroModal'
import type { JarvisTercero } from '../types/jarvis'

const harness = vi.hoisted(() => ({
  cursor: 0, values: new Map<number, unknown>(), deps: new Map<number, unknown[]>(),
  effects: [] as (() => unknown)[], fields: new Map<string, { value: string; onChange: (event: { target: { value: string } }) => void }>(),
  close: undefined as (() => void) | undefined, cancel: undefined as (() => void) | undefined,
  lookupClick: undefined as (() => void) | undefined,
  submit: undefined as ((event: { preventDefault: () => void }) => Promise<void>) | undefined,
  update: vi.fn(), create: vi.fn(), lookup: vi.fn(),
}))

vi.mock('react', async importOriginal => {
  const actual = await importOriginal<typeof import('react')>()
  return { ...actual,
    useState: <T,>(initial: T | (() => T)) => {
      const index = harness.cursor++
      if (!harness.values.has(index)) harness.values.set(index, typeof initial === 'function' ? (initial as () => T)() : initial)
      return [harness.values.get(index), (next: T | ((value: T) => T)) => harness.values.set(index, typeof next === 'function' ? (next as (value: T) => T)(harness.values.get(index) as T) : next)]
    },
    useRef: <T,>(initial: T) => {
      const index = harness.cursor++
      if (!harness.values.has(index)) harness.values.set(index, { current: initial })
      return harness.values.get(index)
    },
    useEffect: (effect: () => unknown, deps: unknown[]) => {
      const index = harness.cursor++, previous = harness.deps.get(index)
      if (!previous || deps.some((value, i) => value !== previous[i])) {
        harness.effects.push(effect)
        harness.deps.set(index, deps)
      }
    },
  }
})
vi.mock('../services/jarvisService', () => ({
  updateJarvisTercero: harness.update, createJarvisTercero: harness.create, lookupJarvisTerceroByNit: harness.lookup,
  fetchJarvisDocumentIdentifications: async () => ({ items: [{ id: 6, code: '31', name: 'NIT' }, { id: 3, code: '13', name: 'Cedula de ciudadania' }] }),
  fetchJarvisTypeLiabilities: async () => ({ items: [{ id: 117, code: 'R-99-PN', name: 'No aplica' }] }),
  fetchJarvisTypeRegimes: async () => ({ items: [{ id: 2, code: '49', name: 'No responsable de IVA' }] }),
  fetchJarvisMunicipalities: async () => ({ items: [{ id: 149, code: '11001', name: 'Bogota' }] }), fetchJarvisTerceros: async () => ({ items: [] }),
}))
vi.mock('./Modal', () => ({ default: ({ children, onClose }: { children: ReactNode; onClose: () => void }) => {
  harness.close = onClose
  const visit = (nodes: ReactNode) => Children.forEach(nodes, node => {
    if (!isValidElement(node)) return
    const props = node.props as { id?: string; value?: string; onChange?: unknown; onSubmit?: typeof harness.submit; children?: ReactNode }
    if (props.id && props.onChange) harness.fields.set(props.id, props as never)
    if (node.type === 'form') harness.submit = props.onSubmit
    visit(props.children)
  })
  visit(children)
  return <div>{children}</div>
} }))
vi.mock('./Button', () => ({ default: ({ children, onClick }: { children: ReactNode; onClick?: () => void }) => {
  if (children === 'Cancelar') harness.cancel = onClick
  if (Children.toArray(children).includes('Autocompletar')) harness.lookupClick = onClick
  return <button type="button">{children}</button>
} }))
vi.mock('./Autocomplete', () => ({ default: () => null }))

const original = {
  id: 'supplier', document_type: 'NIT', type_document_identification_id: 6,
  document_number: '900123456', check_digit: '1', name: 'Proveedor original',
  is_non_resident: false, branch_code: 0, tax_responsibility: 'R-99-PN', tax_regime: '49', type_regime_id: 2,
  email: 'original@example.com', phone: '3001234567', address: 'Direccion original',
  municipality_id: 149,
  copy_emails: ['copia@example.com'],
} as JarvisTercero
let tercero: JarvisTercero
const onClose = vi.fn(), onCreated = vi.fn()
function render() {
  harness.cursor = 0
  renderToStaticMarkup(<CreateJarvisTerceroModal isOpen editingTercero={tercero} onClose={onClose} onCreated={onCreated} />)
  harness.effects.splice(0).forEach(effect => effect())
}
async function open() {
  render()
  await vi.waitFor(() => {
    render()
    expect(harness.fields.get('tercero-document-type')?.value).toBe(6)
  })
}
function change(id: string, value: string) {
  harness.fields.get(id)!.onChange({ target: { value } })
  render()
}
beforeEach(() => {
  vi.clearAllMocks()
  harness.values.clear(); harness.deps.clear(); harness.fields.clear(); harness.effects = []
  tercero = structuredClone(original)
  harness.lookup.mockResolvedValue({ found: true, document_number: '900123456', check_digit: '1', name: 'Datos autocompletados', email: 'nuevo@example.com' })
  harness.update.mockImplementation(async (_id, request) => ({ tercero: { ...tercero, ...request } }))
})

it.each(['X', 'Cancelar'])('descarta los cambios al cerrar con %s y conserva el tercero original', async closeWith => {
  await open()
  change('tercero-name', 'Nombre sin guardar')
  change('tercero-phone', '3117654321')
  change('tercero-fiscal-residence', 'non_resident')
  expect(harness.fields.get('tercero-name')!.value).toBe('Nombre sin guardar')
  expect(tercero).toEqual(original)
  ;(closeWith === 'X' ? harness.close : harness.cancel)!()
  render()
  expect(harness.fields.get('tercero-name')!.value).toBe(original.name)
  expect(harness.fields.get('tercero-phone')!.value).toBe(original.phone)
  expect(harness.fields.get('tercero-fiscal-residence')!.value).toBe('resident')
  expect(harness.update).not.toHaveBeenCalled()
  expect(harness.create).not.toHaveBeenCalled()
  expect(onCreated).not.toHaveBeenCalled()
  expect(onClose).toHaveBeenCalledOnce()
})

it('descarta tambien los datos autocompletados al cerrar sin guardar', async () => {
  await open()
  await harness.lookupClick!()
  render()
  expect(harness.fields.get('tercero-name')!.value).toBe('Datos autocompletados')
  harness.close!()
  render()
  expect(harness.fields.get('tercero-name')!.value).toBe(original.name)
  expect(tercero).toEqual(original)
  expect(harness.update).not.toHaveBeenCalled()
  expect(onCreated).not.toHaveBeenCalled()
})

it('actualiza una sola vez y notifica los datos nuevos al guardar cambios', async () => {
  await open()
  change('tercero-name', 'Nombre guardado')
  expect(harness.update).not.toHaveBeenCalled()
  await harness.submit!({ preventDefault: vi.fn() })
  expect(harness.update).toHaveBeenCalledExactlyOnceWith('supplier', expect.objectContaining({ name: 'Nombre guardado' }))
  expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ name: 'Nombre guardado' }))
  expect(onClose).toHaveBeenCalledOnce()
  expect(tercero).toEqual(original)
})

it('mantiene visible el DV al elegir cedula y lo incluye al guardar', async () => {
  await open()
  change('tercero-document-type', '3')
  expect(harness.fields.get('tercero-check-digit')!.value).toBe('1')
  change('tercero-check-digit', '8')
  await harness.submit!({ preventDefault: vi.fn() })
  expect(harness.update).toHaveBeenCalledWith('supplier', expect.objectContaining({ document_type: 'CC', type_document_identification_id: 3, check_digit: '8' }))
})

it.each([undefined, null, '', '   '])('autocompletar conserva campos existentes cuando recibe valores vacios: %s', async empty => {
  await open()
  change('tercero-document-type', '3')
  harness.lookup.mockResolvedValue({ found: true, document_number: empty, check_digit: empty, name: 'Nombre consultado', email: empty, phone: empty, address: empty, cityCode: empty, cityName: empty })
  await harness.lookupClick!()
  render()
  expect(harness.fields.get('tercero-name')!.value).toBe('Nombre consultado')
  expect(harness.fields.get('tercero-document-number')!.value).toBe(original.document_number)
  expect(harness.fields.get('tercero-check-digit')!.value).toBe(original.check_digit)
  expect(harness.fields.get('tercero-email')!.value).toBe(original.email)
  expect(harness.fields.get('tercero-phone')!.value).toBe(original.phone)
  expect(harness.fields.get('tercero-address')!.value).toBe(original.address)
  expect(harness.fields.get('tercero-municipality')!.value).toMatchObject({ id: 149 })
  expect(harness.update).not.toHaveBeenCalled()
})
