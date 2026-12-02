import type { SponsorEnv } from '../../../../lib/sponsors/types.ts'

interface LogoMetadata {
  contentType?: string
}

export const onRequestGet: PagesFunction<SponsorEnv> = async (context) => {
  if (!context.env.SPONSOR_LOGOS_KV) {
    return new Response('Storage unavailable', { status: 503 })
  }

  const rawKey = context.params?.key
  const key = Array.isArray(rawKey) ? rawKey[0] : rawKey
  if (!key || !/^[a-zA-Z0-9._-]+$/.test(key)) {
    return new Response('Invalid logo key', { status: 400 })
  }

  const result = await context.env.SPONSOR_LOGOS_KV.getWithMetadata<LogoMetadata>(key, {
    type: 'arrayBuffer',
  })

  if (!result || !result.value) {
    return new Response('Logo not found', { status: 404 })
  }

  const contentType = result.metadata?.contentType || 'application/octet-stream'
  const headers = new Headers({
    'content-type': contentType,
    'cache-control': 'public, max-age=31536000, immutable',
    'x-content-type-options': 'nosniff',
  })

  if (contentType === 'image/svg+xml') {
    headers.set('content-security-policy', "default-src 'none'; sandbox")
  }

  return new Response(result.value as ArrayBuffer, {
    status: 200,
    headers,
  })
}
