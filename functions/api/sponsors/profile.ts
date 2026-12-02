import { generateEditToken, md5Hex, sha256Hex } from '../../../lib/sponsors/crypto.ts'
import {
  fetchDojoSponsors,
  findDojoSponsorMatch,
  getProfileByEmail,
  getProfileByToken,
  insertProfile,
  storeLogoInKv,
  toPublicProfile,
  updateProfileByOwner,
} from '../../../lib/sponsors/db.ts'
import type { SponsorEnv, SponsorProfileRow } from '../../../lib/sponsors/types.ts'
import {
  formatUrl,
  isValidEmail,
  validateBrandName,
  validateGithubUsername,
  validateLogoFile,
  validateLogoPath,
  validateLogoUrl,
  validateSlogan,
  validateWebsiteUrl,
} from '../../../lib/sponsors/validation.ts'

export { isValidEmail, formatUrl }

export interface SponsorProfileBody {
  id?: string
  dojo_sponsor_id?: string
  email?: string
  brand_name?: string
  website_url?: string
  slogan?: string
  logo_url?: string
  logo_path?: string
  github_username?: string
  order_id?: string
  edit_token?: string
  token?: string
  clear_logo?: boolean | string
}

interface ParsedProfileRequest {
  body: SponsorProfileBody
  logoFile: File | null
}

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, PATCH, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, authorization, x-sponsor-token',
}

export function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...CORS_HEADERS,
    },
  })
}

function extractRequestToken(request: Request, body?: SponsorProfileBody): string {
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
  const bodyToken = body?.edit_token || body?.token
  if (typeof bodyToken === 'string' && bodyToken.trim()) {
    return bodyToken.trim()
  }
  return ''
}

async function parseProfileRequest(request: Request): Promise<ParsedProfileRequest> {
  const contentType = (request.headers.get('content-type') || '').toLowerCase()
  if (contentType.includes('multipart/form-data')) {
    const formData = await request.formData()
    const getStr = (key: string): string | undefined => {
      const val = formData.get(key)
      return typeof val === 'string' ? val : undefined
    }
    const rawLogo = formData.get('logo')
    const logoFile = rawLogo instanceof File && rawLogo.size > 0 ? rawLogo : null
    return {
      body: {
        id: getStr('id'),
        dojo_sponsor_id: getStr('dojo_sponsor_id'),
        email: getStr('email'),
        brand_name: getStr('brand_name'),
        website_url: getStr('website_url'),
        slogan: getStr('slogan'),
        logo_url: getStr('logo_url'),
        logo_path: getStr('logo_path'),
        github_username: getStr('github_username'),
        order_id: getStr('order_id'),
        edit_token: getStr('edit_token'),
        token: getStr('token'),
        clear_logo: getStr('clear_logo'),
      },
      logoFile,
    }
  }

  const body = (await request.json()) as SponsorProfileBody
  return { body, logoFile: null }
}

function assertOwnerMatchesTarget(
  owner: SponsorProfileRow,
  body: SponsorProfileBody
): Response | null {
  if (
    body.id &&
    body.id.trim() !== owner.id &&
    (!owner.dojo_sponsor_id || body.id.trim() !== owner.dojo_sponsor_id)
  ) {
    return json(
      { error: 'Akses ditolak: Anda tidak dapat mengubah profil sponsor lain.' },
      403
    )
  }
  if (
    body.dojo_sponsor_id &&
    (!owner.dojo_sponsor_id || body.dojo_sponsor_id.trim() !== owner.dojo_sponsor_id)
  ) {
    return json(
      { error: 'Akses ditolak: Anda tidak dapat mengubah profil sponsor lain.' },
      403
    )
  }
  if (body.email !== undefined && body.email.trim().toLowerCase() !== owner.email) {
    return json(
      { error: 'Akses ditolak: token Anda tidak cocok dengan email profil sponsor ini.' },
      403
    )
  }
  return null
}

