export const MAX_LOGO_SIZE_BYTES = 2 * 1024 * 1024 // 2 MB

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string; status?: number }

export function isValidEmail(value: string): boolean {
  if (!value || value.length === 0 || value.length > 254) return false
  const parts = value.split('@')
  if (parts.length !== 2) return false
  const [local, domain] = parts
  if (local.length === 0 || domain.length < 3) return false
  if (!domain.includes('.')) return false
  if (domain.startsWith('.') || domain.endsWith('.')) return false
  return /^[^\s@]+$/.test(local) && /^[^\s@.]+(\.[^\s@.]+)+$/.test(domain)
}

export function formatUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim()
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed
  }
  return `https://${trimmed}`
}

function isDisallowedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase()
  if (!lower || !lower.includes('.')) return true
  if (lower === 'localhost' || lower.endsWith('.local') || lower.endsWith('.internal')) return true
  if (/^(127\.|10\.|192\.168\.|0\.|169\.254\.)/.test(lower)) return true
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(lower)) return true
  if (lower.startsWith('[') || lower.includes(':')) return true
  if (lower.startsWith('.') || lower.endsWith('.') || lower.includes('..')) return true
  if (!/^[a-z0-9.-]+$/i.test(lower)) return true
  const labels = lower.split('.')
  const tld = labels[labels.length - 1]
  if (!tld || tld.length < 2 || !/^[a-z]{2,}$/i.test(tld)) return true
  return labels.some((label) => !label || label.startsWith('-') || label.endsWith('-'))
}

function parseAndValidateHttpUrl(raw: string, fieldLabel: string): ValidationResult<string> {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { ok: true, value: '' }
  }
  if (trimmed.length > 300) {
    return { ok: false, error: `${fieldLabel} maksimal 300 karakter.` }
  }
  if (/\s/.test(trimmed)) {
    return { ok: false, error: `${fieldLabel} tidak boleh mengandung spasi.` }
  }

  // Reject explicit non-http(s) schemes like javascript:, data:, ftp:, etc.
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return { ok: false, error: `${fieldLabel} harus menggunakan protokol http:// atau https://.` }
  }

  const candidate = formatUrl(trimmed)
  let parsed: URL
  try {
    parsed = new URL(candidate)
  } catch {
    return { ok: false, error: `Format ${fieldLabel} tidak valid.` }
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: `${fieldLabel} harus menggunakan protokol http:// atau https://.` }
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: `${fieldLabel} tidak boleh berisi kredensial.` }
  }
  if (isDisallowedHostname(parsed.hostname)) {
    return { ok: false, error: `Domain pada ${fieldLabel} tidak valid.` }
  }

  return { ok: true, value: parsed.toString() }
}

export function validateWebsiteUrl(raw: string): ValidationResult<string> {
  return parseAndValidateHttpUrl(raw, 'URL website')
}

export function validateBrandName(raw: string): ValidationResult<string> {
  const trimmed = (raw || '').trim()
  if (!trimmed) {
    return { ok: false, error: 'Nama brand atau usaha tidak boleh kosong.' }
  }
  if (trimmed.length > 120) {
    return { ok: false, error: 'Nama brand atau usaha maksimal 120 karakter.' }
  }
  return { ok: true, value: trimmed }
}

export function validateSlogan(raw: string): ValidationResult<string> {
  const trimmed = (raw || '').trim()
  if (trimmed.length > 250) {
    return { ok: false, error: 'Slogan maksimal 250 karakter.' }
  }
  return { ok: true, value: trimmed }
}

export function validateGithubUsername(raw: string): ValidationResult<string> {
  const cleaned = (raw || '').trim().replace(/^@+/, '')
  if (!cleaned) {
    return { ok: true, value: '' }
  }
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/.test(cleaned)) {
    return {
      ok: false,
      error:
        'Format username GitHub tidak valid. Gunakan 1–39 karakter huruf, angka, atau tanda hubung tunggal (tanpa spasi atau @).',
    }
  }
  return { ok: true, value: cleaned }
}

