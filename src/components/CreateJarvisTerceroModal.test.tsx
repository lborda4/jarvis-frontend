import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import CreateJarvisTerceroModal from './CreateJarvisTerceroModal'
import type { JarvisTercero } from '../types/jarvis'

it.each([undefined, { id: 'existing' } as JarvisTercero])('ofrece autocompletar al crear y al editar', editingTercero => {
  const html = renderToStaticMarkup(<CreateJarvisTerceroModal isOpen onClose={vi.fn()} editingTercero={editingTercero} />)
  expect(html).toContain('Autocompletar')
  expect(html).toContain('Residencia fiscal en Colombia')
  expect(html).toContain('value="non_resident"')
  expect(html).toContain('value="resident"')
  expect(html).toContain('Sin definir')
})

it('mantiene el formulario de Siigo sin el dato fiscal exclusivo de Jarvis', () => {
  const html = renderToStaticMarkup(<CreateJarvisTerceroModal isOpen onClose={vi.fn()} provider="SIIGO" />)
  expect(html).not.toContain('tercero-fiscal-residence')
})
