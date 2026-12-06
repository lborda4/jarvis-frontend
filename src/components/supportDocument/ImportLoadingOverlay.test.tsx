import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import ImportLoadingOverlay from './ImportLoadingOverlay'

describe('loader con avance', () => {
  it('muestra el conteo y una barra accesible con el progreso real', () => {
    const html = renderToStaticMarkup(<ImportLoadingOverlay title="Consultando tus facturas" tips={[]} progress={{ processed: 33, total: 45, label: 'facturas procesadas' }} />)
    expect(html).toContain('<strong>33</strong> de <strong>45</strong> facturas procesadas')
    expect(html).toContain('value="33" max="45" aria-label="facturas procesadas"')
    expect(html).toContain('73% completado')
    expect(html).not.toContain('import-loading-overlay__pulse')
  })

  it('conserva el loader sin porcentaje cuando todavía no se conoce el total', () => {
    const html = renderToStaticMarkup(<ImportLoadingOverlay title="Validando Excel…" tips={[]} />)
    expect(html).toContain('import-loading-overlay__pulse')
    expect(html).not.toContain('<progress')
    expect(html).not.toContain('% completado')
  })

  it('mantiene el indicador dentro del total del lote', () => {
    const html = renderToStaticMarkup(<ImportLoadingOverlay title="Preparando descarga…" tips={[]} progress={{ processed: 12, total: 10 }} />)
    expect(html).toContain('value="10" max="10"')
    expect(html).toContain('100% completado')
  })
})
