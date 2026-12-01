export function openableUrl(raw: string): string | null {
  const value = raw.trim()
  if (!value) return null
  try {
    const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(value)
    const parsed = new URL(hasScheme ? value : `https://${value}`)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
      ? parsed.href
      : null
  } catch {
    return null
  }
}
