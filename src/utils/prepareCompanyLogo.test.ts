import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { prepareCompanyLogo } from './prepareCompanyLogo'

const bitmap = { width: 800, height: 400, close: vi.fn() }
const context = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() }
const canvas = { width: 0, height: 0, getContext: vi.fn(() => context), toBlob: vi.fn() }
const decode = vi.fn()
const createElement = vi.fn(() => canvas)
const png = () => new File(['png'], 'mi.logo.PNG', { type: 'image/png', lastModified: 123 })

beforeEach(() => {
  vi.clearAllMocks()
  bitmap.width = 800; bitmap.height = 400
  context.fillStyle = ''
  canvas.getContext.mockReturnValue(context)
  decode.mockResolvedValue(bitmap)
  canvas.toBlob.mockImplementation((callback: BlobCallback) => callback(new Blob(['jpeg'], { type: 'image/jpeg' })))
  vi.stubGlobal('createImageBitmap', decode)
  vi.stubGlobal('document', { createElement })
})
afterEach(() => vi.unstubAllGlobals())

it('convierte PNG a un archivo JPG real, preserva dimensiones y aplana la transparencia en blanco', async () => {
  const file = await prepareCompanyLogo(png())
  expect(file.name).toBe('mi.logo.jpg')
  expect(file.type).toBe('image/jpeg')
  expect(await file.text()).toBe('jpeg')
  expect(file.lastModified).toBe(123)
  expect([canvas.width, canvas.height]).toEqual([800, 400])
  expect(context.fillStyle).toBe('white')
  expect(context.fillRect).toHaveBeenCalledWith(0, 0, 800, 400)
  expect(context.drawImage).toHaveBeenCalledWith(bitmap, 0, 0)
  expect(context.fillRect.mock.invocationCallOrder[0]).toBeLessThan(context.drawImage.mock.invocationCallOrder[0])
  expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.92)
  expect(bitmap.close).toHaveBeenCalledOnce()
})

it('conserva el JPG original sin volver a comprimirlo', async () => {
  const file = new File(['jpeg'], 'logo.jpg', { type: 'image/jpeg' })
  expect(await prepareCompanyLogo(file)).toBe(file)
  expect(createElement).not.toHaveBeenCalled()
  expect(bitmap.close).toHaveBeenCalledOnce()
})

it('reduce la calidad si la conversión supera el límite del servidor', async () => {
  canvas.toBlob.mockImplementationOnce((callback: BlobCallback) => callback(new Blob([new Uint8Array(500 * 1024 + 1)], { type: 'image/jpeg' })))
  const file = await prepareCompanyLogo(png())
  expect(file.size).toBeLessThanOrEqual(500 * 1024)
  expect(canvas.toBlob).toHaveBeenNthCalledWith(2, expect.any(Function), 'image/jpeg', 0.85)
})

it.each([
  [4097, 1], [2001, 2000], [0, 400],
])('rechaza dimensiones inválidas %s × %s y libera la imagen', async (width, height) => {
  bitmap.width = width; bitmap.height = height
  await expect(prepareCompanyLogo(png())).rejects.toThrow('4 megapíxeles')
  expect(bitmap.close).toHaveBeenCalledOnce()
  expect(createElement).not.toHaveBeenCalled()
})

it('rechaza tipos no admitidos e imágenes de más de 500 KB antes de decodificar', async () => {
  await expect(prepareCompanyLogo(new File(['svg'], 'logo.svg', { type: 'image/svg+xml' }))).rejects.toThrow('PNG o JPG')
  await expect(prepareCompanyLogo(new File([new Uint8Array(500 * 1024 + 1)], 'logo.png', { type: 'image/png' }))).rejects.toThrow('500 KB')
  expect(decode).not.toHaveBeenCalled()
})

it('no sube un PNG si el navegador falla al exportar JPG', async () => {
  canvas.toBlob.mockImplementation((callback: BlobCallback) => callback(new Blob(['png'], { type: 'image/png' })))
  await expect(prepareCompanyLogo(png())).rejects.toThrow('No se pudo convertir')
  expect(bitmap.close).toHaveBeenCalledOnce()
})

it('informa si la conversión sigue excediendo el límite y libera la imagen', async () => {
  canvas.toBlob.mockImplementation((callback: BlobCallback) => callback(new Blob([new Uint8Array(500 * 1024 + 1)], { type: 'image/jpeg' })))
  await expect(prepareCompanyLogo(png())).rejects.toThrow('convertido supera 500 KB')
  expect(bitmap.close).toHaveBeenCalledOnce()
})

it('libera el bitmap si no se puede crear el contexto de dibujo', async () => {
  canvas.getContext.mockReturnValueOnce(null as unknown as typeof context)
  await expect(prepareCompanyLogo(png())).rejects.toThrow('No se pudo preparar')
  expect(bitmap.close).toHaveBeenCalledOnce()
})
