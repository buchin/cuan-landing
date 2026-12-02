import { getProfileByToken, storeLogoInKv } from '../../../lib/sponsors/db.ts'
import type { SponsorEnv } from '../../../lib/sponsors/types.ts'
import { validateLogoFile } from '../../../lib/sponsors/validation.ts'
import { json } from './profile.ts'

function extractUploadToken(request: Request, formData?: FormData): string {
  const auth = request.headers.get('authorization') || ''
  const bearerMatch = auth.match(/^Bearer\s+(.+)$/i)
  if (bearerMatch && bearerMatch[1].trim()) {
    return bearerMatch[1].trim()
  }
  const headerToken = request.headers.get('x-sponsor-token')
  if (headerToken && headerToken.trim()) {
    return headerToken.trim()
  }
  const url = new URL(request.url)
  const queryToken = url.searchParams.get('token')
  if (queryToken && queryToken.trim()) {
    return queryToken.trim()
  }
  const formToken = formData?.get('edit_token') || formData?.get('token')
  if (typeof formToken === 'string' && formToken.trim()) {
    return formToken.trim()
  }
  return ''
}

export const onRequestOptions: PagesFunction<SponsorEnv> = async () => {
  return new Response(null, {
    status: 204,
    headers: {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'POST, OPTIONS',
      'access-control-allow-headers': 'content-type, accept, authorization, x-sponsor-token',
      'access-control-max-age': '86400',
    },
  })
}

export const onRequestPost: PagesFunction<SponsorEnv> = async (context) => {
  if (!context.env.SPONSORS_DB || !context.env.SPONSOR_LOGOS_KV) {
    return json({ error: 'Layanan penyimpanan logo sponsor belum tersedia.' }, 503)
  }

  let formData: FormData
  try {
    formData = await context.request.formData()
  } catch {
    return json({ error: 'Permintaan upload logo harus menggunakan multipart/form-data.' }, 400)
  }

  const token = extractUploadToken(context.request, formData)
  if (!token) {
    return json({ error: 'Token pemilik profil diperlukan untuk mengunggah logo.' }, 401)
  }

  try {
    const owner = await getProfileByToken(context.env.SPONSORS_DB, token)
    if (!owner) {
      return json({ error: 'Token profil tidak valid atau tidak ditemukan.' }, 401)
    }

    const targetId = formData.get('sponsor_id') || formData.get('id')
    if (
      typeof targetId === 'string' &&
      targetId.trim() &&
      targetId.trim() !== owner.id &&
      (!owner.dojo_sponsor_id || targetId.trim() !== owner.dojo_sponsor_id)
    ) {
      return json(
        { error: 'Akses ditolak: Anda tidak dapat mengunggah logo untuk sponsor lain.' },
        403
      )
    }

    const targetEmail = formData.get('email')
    if (
      typeof targetEmail === 'string' &&
      targetEmail.trim() &&
      targetEmail.trim().toLowerCase() !== owner.email
    ) {
      return json(
        { error: 'Akses ditolak: Anda tidak dapat mengunggah logo untuk sponsor lain.' },
        403
      )
    }

    const fileEntry = formData.get('logo') || formData.get('file')
    if (!(fileEntry instanceof File)) {
      return json({ error: 'Pilih file logo untuk diunggah.' }, 400)
    }

    const validated = await validateLogoFile(fileEntry)
    if (!validated.ok) {
      return json({ error: validated.error }, validated.status || 400)
    }

    const stored = await storeLogoInKv(context.env.SPONSOR_LOGOS_KV, validated.value, owner.id)
    return json(
      {
        status: 'success',
        logo_key: stored.key,
        logo_path: stored.url,
        logo_url: stored.url,
      },
      200
    )
  } catch (err) {
    console.error('Logo upload failed:', err)
    return json({ error: 'Gagal menyimpan logo ke server.' }, 500)
  }
}
