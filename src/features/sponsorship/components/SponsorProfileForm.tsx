import { useState, useRef, useEffect, useCallback } from 'react'
import {
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Globe,
  Upload,
  Link as LinkIcon,
  X,
  Loader2,
  ArrowRight,
  ShieldCheck,
  Check,
  Copy,
  KeyRound,
  LogOut,
} from 'lucide-react'
import { GithubIcon } from '../../../components/brand/BrandIcons'
import { useLanguage } from '../../../context/LanguageContext'

export const SPONSOR_TOKEN_STORAGE_KEY = 'cuan_sponsor_edit_token'

export interface SponsorProfileData {
  id?: string
  email: string
  brand_name: string
  website_url?: string
  slogan?: string
  logo_url?: string
  logo_path?: string
  github_username?: string
  order_id?: string
  edit_token?: string
  edit_url?: string
}

interface SponsorProfileFormProps {
  initialEmail?: string
  initialOrderId?: string
  initialToken?: string
  isReturnBanner?: boolean
  onSuccess?: (data: SponsorProfileData) => void
  onCancel?: () => void
}

function parseTokenInput(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  try {
    if (trimmed.includes('://') || trimmed.includes('token=')) {
      const url = new URL(trimmed.startsWith('http') ? trimmed : `https://cuan.work/sponsor${trimmed.startsWith('?') ? trimmed : `?${trimmed}`}`)
      const qp = url.searchParams.get('token')
      if (qp) return qp.trim()
    }
  } catch {
    // Not a URL, treat as raw token
  }
  return trimmed
}

function updateBrowserUrlToken(token: string | null) {
  if (typeof window === 'undefined') return
  const url = new URL(window.location.href)
  if (token) {
    url.searchParams.set('token', token)
  } else {
    url.searchParams.delete('token')
  }
  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
}

