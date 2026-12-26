const maxLogoBytes = 500 * 1024

/** NextPyme requires JPEG. Flatten PNG transparency onto the printed page's white background. */
export async function prepareCompanyLogo(file: File): Promise<File> {
  if (file.size > maxLogoBytes) throw new Error('El logo no puede superar 500 KB.')
  if (!['image/png', 'image/jpeg'].includes(file.type)) throw new Error('Selecciona una imagen PNG o JPG.')

  const bitmap = await createImageBitmap(file)
  try {
    if (!bitmap.width || !bitmap.height || bitmap.width > 4096 || bitmap.height > 4096 || bitmap.width * bitmap.height > 4000000)
      throw new Error('El logo debe tener máximo 4096 píxeles por lado y 4 megapíxeles.')
    if (file.type === 'image/jpeg') return file

    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('No se pudo preparar el logo. Intenta nuevamente.')
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0)

    for (const quality of [0.92, 0.85, 0.7, 0.55, 0.4]) {
      const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
      if (!jpeg || jpeg.type !== 'image/jpeg' || !jpeg.size)
        throw new Error('No se pudo convertir el logo PNG. Intenta con otra imagen PNG o JPG.')
      if (jpeg.size <= maxLogoBytes) return new File([jpeg], `${file.name.replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg', lastModified: file.lastModified })
    }
    throw new Error('El logo convertido supera 500 KB. Selecciona una imagen de menor tamaño.')
  } finally {
    bitmap.close()
  }
}