export function validateLogoUrl(raw: string): ValidationResult<string> {
  const trimmed = (raw || '').trim()
  if (!trimmed) {
    return { ok: true, value: '' }
  }
  if (/^blob:/i.test(trimmed) || /^data:/i.test(trimmed)) {
    return {
      ok: false,
      error: 'URL logo lokal sementara (blob/data URL) tidak dapat disimpan. Unggah file logo terlebih dahulu.',
    }
  }
  if (/^\/api\/sponsors\/logo\/[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return { ok: true, value: trimmed }
  }
  if (/^\/uploads\/sponsors\/logos\/[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return { ok: true, value: trimmed }
  }
  return parseAndValidateHttpUrl(trimmed, 'URL logo')
}

export function validateLogoPath(raw: string): ValidationResult<string> {
  const trimmed = (raw || '').trim()
  if (!trimmed) {
    return { ok: true, value: '' }
  }
  if (/^\/api\/sponsors\/logo\/[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return { ok: true, value: trimmed }
  }
  if (/^[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return { ok: true, value: trimmed }
  }
  return { ok: false, error: 'Format logo_path tidak valid.' }
}

export interface ValidatedLogoFile {
  bytes: Uint8Array
  contentType: string
  ext: string
}

function startsWithBytes(buf: Uint8Array, sig: number[]): boolean {
  if (buf.length < sig.length) return false
  for (let i = 0; i < sig.length; i++) {
    if (buf[i] !== sig[i]) return false
  }
  return true
}

function detectImageByMagicBytes(bytes: Uint8Array): { contentType: string; ext: string } | null {
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { contentType: 'image/png', ext: 'png' }
  }
  // JPEG: FF D8 FF
  if (startsWithBytes(bytes, [0xff, 0xd8, 0xff])) {
    return { contentType: 'image/jpeg', ext: 'jpg' }
  }
  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { contentType: 'image/webp', ext: 'webp' }
  }
  return null
}

function isSafeSvg(bytes: Uint8Array): boolean {
  const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes).trim()
  if (!/<svg[\s>]/i.test(text) || !/<\/svg>/i.test(text)) {
    return false
  }
  if (/<\s*script\b/i.test(text)) return false
  if (/<\s*foreignObject\b/i.test(text)) return false
  if (/\bon[a-z]+\s*=/i.test(text)) return false
  if (/javascript\s*:/i.test(text)) return false
  return true
}

export async function validateLogoFile(file: File): Promise<ValidationResult<ValidatedLogoFile>> {
  if (!file || typeof file.arrayBuffer !== 'function') {
    return { ok: false, status: 400, error: 'File logo tidak valid.' }
  }
  if (file.size <= 0) {
    return { ok: false, status: 400, error: 'File logo kosong.' }
  }
  if (file.size > MAX_LOGO_SIZE_BYTES) {
    return { ok: false, status: 413, error: 'Ukuran file logo maksimal 2 MB.' }
  }

  const allowedMimes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml'])
  if (file.type && !allowedMimes.has(file.type.toLowerCase())) {
    return {
      ok: false,
      status: 400,
      error: 'Format file logo harus berupa PNG, JPEG, WebP, atau SVG.',
    }
  }

  const buffer = await file.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  if (bytes.length === 0) {
    return { ok: false, status: 400, error: 'File logo kosong.' }
  }
  if (bytes.length > MAX_LOGO_SIZE_BYTES) {
    return { ok: false, status: 413, error: 'Ukuran file logo maksimal 2 MB.' }
  }

  const detected = detectImageByMagicBytes(bytes)
  if (detected) {
    return { ok: true, value: { bytes, ...detected } }
  }

  const lowerName = (file.name || '').toLowerCase()
  const isSvgCandidate = file.type?.toLowerCase() === 'image/svg+xml' || lowerName.endsWith('.svg')
  if (isSvgCandidate && isSafeSvg(bytes)) {
    return { ok: true, value: { bytes, contentType: 'image/svg+xml', ext: 'svg' } }
  }

  return {
    ok: false,
    status: 400,
    error: 'Isi file logo tidak valid atau bukan gambar PNG, JPEG, WebP, atau SVG yang aman.',
  }
}