function validateEditableFields(body: SponsorProfileBody) {
  const brandRes = validateBrandName(body.brand_name || '')
  if (!brandRes.ok) return { ok: false as const, error: brandRes.error, status: 400 }

  const websiteRes = validateWebsiteUrl(body.website_url || '')
  if (!websiteRes.ok) return { ok: false as const, error: websiteRes.error, status: 400 }

  const sloganRes = validateSlogan(body.slogan || '')
  if (!sloganRes.ok) return { ok: false as const, error: sloganRes.error, status: 400 }

  const githubRes = validateGithubUsername(body.github_username || '')
  if (!githubRes.ok) return { ok: false as const, error: githubRes.error, status: 400 }

  const logoUrlRes = validateLogoUrl(body.logo_url || '')
  if (!logoUrlRes.ok) return { ok: false as const, error: logoUrlRes.error, status: 400 }

  const logoPathRes = validateLogoPath(body.logo_path || '')
  if (!logoPathRes.ok) return { ok: false as const, error: logoPathRes.error, status: 400 }

  return {
    ok: true as const,
    values: {
      brand_name: brandRes.value,
      website_url: websiteRes.value,
      slogan: sloganRes.value,
      github_username: githubRes.value,
      logo_url: logoUrlRes.value,
      logo_path: logoPathRes.value,
      order_id: body.order_id ? body.order_id.trim().slice(0, 120) : null,
      clear_logo: body.clear_logo === true || body.clear_logo === 'true',
    },
  }
}

async function handleOwnerUpdate(
  env: SponsorEnv,
  owner: SponsorProfileRow,
  body: SponsorProfileBody,
  logoFile: File | null
): Promise<Response> {
  if (!env.SPONSORS_DB) {
    return json({ error: 'Penyimpanan database profil sponsor belum tersedia.' }, 503)
  }

  const mismatch = assertOwnerMatchesTarget(owner, body)
  if (mismatch) return mismatch

  const validated = validateEditableFields(body)
  if (!validated.ok) {
    return json({ error: validated.error }, validated.status)
  }

  let effectiveLogoUrl = validated.values.logo_url
  let effectiveLogoPath = validated.values.logo_path

  if (logoFile) {
    if (!env.SPONSOR_LOGOS_KV) {
      return json({ error: 'Layanan penyimpanan logo belum tersedia.' }, 503)
    }
    const fileRes = await validateLogoFile(logoFile)
    if (!fileRes.ok) {
      return json({ error: fileRes.error }, fileRes.status || 400)
    }
    const stored = await storeLogoInKv(env.SPONSOR_LOGOS_KV, fileRes.value, owner.id)
    effectiveLogoUrl = stored.url
    effectiveLogoPath = stored.url
  } else if (validated.values.clear_logo) {
    effectiveLogoUrl = ''
    effectiveLogoPath = ''
  } else {
    if (!effectiveLogoUrl && effectiveLogoPath) {
      effectiveLogoUrl = effectiveLogoPath.startsWith('/')
        ? effectiveLogoPath
        : `/uploads/sponsors/logos/${effectiveLogoPath}`
    }
    if (!effectiveLogoPath && effectiveLogoUrl.startsWith('/api/sponsors/logo/')) {
      effectiveLogoPath = effectiveLogoUrl
    }
  }

  try {
    const updated = await updateProfileByOwner(env.SPONSORS_DB, owner.id, owner.token_hash, {
      brand_name: validated.values.brand_name,
      website_url: validated.values.website_url,
      slogan: validated.values.slogan,
      github_username: validated.values.github_username,
      logo_url: effectiveLogoUrl,
      logo_path: effectiveLogoPath,
      order_id: validated.values.order_id,
      updated_at: new Date().toISOString(),
    })

    if (!updated) {
      return json({ error: 'Profil sponsor tidak ditemukan atau token tidak valid.' }, 404)
    }

    const publicProfile = toPublicProfile(updated)
    return json(
      {
        status: 'success',
        message: 'Perubahan profil sponsor Anda berhasil disimpan.',
        profile: publicProfile,
        data: publicProfile,
      },
      200
    )
  } catch (err) {
    console.error('Failed to update sponsor profile:', err)
    return json({ error: 'Gagal menyimpan perubahan profil sponsor ke database.' }, 500)
  }
}

export const onRequestOptions: PagesFunction<SponsorEnv> = async () => {
  return new Response(null, {
    status: 204,
    headers: {
      ...CORS_HEADERS,
      'access-control-max-age': '86400',
    },
  })
}

