export function sanitizeFileName(value: string): string {
  const withoutControls = Array.from(value, (character) =>
    character.charCodeAt(0) < 32 ? '_' : character,
  ).join('')
  const sanitized = withoutControls
    .trim()
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
  return sanitized || 'quote'
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = sanitizeFileName(fileName)
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}