export function SponsorProfileForm({
  initialEmail = '',
  initialOrderId = '',
  initialToken = '',
  isReturnBanner = false,
  onSuccess,
  onCancel,
}: SponsorProfileFormProps) {
  const { t } = useLanguage()

  const [activeToken, setActiveToken] = useState<string>(() => {
    if (initialToken) return initialToken.trim()
    if (typeof window !== 'undefined') {
      return localStorage.getItem(SPONSOR_TOKEN_STORAGE_KEY) || ''
    }
    return ''
  })
  const [isEditMode, setIsEditMode] = useState(false)
  const [isLoadingProfile, setIsLoadingProfile] = useState<boolean>(() => Boolean(activeToken))
  const [showTokenInput, setShowTokenInput] = useState(false)
  const [tokenInput, setTokenInput] = useState('')

  const [email, setEmail] = useState(initialEmail)
  const [brandName, setBrandName] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [slogan, setSlogan] = useState('')
  const [githubUsername, setGithubUsername] = useState('')
  const [logoMode, setLogoMode] = useState<'upload' | 'url'>('upload')
  const [logoUrl, setLogoUrl] = useState('')
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [uploadedLogoPath, setUploadedLogoPath] = useState<string>('')
  const [clearLogo, setClearLogo] = useState(false)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isUploadingLogo, setIsUploadingLogo] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [submittedData, setSubmittedData] = useState<SponsorProfileData | null>(null)
  const [savedEditUrl, setSavedEditUrl] = useState<string>('')
  const [copiedLink, setCopiedLink] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const blobUrlRef = useRef<string | null>(null)

  const revokeBlobPreview = () => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current)
      blobUrlRef.current = null
    }
  }

  useEffect(() => {
    return () => revokeBlobPreview()
  }, [])

  const applyLoadedProfile = useCallback((profile: SponsorProfileData, tokenValue: string) => {
    setEmail(profile.email || '')
    setBrandName(profile.brand_name || '')
    setWebsiteUrl(profile.website_url || '')
    setSlogan(profile.slogan || '')
    setGithubUsername(profile.github_username || '')
    const effectiveLogo = profile.logo_url || profile.logo_path || ''
    setLogoUrl(effectiveLogo)
    setUploadedLogoPath(profile.logo_path || (effectiveLogo.startsWith('/api/sponsors/logo/') ? effectiveLogo : ''))
    setLogoPreview(effectiveLogo || null)
    setLogoFile(null)
    setClearLogo(false)
    if (effectiveLogo && /^https?:\/\//i.test(effectiveLogo)) {
      setLogoMode('url')
    } else {
      setLogoMode('upload')
    }
    setActiveToken(tokenValue)
    setIsEditMode(true)
    if (typeof window !== 'undefined') {
      localStorage.setItem(SPONSOR_TOKEN_STORAGE_KEY, tokenValue)
      setSavedEditUrl(`${window.location.origin}/sponsor?token=${encodeURIComponent(tokenValue)}#profile`)
    }
    updateBrowserUrlToken(tokenValue)
  }, [])

  const loadProfileByToken = useCallback(
    async (tokenToLoad: string) => {
      const cleanToken = tokenToLoad.trim()
      if (!cleanToken) {
        setIsLoadingProfile(false)
        return
      }
      setIsLoadingProfile(true)
      setErrorMessage(null)
      try {
        const res = await fetch('/api/sponsors/profile', {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${cleanToken}`,
          },
          cache: 'no-store',
        })
        const result = await res.json().catch(() => ({}))
        if (!res.ok || !result?.profile) {
          setErrorMessage(
            result?.error || t('Token profil tidak valid atau gagal memuat data profil.')
          )
          if (res.status === 401 || res.status === 403) {
            if (typeof window !== 'undefined') {
              localStorage.removeItem(SPONSOR_TOKEN_STORAGE_KEY)
            }
            setActiveToken('')
            setIsEditMode(false)
            updateBrowserUrlToken(null)
          }
          return
        }
        applyLoadedProfile(result.profile as SponsorProfileData, cleanToken)
        setShowTokenInput(false)
        setTokenInput('')
      } catch {
        setErrorMessage(t('Gagal terhubung ke server untuk memuat profil sponsor Anda.'))
      } finally {
        setIsLoadingProfile(false)
      }
    },
    [applyLoadedProfile, t]
  )

  useEffect(() => {
    if (activeToken) {
      loadProfileByToken(activeToken)
    } else {
      setIsLoadingProfile(false)
    }
    // Load initial profile once on mount if a token is present
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleLoadWithTokenInput = async () => {
    const parsed = parseTokenInput(tokenInput)
    if (!parsed) {
      setErrorMessage(t('Masukkan token atau tautan edit profil sponsor Anda.'))
      return
    }
    await loadProfileByToken(parsed)
  }

  const handleSignOutSession = () => {
    revokeBlobPreview()
    if (typeof window !== 'undefined') {
      localStorage.removeItem(SPONSOR_TOKEN_STORAGE_KEY)
    }
    updateBrowserUrlToken(null)
    setActiveToken('')
    setIsEditMode(false)
    setSubmittedData(null)
    setSavedEditUrl('')
    setEmail(initialEmail)
    setBrandName('')
    setWebsiteUrl('')
    setSlogan('')
    setGithubUsername('')
    setLogoUrl('')
    setLogoFile(null)
    setLogoPreview(null)
    setUploadedLogoPath('')
    setClearLogo(false)
    setErrorMessage(null)
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const allowedTypes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml'])
    if (file.type && !allowedTypes.has(file.type.toLowerCase())) {
      setErrorMessage(t('Format file logo harus berupa PNG, JPEG, WebP, atau SVG.'))
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }

    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage(t('Ukuran file logo maksimal 2 MB.'))
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }

    setErrorMessage(null)
    setClearLogo(false)

    // In Edit Mode (with owner token), upload directly and persist to KV with strict error surfacing
    if (isEditMode && activeToken) {
      setIsUploadingLogo(true)
      try {
        const formData = new FormData()
        formData.append('logo', file)

        const res = await fetch('/api/sponsors/upload-logo', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${activeToken}`,
          },
          body: formData,
        })

        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          setErrorMessage(data?.error || t('Gagal mengunggah file logo. Periksa format dan ukuran file.'))
          if (fileInputRef.current) fileInputRef.current.value = ''
          return
        }

        revokeBlobPreview()
        const persistentUrl = data.logo_url || data.logo_path || ''
        setUploadedLogoPath(persistentUrl)
        setLogoUrl(persistentUrl)
        setLogoPreview(persistentUrl)
        setLogoFile(null)
      } catch {
        setErrorMessage(t('Gagal terhubung ke server saat mengunggah logo. Silakan coba lagi.'))
        if (fileInputRef.current) fileInputRef.current.value = ''
      } finally {
        setIsUploadingLogo(false)
      }
      return
    }

    // In Create Mode (no token yet), retain File for atomic multipart POST on submit
    revokeBlobPreview()
    const objectUrl = URL.createObjectURL(file)
    blobUrlRef.current = objectUrl
    setLogoFile(file)
    setLogoPreview(objectUrl)
    setUploadedLogoPath('')
  }

  const handleRemoveFile = () => {
    revokeBlobPreview()
    setLogoFile(null)
    setLogoPreview(null)
    setUploadedLogoPath('')
    setLogoUrl('')
    setClearLogo(true)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleCopyEditLink = async () => {
    if (!savedEditUrl) return
    let copied = false
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(savedEditUrl)
        copied = true
      }
    } catch {
      copied = false
    }
    if (!copied && typeof document !== 'undefined') {
      try {
        const textarea = document.createElement('textarea')
        textarea.value = savedEditUrl
        textarea.setAttribute('readonly', '')
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        copied = document.execCommand('copy')
        document.body.removeChild(textarea)
      } catch {
        copied = false
      }
    }
    if (copied) {
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 2000)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail || !/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(cleanEmail)) {
      setErrorMessage(t('Masukkan alamat email transaksi yang valid.'))
      return
    }

    const cleanBrandName = brandName.trim()
    if (!cleanBrandName) {
      setErrorMessage(t('Nama brand atau usaha tidak boleh kosong.'))
      return
    }

    const cleanWebsite = websiteUrl.trim()
    if (cleanWebsite && /\s/.test(cleanWebsite)) {
      setErrorMessage(t('URL website tidak boleh mengandung spasi.'))
      return
    }
    if (cleanWebsite && /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(cleanWebsite) && !/^https?:\/\//i.test(cleanWebsite)) {
      setErrorMessage(t('URL website harus menggunakan protokol http:// atau https://.'))
      return
    }
    const finalWebsite = cleanWebsite
      ? /^https?:\/\//i.test(cleanWebsite)
        ? cleanWebsite
        : `https://${cleanWebsite}`
      : ''

    const cleanGithub = githubUsername.trim().replace(/^@+/, '')
    if (cleanGithub && !/^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/.test(cleanGithub)) {
      setErrorMessage(
        t('Format username GitHub tidak valid. Gunakan 1–39 karakter huruf, angka, atau tanda hubung tunggal.')
      )
      return
    }

    setIsSubmitting(true)

    try {
      const isEditing = isEditMode && Boolean(activeToken)
      const method = isEditing ? 'PUT' : 'POST'
      const headers: Record<string, string> = {
        Accept: 'application/json',
      }
      if (isEditing) {
        headers['Authorization'] = `Bearer ${activeToken}`
      }

      let body: BodyInit
      if (logoMode === 'upload' && logoFile) {
        const formData = new FormData()
        formData.append('email', cleanEmail)
        formData.append('brand_name', cleanBrandName)
        formData.append('website_url', finalWebsite)
        formData.append('slogan', slogan.trim())
        formData.append('github_username', cleanGithub)
        if (initialOrderId) formData.append('order_id', initialOrderId)
        formData.append('logo', logoFile)
        body = formData
      } else {
        headers['Content-Type'] = 'application/json'
        const effectiveLogoUrl =
          logoMode === 'url'
            ? logoUrl.trim()
            : clearLogo
              ? ''
              : uploadedLogoPath || logoUrl.trim()
        body = JSON.stringify({
          email: cleanEmail,
          brand_name: cleanBrandName,
          website_url: finalWebsite,
          slogan: slogan.trim(),
          github_username: cleanGithub,
          logo_path: logoMode === 'upload' && !clearLogo ? uploadedLogoPath : '',
          logo_url: effectiveLogoUrl,
          order_id: initialOrderId || undefined,
          clear_logo: clearLogo || undefined,
        })
      }

      const res = await fetch('/api/sponsors/profile', {
        method,
        headers,
        body,
      })

      const result = await res.json().catch(() => ({}))

      // Strictly disallow silent-success on ANY non-2xx error (4xx or 5xx)
      if (!res.ok) {
        setErrorMessage(
          result?.error ||
            result?.message ||
            t('Gagal menyimpan profil sponsor. Silakan periksa kembali data Anda dan coba lagi.')
        )
        return
      }

      const savedProfile: SponsorProfileData = result.profile || result.data || {
        email: cleanEmail,
        brand_name: cleanBrandName,
        website_url: finalWebsite,
        slogan: slogan.trim(),
        github_username: cleanGithub,
        logo_url: logoMode === 'url' ? logoUrl.trim() : uploadedLogoPath,
        logo_path: uploadedLogoPath,
      }

      const returnedToken = result.edit_token || activeToken
      if (returnedToken) {
        applyLoadedProfile(savedProfile, returnedToken)
      }

      const effectiveEditUrl =
        result.edit_url ||
        (returnedToken && typeof window !== 'undefined'
          ? `${window.location.origin}/sponsor?token=${encodeURIComponent(returnedToken)}#profile`
          : '')

      if (effectiveEditUrl) {
        setSavedEditUrl(effectiveEditUrl)
      }

      setSubmittedData({
        ...savedProfile,
        edit_token: returnedToken,
        edit_url: effectiveEditUrl,
      })
      onSuccess?.(savedProfile)
    } catch {
      // Never fake success when request fails
      setErrorMessage(t('Gagal terhubung ke server untuk menyimpan profil. Silakan coba lagi.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoadingProfile) {
    return (
      <div className="rounded-2xl border border-border/70 bg-card p-6 sm:p-8 shadow-2xs flex items-center justify-center gap-3 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-primary" />
        <span>{t('Memuat data profil sponsor Anda...')}</span>
      </div>
    )
  }

  // Success confirmation view (Things 3 calm confirmation with hairline dividers)
  if (submittedData) {
    const displayedLogo = submittedData.logo_url || submittedData.logo_path || logoPreview
    return (
      <div className="rounded-2xl border border-border/80 border-l-2 border-l-emerald-500 bg-card p-5 sm:p-7 text-left shadow-2xs space-y-5 animate-in fade-in duration-300">
        <div className="flex items-start gap-3.5">
          <div className="rounded-full bg-emerald-500/15 p-2 text-emerald-700 dark:text-emerald-300 shrink-0 mt-0.5">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h3 className="font-display text-base sm:text-lg font-bold text-foreground">
              {t('Profil Sponsor Berhasil Disimpan')}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {t(
                'Data profil Anda sudah tersimpan permanen dan langsung disinkronkan ke direktori publik cuan.work.',
              )}
            </p>
          </div>
        </div>

        {/* Hairline Summary List (Zero nested boxes) */}
        <div className="border-t border-border/40 pt-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between pb-2 border-b border-border/40 gap-3">
            <span className="text-muted-foreground">{t('Nama Brand / Usaha')}:</span>
            <span className="font-semibold text-foreground text-right">{submittedData.brand_name}</span>
          </div>
          <div className="flex items-center justify-between pb-2 border-b border-border/40 gap-3">
            <span className="text-muted-foreground">{t('Email Terdaftar')}:</span>
            <span className="font-mono text-foreground text-right truncate">{submittedData.email}</span>
          </div>
          {submittedData.website_url && (
            <div className="flex items-center justify-between pb-2 border-b border-border/40 gap-3">
              <span className="text-muted-foreground">{t('Website / Tautan')}:</span>
              <a
                href={submittedData.website_url}
                target="_blank"
                rel="noreferrer"
                className="text-primary hover:underline font-medium text-right truncate max-w-[220px]"
              >
                {submittedData.website_url}
              </a>
            </div>
          )}
          {submittedData.github_username && (
            <div className="flex items-center justify-between pb-2 border-b border-border/40 gap-3">
              <span className="text-muted-foreground">{t('Username GitHub')}:</span>
              <span className="font-mono text-foreground text-right">@{submittedData.github_username}</span>
            </div>
          )}
          {submittedData.slogan && (
            <div className="flex items-start justify-between pb-2 border-b border-border/40 gap-4">
              <span className="text-muted-foreground shrink-0">{t('Tagline / Slogan')}:</span>
              <span className="text-foreground text-right italic leading-relaxed">{submittedData.slogan}</span>
            </div>
          )}
          {displayedLogo && (
            <div className="flex items-center justify-between pt-1">
              <span className="text-muted-foreground">{t('Logo Brand')}:</span>
              <div className="h-10 w-10 rounded-full border border-border/70 bg-background/80 p-1 flex items-center justify-center overflow-hidden">
                <img
                  src={displayedLogo}
                  alt={submittedData.brand_name}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            </div>
          )}
        </div>

        {/* Unique Owner Edit Link */}
        {savedEditUrl && (
          <div className="border-t border-border/40 pt-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground inline-flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-primary" />
                <span>{t('Tautan Edit Unik Pemilik Profil')}</span>
              </span>
              <button
                type="button"
                onClick={handleCopyEditLink}
                className="action-secondary min-h-8 px-3 text-2xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600" />
                    <span>{t('Tersalin!')}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>{t('Salin Tautan')}</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-2xs text-muted-foreground leading-relaxed">
              {t('Simpan tautan ini untuk mengedit profil sponsor Anda kapan saja dari perangkat mana pun.')}
            </p>
            <div className="font-mono text-[11px] text-muted-foreground break-all select-all">
              {savedEditUrl}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="border-t border-border/40 pt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setSubmittedData(null)}
              className="action-secondary min-h-10 px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{t('Edit Profil Lagi')}</span>
            </button>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="text-xs text-muted-foreground hover:text-foreground cursor-pointer px-2 py-1.5"
              >
                {t('Tutup')}
              </button>
            )}
          </div>
          {isEditMode && (
            <button
              type="button"
              onClick={handleSignOutSession}
              className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t('Keluar Sesi')}</span>
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      className={`rounded-2xl border ${
        isReturnBanner
          ? 'border-emerald-500/30 bg-card shadow-xs'
          : 'border-border/70 bg-card shadow-2xs'
      } p-5 sm:p-7 text-left space-y-6 transition-all`}
    >
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-0.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
            <Sparkles className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {isEditMode ? t('Mode Edit Profil Teridentifikasi') : t('Formulir Profil Mandiri Sponsor')}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {isEditMode && (
              <button
                type="button"
                onClick={handleSignOutSession}
                className="rounded-lg px-2 py-1 text-2xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors inline-flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="h-3 w-3" />
                <span>{t('Keluar Sesi')}</span>
              </button>
            )}
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors cursor-pointer"
                aria-label={t('Tutup formulir')}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-foreground">
          {isEditMode
            ? t('Perbarui Profil Brand & Akses Sponsor')
            : t('Lengkapi Profil Brand & Akses Sponsor')}
        </h3>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-2xl">
          {isEditMode
            ? t(
                'Anda masuk sebagai pemilik profil terverifikasi. Perubahan yang disimpan langsung memperbarui direktori sponsor resmi & data API.',
              )
            : t(
                'Kirimkan detail logo, tautan website, tagline, dan akun GitHub Anda secara mandiri agar langsung dipasangkan di direktori resmi Cuan.',
              )}
        </p>

        {/* Optional Token Restore Entry for Existing Owners */}
        {!isEditMode && (
          <div className="pt-1">
            {!showTokenInput ? (
              <button
                type="button"
                onClick={() => setShowTokenInput(true)}
                className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>{t('Sudah punya token atau tautan edit profil? Muat di sini')}</span>
              </button>
            ) : (
              <div className="pt-2 border-t border-border/40 flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder={t('Tempel token (sp_...) atau tautan edit profil')}
                  className="flex-1 rounded-xl border border-border/70 bg-background px-3.5 py-2 text-xs font-mono text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-hidden min-h-10"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleLoadWithTokenInput}
                    className="action-secondary min-h-10 px-4 text-xs font-semibold cursor-pointer"
                  >
                    {t('Muat Profil')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowTokenInput(false)
                      setTokenInput('')
                    }}
                    className="text-xs text-muted-foreground hover:text-foreground px-2 py-1.5 cursor-pointer"
                  >
                    {t('Batal')}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Error alert */}
      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-700 dark:text-rose-400 flex items-start gap-2.5"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{errorMessage}</span>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Email transaksi */}
          <div className="space-y-1.5">
            <label htmlFor="sponsor-email" className="block text-xs font-semibold text-foreground">
              {t('Email Transaksi / Pembelian')} <span className="text-rose-500">*</span>
            </label>
            <input
              id="sponsor-email"
              type="email"
              required
              readOnly={isEditMode}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@perusahaan.com"
              className={`w-full rounded-xl border border-border/70 px-3.5 py-2.5 text-sm font-medium text-foreground placeholder:text-muted-foreground/60 shadow-2xs focus:border-primary focus:outline-hidden transition-colors min-h-[44px] ${
                isEditMode ? 'bg-muted/40 cursor-not-allowed opacity-85' : 'bg-background'
              }`}
            />
            <p className="text-2xs text-muted-foreground leading-relaxed">
              {isEditMode
                ? t('Email pemilik terikat dengan token akses profil ini.')
                : t('Email yang Anda gunakan saat pembayaran di Dojo.')}
            </p>
          </div>

          {/* Nama Brand/Usaha */}
          <div className="space-y-1.5">
            <label htmlFor="sponsor-brand" className="block text-xs font-semibold text-foreground">
              {t('Nama Brand / Usaha')} <span className="text-rose-500">*</span>
            </label>
            <input
              id="sponsor-brand"
              type="text"
              required
              maxLength={120}
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder={t('Contoh: Acme Corp atau Jeon.Id')}
              className="w-full rounded-xl border border-border/70 bg-background px-3.5 py-2.5 text-sm font-medium text-foreground placeholder:text-muted-foreground/60 shadow-2xs focus:border-primary focus:outline-hidden transition-colors min-h-[44px]"
            />
            <p className="text-2xs text-muted-foreground leading-relaxed">
              {t('Nama yang akan ditampilkan di Leaderboard & README.')}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* URL Website/Medsos */}
          <div className="space-y-1.5">
            <label htmlFor="sponsor-url" className="block text-xs font-semibold text-foreground">
              {t('URL Website / Media Sosial')}
            </label>
            <div className="relative">
              <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                id="sponsor-url"
                type="text"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://perusahaan.com"
                className="w-full rounded-xl border border-border/70 bg-background pl-10 pr-3.5 py-2.5 text-sm font-medium text-foreground placeholder:text-muted-foreground/60 shadow-2xs focus:border-primary focus:outline-hidden transition-colors min-h-[44px]"
              />
            </div>
            <p className="text-2xs text-muted-foreground leading-relaxed">
              {t('Tautan dofollow permanen ke website atau profil bisnis Anda.')}
            </p>
          </div>

          {/* Username GitHub */}
          <div className="space-y-1.5">
            <label htmlFor="sponsor-github" className="block text-xs font-semibold text-foreground">
              {t('Username GitHub')}
            </label>
            <div className="relative">
              <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">
                <GithubIcon className="h-4 w-4 fill-current" />
              </div>
              <input
                id="sponsor-github"
                type="text"
                value={githubUsername}
                onChange={(e) => setGithubUsername(e.target.value)}
                placeholder="username (tanpa @)"
                className="w-full rounded-xl border border-border/70 bg-background pl-10 pr-3.5 py-2.5 text-sm font-medium text-foreground placeholder:text-muted-foreground/60 shadow-2xs focus:border-primary focus:outline-hidden transition-colors min-h-[44px]"
              />
            </div>
            <p className="text-2xs text-muted-foreground leading-relaxed">
              {t('Diperlukan untuk invite kolaborator private repo GitHub.')}
            </p>
          </div>
        </div>

        {/* Slogan/Tagline */}
        <div className="space-y-1.5">
          <label htmlFor="sponsor-slogan" className="block text-xs font-semibold text-foreground">
            {t('Slogan / Tagline Brand')}
          </label>
          <input
            id="sponsor-slogan"
            type="text"
            maxLength={250}
            value={slogan}
            onChange={(e) => setSlogan(e.target.value)}
            placeholder={t('Contoh: Platform otomatisasi cerdas untuk tim modern.')}
            className="w-full rounded-xl border border-border/70 bg-background px-3.5 py-2.5 text-sm font-medium text-foreground placeholder:text-muted-foreground/60 shadow-2xs focus:border-primary focus:outline-hidden transition-colors min-h-[44px]"
          />
          <p className="text-2xs text-muted-foreground leading-relaxed">
            {t('Deskripsi singkat 1 kalimat yang muncul saat kartu sponsor disorot.')}
          </p>
        </div>

        {/* Logo Section (Upload or URL) */}
        <div className="space-y-2 border-t border-border/40 pt-4">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-semibold text-foreground">
              {t('Logo Brand / Usaha')}
            </label>
            <div className="flex items-center gap-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setLogoMode('upload')
                  setClearLogo(false)
                }}
                className={`rounded-lg px-2.5 py-1 text-2xs font-medium cursor-pointer transition-colors ${
                  logoMode === 'upload'
                    ? 'bg-muted text-foreground font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Upload className="h-3 w-3 inline mr-1" />
                {t('Unggah File')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogoMode('url')
                  setClearLogo(false)
                }}
                className={`rounded-lg px-2.5 py-1 text-2xs font-medium cursor-pointer transition-colors ${
                  logoMode === 'url'
                    ? 'bg-muted text-foreground font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <LinkIcon className="h-3 w-3 inline mr-1" />
                {t('URL Gambar')}
              </button>
            </div>
          </div>

          {logoMode === 'upload' ? (
            <div className="space-y-2">
              {!logoPreview ? (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-xl border border-dashed border-border/80 hover:border-primary/60 bg-muted/20 hover:bg-muted/40 p-4 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-1.5 min-h-[90px]"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/svg+xml,image/webp"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  <div className="rounded-full bg-background p-2 text-muted-foreground shadow-2xs">
                    <Upload className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-medium text-foreground">
                    {t('Klik untuk pilih file logo (SVG, PNG, JPEG, WebP maks. 2MB)')}
                  </span>
                  <span className="text-2xs text-muted-foreground">
                    {t('Rasio kotak (1:1) atau landscape bersih disarankan.')}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between rounded-xl border border-border/70 bg-muted/30 p-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-12 w-12 rounded-lg border border-border/60 bg-background p-1 flex items-center justify-center overflow-hidden shrink-0">
                      <img
                        src={logoPreview}
                        alt="Logo Preview"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 text-left">
                      <p className="text-xs font-semibold text-foreground truncate">
                        {logoFile?.name || t('Logo Tersimpan')}
                      </p>
                      <p className="text-2xs text-muted-foreground">
                        {isUploadingLogo ? (
                          <span className="inline-flex items-center gap-1 text-primary">
                            <Loader2 className="h-2.5 w-2.5 animate-spin" />
                            {t('Mengunggah ke server...')}
                          </span>
                        ) : uploadedLogoPath ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                            <Check className="h-2.5 w-2.5" />
                            {t('Tersimpan di server')}
                          </span>
                        ) : (
                          t('Siap diunggah saat simpan')
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveFile}
                    className="rounded-lg p-1.5 text-muted-foreground hover:text-rose-600 hover:bg-background/80 transition-colors cursor-pointer"
                    title={t('Hapus logo')}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              <input
                type="url"
                value={logoUrl}
                onChange={(e) => {
                  setLogoUrl(e.target.value)
                  setClearLogo(false)
                }}
                placeholder="https://perusahaan.com/logo.png"
                className="w-full rounded-xl border border-border/70 bg-background px-3.5 py-2.5 text-sm font-medium text-foreground placeholder:text-muted-foreground/60 shadow-2xs focus:border-primary focus:outline-hidden transition-colors min-h-[44px]"
              />
              <p className="text-2xs text-muted-foreground leading-relaxed">
                {t('URL langsung ke file gambar/logo beresolusi tinggi.')}
              </p>
            </div>
          )}
        </div>

        {/* Submit Actions (Things 3 Calm Hairline Footer) */}
        <div className="border-t border-border/40 pt-4 space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-2xs text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{t('Data terlindungi dan hanya digunakan untuk keperluan sponsorship Cuan.')}</span>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || isUploadingLogo}
              className="action-primary w-full sm:w-auto min-h-11 sm:min-h-12 px-6 text-sm font-semibold justify-center gap-2 cursor-pointer shadow-xs transition-all hover:brightness-105 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t('Menyimpan Profil...')}</span>
                </>
              ) : (
                <>
                  <span>
                    {isEditMode ? t('Simpan Perubahan Profil') : t('Kirim Profil Sponsor')}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