export const onRequestGet: PagesFunction<SponsorEnv> = async (context) => {
  if (!context.env.SPONSORS_DB) {
    return json({ error: 'Penyimpanan database profil sponsor belum tersedia.' }, 503)
  }

  const token = extractRequestToken(context.request)
  if (!token) {
    return json({ error: 'Token pemilik profil diperlukan untuk memuat data profil.' }, 401)
  }

  try {
    const owner = await getProfileByToken(context.env.SPONSORS_DB, token)
    if (!owner) {
      return json({ error: 'Token profil tidak valid atau tidak ditemukan.' }, 401)
    }

    const url = new URL(context.request.url)
    const targetId = url.searchParams.get('id')
    const targetEmail = url.searchParams.get('email')

    if (
      targetId &&
      targetId.trim() !== owner.id &&
      (!owner.dojo_sponsor_id || targetId.trim() !== owner.dojo_sponsor_id)
    ) {
      return json(
        { error: 'Akses ditolak: token Anda tidak memiliki izin melihat profil sponsor lain.' },
        403
      )
    }

    if (targetEmail && targetEmail.trim().toLowerCase() !== owner.email) {
      return json(
        { error: 'Akses ditolak: token Anda tidak memiliki izin melihat profil sponsor lain.' },
        403
      )
    }

    const publicProfile = toPublicProfile(owner)
    return json({ status: 'success', profile: publicProfile }, 200)
  } catch (err) {
    console.error('Failed to load sponsor profile:', err)
    return json({ error: 'Gagal membaca profil sponsor dari database.' }, 500)
  }
}

export const onRequestPut: PagesFunction<SponsorEnv> = async (context) => {
  if (!context.env.SPONSORS_DB) {
    return json({ error: 'Penyimpanan database profil sponsor belum tersedia.' }, 503)
  }

  let parsed: ParsedProfileRequest
  try {
    parsed = await parseProfileRequest(context.request)
  } catch {
    return json({ error: 'Format permintaan tidak valid.' }, 400)
  }

  const token = extractRequestToken(context.request, parsed.body)
  if (!token) {
    return json({ error: 'Token pemilik profil diperlukan untuk mengubah profil.' }, 401)
  }

  try {
    const owner = await getProfileByToken(context.env.SPONSORS_DB, token)
    if (!owner) {
      return json({ error: 'Token profil tidak valid atau tidak ditemukan.' }, 401)
    }
    return handleOwnerUpdate(context.env, owner, parsed.body, parsed.logoFile)
  } catch (err) {
    console.error('Failed on PUT sponsor profile:', err)
    return json({ error: 'Gagal memproses pembaruan profil sponsor.' }, 500)
  }
}

export const onRequestPatch: PagesFunction<SponsorEnv> = onRequestPut

