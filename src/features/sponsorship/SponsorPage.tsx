import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { Navbar } from '../../components/layout/Navbar'
import { Footer } from '../../components/layout/Footer'
import { GithubNoticeModal } from '../../components/common/GithubNoticeModal'
import { SeoHead } from '../../components/common/SeoHead'
import { SponsorHero } from './components/SponsorHero'
import { SponsorCheckoutForm } from './components/SponsorCheckoutForm'
import { SponsorDirectory } from './components/SponsorDirectory'
import { SponsorFaq } from './components/SponsorFaq'
import { SponsorItem, SPONSORWARE_TARGET } from './types'
import { useLanguage } from '../../context/LanguageContext'

export function SponsorPage() {
  const { t, language } = useLanguage()
  const [searchParams] = useSearchParams()

  const title =
    language === 'en'
      ? 'Founding Backer Program — Cuan'
      : 'Program Sponsor Founding — Cuan'
  const description =
    language === 'en'
      ? 'Support active Cuan v0.9/dev development and brand exposure with permanent logo and dofollow backlink placement. Founding Backers receive private repository access and dev updates toward the open-source v1.0 release.'
      : 'Dukung pengembangan aktif Cuan v0.9/dev dan eksposur brand melalui penempatan logo serta backlink dofollow permanen. Founding Backer mendapat akses private repo dan dev updates menuju rilis open-source v1.0.'

  const [sponsors, setSponsors] = useState<SponsorItem[]>([])
  const [totalCount, setTotalCount] = useState<number>(100)
  const [targetCount, setTargetCount] = useState<number>(SPONSORWARE_TARGET)
  const [showGithubModal, setShowGithubModal] = useState(false)
  const [selectedAmount, setSelectedAmount] = useState<number>(300_000)
  const [isCustomAmount, setIsCustomAmount] = useState<boolean>(false)

  const checkoutRef = useRef<HTMLDivElement>(null)

  const profilePath = language === 'en' ? '/en/sponsor/profile' : '/sponsor/profile'

  // Profil sponsor tinggal di halaman profil terpisah (single source of truth).
  // URL lama yang dulu menanam formulir di halaman ini dialihkan ke sana,
  // dengan query string (status/order_id/email/token) tetap diteruskan.
  const legacyProfileParams = new URLSearchParams(searchParams)
  const isLegacyProfileUrl =
    Boolean(searchParams.get('token')) ||
    searchParams.get('status') === 'pending' ||
    searchParams.get('status') === 'success' ||
    Boolean(searchParams.get('order_id')) ||
    searchParams.get('action') === 'profile'

  const refreshSponsors = useCallback(() => {
    fetch('/api/sponsors/current', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.sponsors && Array.isArray(data.sponsors)) {
          setSponsors(data.sponsors)
        }
        if (typeof data?.total === 'number') {
          setTotalCount(data.total)
        }
        if (typeof data?.target === 'number') {
          setTargetCount(data.target)
        }
      })
      .catch(() => null)
  }, [])

  useEffect(() => {
    refreshSponsors()
  }, [refreshSponsors])

  // Smooth scroll to anchor if URL contains hash (e.g. #directory or #checkout)
  useEffect(() => {
    if (window.location.hash && window.location.hash !== '#profile') {
      const timer = setTimeout(() => {
        const el = document.querySelector(window.location.hash)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' })
        }
      }, 350)
      return () => clearTimeout(timer)
    }
  }, [sponsors])

  const minTop5Benchmark = useMemo(() => {
    if (!sponsors || sponsors.length < 5) {
      return 300_000
    }
    const fifthAmount = sponsors[4]?.amount_idr || 300_000
    return fifthAmount + 10_000
  }, [sponsors])

  const scrollToCheckout = (amount?: number) => {
    if (amount) {
      setSelectedAmount(amount)
      setIsCustomAmount(false)
    }
    checkoutRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const isProfileHash =
    typeof window !== 'undefined' && window.location.hash === '#profile'

  if (isLegacyProfileUrl || isProfileHash) {
    const query = legacyProfileParams.toString()
    return <Navigate to={query ? `${profilePath}?${query}` : profilePath} replace />
  }

  return (
    <div className="min-h-dvh bg-background text-foreground overflow-x-hidden w-full">
      <SeoHead
        title={title}
        description={description}
        lang={language}
        path="/sponsor"
      />
      {/* 1. Global Navigation */}
      <Navbar
        onOpenGithubModal={() => setShowGithubModal(true)}
      />

      <main className="pb-24">
        {/* 2. Hero Section & Value Highlights */}
        <SponsorHero sponsorCount={totalCount} target={targetCount} />

        {/* 3. Direct Unified Checkout Form */}
        <SponsorCheckoutForm
          checkoutRef={checkoutRef}
          sponsors={sponsors}
          minTop5Benchmark={minTop5Benchmark}
          selectedAmount={selectedAmount}
          setSelectedAmount={setSelectedAmount}
          isCustomAmount={isCustomAmount}
          setIsCustomAmount={setIsCustomAmount}
        />

        {/* 4. Dynamic Founding Sponsors Directory & Wall of Fame */}
        <SponsorDirectory sponsors={sponsors} totalCount={totalCount} />

        {/* 5. FAQ Section */}
        <SponsorFaq />
      </main>

      {/* 6. Global Footer */}
      <Footer onOpenGithubModal={() => setShowGithubModal(true)} />

      {/* 7. Shared GitHub Notice Modal */}
      <GithubNoticeModal
        isOpen={showGithubModal}
        onClose={() => setShowGithubModal(false)}
        actionLabel={t('Dukung Sekarang')}
        onActionClick={() => scrollToCheckout()}
      />
    </div>
  )
}

export default SponsorPage
