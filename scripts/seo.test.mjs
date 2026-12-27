import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
const pages = [
  { path: '/', file: 'index.html', heading: 'Facturación y nómina.', product: null },
  { path: '/siigo', file: 'siigo/index.html', heading: 'Automatización contable con Siigo', product: 'Jarvis para Siigo' },
  { path: '/facturacion-electronica', file: 'facturacion-electronica/index.html', heading: 'Facturación electrónica en Colombia', product: 'Facturación Jarvis' },
  { path: '/nomina-electronica', file: 'nomina-electronica/index.html', heading: 'La nómina de tu equipo,', product: 'Nómina electrónica Jarvis' },
]

for (const page of pages) {
  test(`${page.path} delivers complete, indexable HTML without executing JavaScript`, async () => {
    const html = await read(`dist/${page.file}`)
    const url = `https://www.jarviscol.com${page.path}`
    assert.equal([...html.matchAll(/<h1\b/g)].length, 1)
    assert.ok(html.includes(page.heading))
    assert.ok(html.includes('<details>'), 'FAQ answers must exist in the initial HTML')
    assert.ok(/<a\b[^>]*href="\/siigo"/.test(html))
    assert.ok(/<a\b[^>]*href="\/facturacion-electronica"/.test(html))
    assert.equal([...html.matchAll(/<title>/g)].length, 1)
    assert.equal([...html.matchAll(/rel="canonical"/g)].length, 1)
    assert.ok(html.includes(`<link rel="canonical" href="${url}"`))
    assert.ok(html.includes(`<meta property="og:url" content="${url}"`))
    assert.ok(html.includes('content="index, follow, max-image-preview:large"'))
    assert.ok(!html.includes('noindex'))
    assert.ok(!html.includes('<!--seo-head-->') && !html.includes('<!--app-html-->'))
    if (page.path === '/') {
      assert.ok(html.includes('Plantilla Mekano'))
      assert.ok(html.includes('Hasta 100 documentos soporte al mes en el plan inicial'))
      assert.ok(html.includes('La vista mensual muestra su equivalente aproximado'))
      for (const [, anchor] of html.matchAll(/href="#([^"]+)"/g)) {
        assert.ok(html.includes(`id="${anchor}"`), `Home anchor #${anchor} must have a target`)
      }
    }

    const match = html.match(/<script id="jarvis-structured-data" type="application\/ld\+json">([\s\S]*?)<\/script>/)
    assert.ok(match, 'Structured data must be delivered by the server')
    const graph = JSON.parse(match[1])['@graph']
    assert.equal(graph.find(item => item['@type'] === 'WebSite').name, 'Jarvis')
    assert.equal(graph.find(item => item['@type'] === 'Organization').name, 'Jarvis')
    assert.ok(html.includes('content="Jarvis"'))
    assert.ok(html.includes('/jarvis-social.png'))
    assert.ok(!/jenius/i.test(html), 'Public HTML must use the Jarvis brand')
    assert.equal(graph.find(item => item['@type'] === 'WebPage').url, url)
    const applications = graph.filter(item => item['@type'] === 'SoftwareApplication')
    assert.equal(applications.length, page.product ? 1 : 0)
    if (page.product) {
      assert.equal(applications[0].name, page.product)
      assert.equal(applications[0].url, url)
      assert.ok(graph.some(item => item['@type'] === 'BreadcrumbList'))
      const prices = applications[0].offers.map(offer => offer.price)
      assert.deepEqual(prices, page.path === '/siigo' ? [35000, 75000, 120000, 250000] : page.path === '/nomina-electronica' ? [129900, 225900, 720000] : [139900, 139900, 225900, 720000])
      if (page.path !== '/siigo') {
        for (const offer of applications[0].offers) {
          assert.equal(offer.priceSpecification.billingDuration, 'P1Y')
          assert.equal(offer.priceSpecification.price, offer.price)
          assert.ok(html.includes(`#${offer.url.split('#')[1]}"`) || html.includes(`id="${offer.url.split('#')[1]}"`))
        }
        assert.ok(!html.includes('$12.900') && !html.includes('$130.000'))
        assert.ok(html.includes('$60.000') && html.includes('$720.000'))
        assert.ok(html.includes('Pago anual de') && html.includes('Equivalente mensual'))
      }
    }
    assert.ok(!/<link[^>]+href="[^"]*\/App-[^"]+\.js"/.test(html), 'Private application modules must not be preloaded')
  })
}

test('private application fallback is excluded from indexing and contains no product metadata', async () => {
  const html = await read('dist/app.html')
  assert.ok(html.includes('content="noindex, follow"'))
  assert.ok(!html.includes('rel="canonical"'))
  assert.ok(!html.includes('application/ld+json'))
  assert.ok(!html.includes('landing-hero'))
})

test('sitemap includes only canonical public pages, with matching rewrites', async () => {
  const sitemap = await read('dist/sitemap.xml')
  const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url)
  assert.deepEqual(urls, pages.map(page => `https://www.jarviscol.com${page.path}`))
  const config = JSON.parse(await read('vercel.json'))
  for (const page of pages) {
    assert.equal(config.rewrites.find(rule => rule.source === page.path)?.destination, `/${page.file}`)
  }
  assert.equal(config.rewrites.at(-1).destination, '/app.html')
  const robots = await read('dist/robots.txt')
  assert.ok(robots.includes('Sitemap: https://www.jarviscol.com/sitemap.xml'))
  assert.ok(!robots.includes('Disallow: /'), 'Crawlers must be able to read public pages, assets and noindex instructions')
})

test('missing deployment assets never resolve to application HTML', async () => {
  const config = JSON.parse(await read('vercel.json'))
  const fallback = config.rewrites.at(-1)
  assert.equal(fallback.destination, '/app.html')
  const pattern = new RegExp(`^${fallback.source}$`)
  for (const path of ['/assets/salesInvoicePdf-old.js', '/assets/JarvisPdfViewer-old.js', '/assets/pdf.worker-old.mjs', '/assets/missing.css', '/assets']) {
    assert.ok(!pattern.test(path), `${path} must return a missing-file response, not app.html`)
  }
  for (const path of ['/factura-venta/abc', '/documento-soporte/abc', '/login', '/admin']) {
    assert.ok(pattern.test(path), `${path} must retain SPA navigation`)
  }
})
