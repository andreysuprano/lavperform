const READ_ERROR = 'Não conseguimos ler esta imagem. Tente outra.'
const MAX_SIDE = 2048

/** O Instagram só aceita JPEG, então PNG e WebP são convertidos antes do envio. */
export async function prepareMedia(file: File): Promise<File> {
  if (file.type !== 'image/png' && file.type !== 'image/webp') return file
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error(READ_ERROR)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error(READ_ERROR)
  // JPEG não tem transparência; o fundo branco evita áreas pretas.
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.9)
  )
  if (!blob) throw new Error(READ_ERROR)
  const name = `${file.name.replace(/\.[^.]+$/, '') || 'imagem'}.jpg`
  return new File([blob], name, { type: 'image/jpeg' })
}
