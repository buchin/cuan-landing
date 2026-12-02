import { sha256Hex } from './crypto.ts'
import type {
  D1Database,
  DojoSponsorItem,
  DojoSponsorsResponse,
  KVNamespace,
  PublicSponsorProfile,
  SponsorProfileRow,
} from './types.ts'
import type { ValidatedLogoFile } from './validation.ts'

let schemaEnsured = false

export async function ensureSchema(db: D1Database): Promise<void> {
  if (schemaEnsured) return
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS sponsor_profiles (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        email_md5 TEXT NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        dojo_sponsor_id TEXT,
        order_id TEXT,
        brand_name TEXT NOT NULL,
        website_url TEXT NOT NULL DEFAULT '',
        slogan TEXT NOT NULL DEFAULT '',
        github_username TEXT NOT NULL DEFAULT '',
        logo_url TEXT NOT NULL DEFAULT '',
        logo_path TEXT NOT NULL DEFAULT '',
        amount_idr INTEGER NOT NULL DEFAULT 100000,
        paid_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`
    )
    .run()
  await db
    .prepare(`CREATE INDEX IF NOT EXISTS idx_sponsor_profiles_email_md5 ON sponsor_profiles(email_md5)`)
    .run()
  await db
    .prepare(`CREATE INDEX IF NOT EXISTS idx_sponsor_profiles_dojo_id ON sponsor_profiles(dojo_sponsor_id)`)
    .run()
  schemaEnsured = true
}

export function toPublicProfile(row: SponsorProfileRow): PublicSponsorProfile {
  return {
    id: row.id,
    email: row.email,
    dojo_sponsor_id: row.dojo_sponsor_id,
    order_id: row.order_id,
    brand_name: row.brand_name,
    website_url: row.website_url,
    slogan: row.slogan,
    github_username: row.github_username,
    logo_url: row.logo_url,
    logo_path: row.logo_path,
    amount_idr: row.amount_idr,
    paid_at: row.paid_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

export async function getProfileByToken(
  db: D1Database,
  rawToken: string
): Promise<SponsorProfileRow | null> {
  const token = rawToken.trim()
  if (!token) return null
  await ensureSchema(db)
  const tokenHash = await sha256Hex(token)
  return db
    .prepare('SELECT * FROM sponsor_profiles WHERE token_hash = ? LIMIT 1')
    .bind(tokenHash)
    .first<SponsorProfileRow>()
}

export async function getProfileByEmail(
  db: D1Database,
  email: string
): Promise<SponsorProfileRow | null> {
  await ensureSchema(db)
  return db
    .prepare('SELECT * FROM sponsor_profiles WHERE email = ? LIMIT 1')
    .bind(email.trim().toLowerCase())
    .first<SponsorProfileRow>()
}

export async function listAllProfiles(db: D1Database): Promise<SponsorProfileRow[]> {
  await ensureSchema(db)
  const result = await db
    .prepare('SELECT * FROM sponsor_profiles ORDER BY updated_at DESC')
    .all<SponsorProfileRow>()
  return result.results || []
}

export async function insertProfile(db: D1Database, row: SponsorProfileRow): Promise<void> {
  await ensureSchema(db)
  await db
    .prepare(
      `INSERT INTO sponsor_profiles (
        id, email, email_md5, token_hash, dojo_sponsor_id, order_id,
        brand_name, website_url, slogan, github_username, logo_url, logo_path,
        amount_idr, paid_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      row.id,
      row.email,
      row.email_md5,
      row.token_hash,
      row.dojo_sponsor_id,
      row.order_id,
      row.brand_name,
      row.website_url,
      row.slogan,
      row.github_username,
      row.logo_url,
      row.logo_path,
      row.amount_idr,
      row.paid_at,
      row.created_at,
      row.updated_at
    )
    .run()
}

export async function updateProfileByOwner(
  db: D1Database,
  id: string,
  tokenHash: string,
  fields: {
    brand_name: string
    website_url: string
    slogan: string
    github_username: string
    logo_url: string
    logo_path: string
    order_id?: string | null
    updated_at: string
  }
): Promise<SponsorProfileRow | null> {
  await ensureSchema(db)
  await db
    .prepare(
      `UPDATE sponsor_profiles
       SET brand_name = ?,
           website_url = ?,
           slogan = ?,
           github_username = ?,
           logo_url = ?,
           logo_path = ?,
           order_id = COALESCE(?, order_id),
           updated_at = ?
       WHERE id = ? AND token_hash = ?`
    )
    .bind(
      fields.brand_name,
      fields.website_url,
      fields.slogan,
      fields.github_username,
      fields.logo_url,
      fields.logo_path,
      fields.order_id ?? null,
      fields.updated_at,
      id,
      tokenHash
    )
    .run()

  return db
    .prepare('SELECT * FROM sponsor_profiles WHERE id = ? AND token_hash = ? LIMIT 1')
    .bind(id, tokenHash)
    .first<SponsorProfileRow>()
}

export async function storeLogoInKv(
  kv: KVNamespace,
  logo: ValidatedLogoFile,
  ownerId: string
): Promise<{ key: string; url: string }> {
  const key = `logo_${crypto.randomUUID().replace(/-/g, '')}.${logo.ext}`
  await kv.put(key, logo.bytes, {
    metadata: {
      contentType: logo.contentType,
      ownerId,
      size: logo.bytes.byteLength,
      uploadedAt: new Date().toISOString(),
    },
  })
  return {
    key,
    url: `/api/sponsors/logo/${key}`,
  }
}

export async function fetchDojoSponsors(timeoutMs = 5000): Promise<DojoSponsorsResponse | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch('https://dojo.cc/api/sponsors/current', {
      headers: { 'user-agent': 'Cuan-Landing/1.0', accept: 'application/json' },
      signal: controller.signal,
    })
    if (!res.ok) return null
    return (await res.json()) as DojoSponsorsResponse
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export function extractGravatarMd5(avatarUrl?: string | null): string | null {
  if (!avatarUrl) return null
  const match = avatarUrl.match(/\/avatar\/([a-f0-9]{32})/i)
  return match ? match[1].toLowerCase() : null
}

export function findDojoSponsorMatch(
  sponsors: DojoSponsorItem[],
  emailMd5: string
): DojoSponsorItem | null {
  const target = emailMd5.toLowerCase()
  for (const sp of sponsors) {
    const gravatarMd5 = extractGravatarMd5(sp.avatar_url)
    if (gravatarMd5 && gravatarMd5 === target) {
      return sp
    }
  }
  return null
}

export function mergeSponsorsWithProfiles(
  dojoData: DojoSponsorsResponse | null,
  profiles: SponsorProfileRow[],
  targetFallback = 100
): {
  batch: string
  total: number
  target: number
  sponsors: DojoSponsorItem[]
} {
  const dojoSponsors = Array.isArray(dojoData?.sponsors) ? dojoData!.sponsors! : []
  const byDojoId = new Map<string, SponsorProfileRow>()
  const byEmailMd5 = new Map<string, SponsorProfileRow>()
  for (const p of profiles) {
    if (p.dojo_sponsor_id) byDojoId.set(p.dojo_sponsor_id, p)
    if (p.email_md5) byEmailMd5.set(p.email_md5.toLowerCase(), p)
  }

  const matchedProfileIds = new Set<string>()
  const mergedSponsors: DojoSponsorItem[] = dojoSponsors.map((sp) => {
    const gravatarMd5 = extractGravatarMd5(sp.avatar_url)
    const matched =
      byDojoId.get(String(sp.id)) ||
      (gravatarMd5 ? byEmailMd5.get(gravatarMd5) : undefined)

    if (!matched) {
      return {
        ...sp,
        github_username: sp.github_username ?? null,
      }
    }

    matchedProfileIds.add(matched.id)
    return {
      ...sp,
      brand_name: matched.brand_name || sp.brand_name,
      website_url: matched.website_url || null,
      slogan: matched.slogan || null,
      github_username: matched.github_username || null,
      logo_url: matched.logo_url || null,
      logo_path: matched.logo_path || '',
    }
  })

  const unmatchedProfiles = profiles.filter((p) => !matchedProfileIds.has(p.id))
  for (const p of unmatchedProfiles) {
    mergedSponsors.push({
      id: p.id,
      brand_name: p.brand_name,
      website_url: p.website_url || null,
      slogan: p.slogan || null,
      github_username: p.github_username || null,
      logo_url: p.logo_url || null,
      logo_path: p.logo_path || '',
      avatar_url: `https://www.gravatar.com/avatar/${p.email_md5}?s=120&d=404`,
      amount_idr: p.amount_idr || 100000,
      paid_at: p.paid_at || p.created_at,
    })
  }

  const baseTotal =
    typeof dojoData?.total === 'number'
      ? dojoData.total
      : dojoSponsors.length
  const total = baseTotal + unmatchedProfiles.length
  const target = typeof dojoData?.target === 'number' ? dojoData.target : targetFallback

  return {
    batch: dojoData?.batch || 'v1.0',
    total,
    target,
    sponsors: mergedSponsors,
  }
}
