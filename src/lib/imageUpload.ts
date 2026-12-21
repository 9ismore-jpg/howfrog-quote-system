/**
 * Read and lightly compress an uploaded photo so multi-megabyte photos stay crisp
 * on A4 prints while remaining fast & compact inside IndexedDB.
 */
export async function readPhotoAsDataUrl(
  file: File,
  maxDimension = 1400,
): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new Error('无法读取所选图片文件。'))
    reader.readAsDataURL(file)
  })

  if (!rawUrl.startsWith('data:image/')) {
    throw new Error('请选择有效的图片文件（JPG / PNG / WebP）。')
  }

  // Keep small files (< 350 KB) or SVGs untouched to preserve transparency / crispness
  if (file.size <= 350 * 1024 || file.type === 'image/svg+xml') {
    return rawUrl
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('图片解码失败'))
      el.src = rawUrl
    })

    const ratio = Math.min(1, maxDimension / Math.max(img.width, img.height))
    const targetW = Math.max(1, Math.round(img.width * ratio))
    const targetH = Math.max(1, Math.round(img.height * ratio))

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) return rawUrl

    ctx.drawImage(img, 0, 0, targetW, targetH)
    const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
    return canvas.toDataURL(mime, 0.88)
  } catch {
    return rawUrl
  }
}
