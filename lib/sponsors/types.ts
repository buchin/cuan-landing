export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>
  all<T = Record<string, unknown>>(): Promise<{ results: T[]; success: boolean }>
  run(): Promise<{ success: boolean; meta?: Record<string, unknown> }>
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement
  exec(query: string): Promise<unknown>
}

export interface KVNamespace {
  get(key: string, options?: { type?: 'text' | 'arrayBuffer' | 'json' | 'stream' } | 'text' | 'arrayBuffer'): Promise<unknown>
  getWithMetadata<Metadata = Record<string, unknown>>(
    key: string,
    options?: { type?: 'text' | 'arrayBuffer' | 'json' | 'stream' }
  ): Promise<{ value: unknown; metadata: Metadata | null }>
  put(
    key: string,
    value: string | ArrayBuffer | ArrayBufferView,
    options?: { metadata?: Record<string, unknown> }
  ): Promise<void>
  delete(key: string): Promise<void>
}

export interface SponsorEnv {
  SPONSORS_DB?: D1Database
  SPONSOR_LOGOS_KV?: KVNamespace
  CUAN_API_ORIGIN?: string
  SPONSOR_BASELINE?: string
  SPONSOR_TARGET?: string
  SPONSOR_PROFILE_WEBHOOK_URL?: string
}

export interface SponsorProfileRow {
  id: string
  email: string
  email_md5: string
  token_hash: string
  dojo_sponsor_id: string | null
  order_id: string | null
  brand_name: string
  website_url: string
  slogan: string
  github_username: string
  logo_url: string
  logo_path: string
  amount_idr: number
  paid_at: string | null
  created_at: string
  updated_at: string
}

export interface PublicSponsorProfile {
  id: string
  email: string
  dojo_sponsor_id: string | null
  order_id: string | null
  brand_name: string
  website_url: string
  slogan: string
  github_username: string
  logo_url: string
  logo_path: string
  amount_idr: number
  paid_at: string | null
  created_at: string
  updated_at: string
}

export interface DojoSponsorItem {
  id: string
  brand_name: string
  website_url?: string | null
  slogan?: string | null
  github_username?: string | null
  logo_url?: string | null
  logo_path?: string | null
  avatar_url?: string | null
  amount_idr?: number
  paid_at?: string | null
}

export interface DojoSponsorsResponse {
  batch?: string
  total?: number
  target?: number
  sponsors?: DojoSponsorItem[]
}