export const onRequestPost: PagesFunction<SponsorEnv> = async (context) => {
  if (!context.env.SPONSORS_DB) {
    return json({ error: 'Penyimpanan database profil sponsor belum tersedia.' }, 503)
  }

  let parsed: ParsedProfileRequest
  try {
    parsed = await parseProfileRequest(context.request)
  } catch {
    return json({ error: 'Format data JSON atau form tidak valid.' }, 400)
  }

  const { body, logoFile } = parsed
  const token = extractRequestToken(context.request, body)

  const email = (body.email || '').trim().toLowerCase()
  if (!isValidEmail(email)) {
    return json({ error: 'Masukkan alamat email transaksi yang valid.' }, 400)
  }

  const validated = validateEditableFields(body)
  if (!validated.ok) {
    return json({ error: validated.error }, validated.status)
  }

  try {
    const existingByEmail = await getProfileByEmail(context.env.SPONSORS_DB, email)

    if (existingByEmail) {
      if (!token) {
        return json(
          {
            error:
              'Email ini sudah terdaftar dan dilindungi token pemilik. Buka tautan edit unik Anda atau masukkan token pemilik untuk mengubah profil ini.',
          },
          403
        )
      }
      const tokenHash = await sha256Hex(token)
      if (tokenHash !== existingByEmail.token_hash) {
        return json(
          { error: 'Akses ditolak: token Anda tidak cocok dengan pemilik profil sponsor ini.' },
          403
        )
      }
      return handleOwnerUpdate(context.env, existingByEmail, body, logoFile)
    }

    if (token) {
      const tokenOwner = await getProfileByToken(context.env.SPONSORS_DB, token)
      if (tokenOwner) {
        return json(
          { error: 'Akses ditolak: token Anda tidak dapat digunakan untuk mengubah profil sponsor lain.' },
          403
        )
      }
      return json({ error: 'Token profil tidak valid.' }, 401)
    }

    const now = new Date().toISOString()
    const id = `sp_${crypto.randomUUID().replace(/-/g, '')}`
    const editToken = generateEditToken()
    const tokenHash = await sha256Hex(editToken)
    const emailMd5 = md5Hex(email)

    let dojoSponsorId: string | null = null
    let amountIdr = 100000
    let paidAt: string | null = null
    let effectiveWebsite = validated.values.website_url
    let effectiveSlogan = validated.values.slogan
    let effectiveLogoUrl = validated.values.logo_url
    let effectiveLogoPath = validated.values.logo_path

    const dojoData = await fetchDojoSponsors(3000)
    if (dojoData?.sponsors && Array.isArray(dojoData.sponsors)) {
      const dojoMatch = findDojoSponsorMatch(dojoData.sponsors, emailMd5)
      if (dojoMatch) {
        dojoSponsorId = String(dojoMatch.id)
        amountIdr = dojoMatch.amount_idr || 100000
        paidAt = dojoMatch.paid_at || null
        if (!effectiveWebsite && body.website_url === undefined && dojoMatch.website_url) {
          effectiveWebsite = dojoMatch.website_url
        }
        if (!effectiveSlogan && body.slogan === undefined && dojoMatch.slogan) {
          effectiveSlogan = dojoMatch.slogan
        }
        if (!effectiveLogoUrl && !effectiveLogoPath && dojoMatch.logo_url) {
          effectiveLogoUrl = dojoMatch.logo_url
        }
      }
    }

    if (logoFile) {
      if (!context.env.SPONSOR_LOGOS_KV) {
        return json({ error: 'Layanan penyimpanan logo belum tersedia.' }, 503)
      }
      const fileRes = await validateLogoFile(logoFile)
      if (!fileRes.ok) {
        return json({ error: fileRes.error }, fileRes.status || 400)
      }
      const stored = await storeLogoInKv(context.env.SPONSOR_LOGOS_KV, fileRes.value, id)
      effectiveLogoUrl = stored.url
      effectiveLogoPath = stored.url
    } else if (!effectiveLogoUrl && effectiveLogoPath) {
      effectiveLogoUrl = effectiveLogoPath.startsWith('/')
        ? effectiveLogoPath
        : `/uploads/sponsors/logos/${effectiveLogoPath}`
    } else if (!effectiveLogoPath && effectiveLogoUrl.startsWith('/api/sponsors/logo/')) {
      effectiveLogoPath = effectiveLogoUrl
    }

    const row: SponsorProfileRow = {
      id,
      email,
      email_md5: emailMd5,
      token_hash: tokenHash,
      dojo_sponsor_id: dojoSponsorId,
      order_id: validated.values.order_id,
      brand_name: validated.values.brand_name,
      website_url: effectiveWebsite,
      slogan: effectiveSlogan,
      github_username: validated.values.github_username,
      logo_url: effectiveLogoUrl,
      logo_path: effectiveLogoPath,
      amount_idr: amountIdr,
      paid_at: paidAt,
      created_at: now,
      updated_at: now,
    }

    await insertProfile(context.env.SPONSORS_DB, row)

    const incomingOrigin = new URL(context.request.url).origin
    const editUrl = `${incomingOrigin}/sponsor?token=${encodeURIComponent(editToken)}#profile`
    const publicProfile = toPublicProfile(row)

    return json(
      {
        status: 'success',
        message: 'Profil sponsor Anda berhasil disimpan.',
        edit_token: editToken,
        edit_url: editUrl,
        profile: publicProfile,
        data: {
          ...publicProfile,
          edit_token: editToken,
          edit_url: editUrl,
        },
      },
      201
    )
  } catch (err) {
    console.error('Failed to create sponsor profile:', err)
    return json({ error: 'Gagal menyimpan profil sponsor ke database. Silakan coba lagi.' }, 500)
  }
}
