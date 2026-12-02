import {
  fetchDojoSponsors,
  listAllProfiles,
  mergeSponsorsWithProfiles,
} from '../../../lib/sponsors/db.ts'
import type { DojoSponsorsResponse, SponsorEnv, SponsorProfileRow } from '../../../lib/sponsors/types.ts'
import {
  onRequestGet as handleProfileGet,
  onRequestOptions as handleProfileOptions,
  onRequestPatch as handleProfilePatch,
  onRequestPost as handleProfilePost,
  onRequestPut as handleProfilePut,
} from './profile.ts'

const DEFAULT_ORIGIN = 'https://app.cuan.work'
const DEFAULT_BASELINE = 29
const DEFAULT_TARGET = 100

export const onRequest: PagesFunction<SponsorEnv> = async (context) => {
  const origin = (context.env.CUAN_API_ORIGIN || DEFAULT_ORIGIN).replace(/\/$/, '')
  const incoming = new URL(context.request.url)
  const target = new URL(origin + incoming.pathname + incoming.search)

  // Direct profile endpoint delegation fallback
  if (incoming.pathname.endsWith('/api/sponsors/profile')) {
    if (context.request.method === 'OPTIONS') return handleProfileOptions(context)
    if (context.request.method === 'GET') return handleProfileGet(context)
    if (context.request.method === 'POST') return handleProfilePost(context)
    if (context.request.method === 'PUT') return handleProfilePut(context)
    if (context.request.method === 'PATCH') return handleProfilePatch(context)
  }

  // Direct integration with Dojo production + D1 self-service sponsor profiles
  if (context.request.method === 'GET' && incoming.pathname.endsWith('/api/sponsors/current')) {
    const targetCount =
      parseInt(context.env.SPONSOR_TARGET || String(DEFAULT_TARGET), 10) || DEFAULT_TARGET

    let savedProfiles: SponsorProfileRow[] = []
    if (context.env.SPONSORS_DB) {
      try {
        savedProfiles = await listAllProfiles(context.env.SPONSORS_DB)
      } catch (err) {
        console.error('Failed to read sponsor profiles from D1:', err)
      }
    }

    const dojoData = await fetchDojoSponsors(5000)
    if (dojoData) {
      const merged = mergeSponsorsWithProfiles(dojoData, savedProfiles, targetCount)
      return new Response(JSON.stringify(merged), {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
        },
      })
    }

    // Fallback to app.cuan.work upstream if Dojo is unreachable
    try {
      const upstreamRes = await fetch(target.toString(), {
        headers: { 'user-agent': 'Cuan-Landing/1.0', accept: 'application/json' },
      })
      if (upstreamRes.ok) {
        const data = (await upstreamRes.json()) as DojoSponsorsResponse
        const baseline =
          parseInt(context.env.SPONSOR_BASELINE || String(DEFAULT_BASELINE), 10) ||
          DEFAULT_BASELINE
        const realTotal =
          typeof data?.total === 'number'
            ? data.total
            : Array.isArray(data?.sponsors)
              ? data.sponsors.length
              : 0
        const merged = mergeSponsorsWithProfiles(
          {
            ...data,
            total: baseline + realTotal,
            target: targetCount,
          },
          savedProfiles,
          targetCount
        )
        return new Response(JSON.stringify(merged), {
          status: 200,
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
          },
        })
      }
    } catch {
      // Fall through to D1-only response if both upstream origins fail
    }

    const d1Only = mergeSponsorsWithProfiles(null, savedProfiles, targetCount)
    return new Response(JSON.stringify(d1Only), {
      status: 200,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      },
    })
  }

  const headers = new Headers(context.request.headers)
  headers.delete('host')

  const init: RequestInit = {
    method: context.request.method,
    headers,
    redirect: 'manual',
  }

  if (context.request.method !== 'GET' && context.request.method !== 'HEAD') {
    if (incoming.pathname.endsWith('/api/sponsors/checkout')) {
      try {
        const bodyText = await context.request.text()
        const bodyJson = JSON.parse(bodyText)
        if (!bodyJson.website_url || !String(bodyJson.website_url).trim()) {
          bodyJson.website_url = 'https://cuan.work'
        }
        init.body = JSON.stringify(bodyJson)
        headers.set('content-type', 'application/json')
      } catch {
        init.body = await context.request.arrayBuffer()
      }
    } else {
      init.body = await context.request.arrayBuffer()
    }
  }

  const upstream = await fetch(target.toString(), init)
  const responseHeaders = new Headers(upstream.headers)
  responseHeaders.delete('content-encoding')
  responseHeaders.delete('content-length')

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  })
}
