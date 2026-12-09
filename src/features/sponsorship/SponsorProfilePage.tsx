import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Sparkles, ArrowRight } from 'lucide-react'
import { Navbar } from '../../components/layout/Navbar'
import { Footer } from '../../components/layout/Footer'
import { GithubNoticeModal } from '../../components/common/GithubNoticeModal'
import { SeoHead } from '../../components/common/SeoHead'
import { SponsorProfileForm } from './components/SponsorProfileForm'
import { useLanguage } from '../../context/LanguageContext'

export function SponsorProfilePage() {
  const { t, language } = useLanguage()
  const [searchParams] = useSearchParams()
  const [showGithubModal, setShowGithubModal] = useState(false)

  const sponsorPath = language === 'en' ? '/en/sponsor' : '/sponsor'

  const title =
    language === 'en' ? 'Sponsor Profile — Cuan' : 'Profil Sponsor — Cuan'
  const description =
    language === 'en'
      ? 'Complete or update your sponsor brand profile — logo, website link, and tagline — on the official Cuan sponsor profile page.'
      : 'Lengkapi atau perbarui profil brand sponsor Anda — logo, tautan website, dan tagline — di halaman profil sponsor resmi Cuan.'

  const statusParam = searchParams.get('status')
  const isReturnFromCheckout =
    statusParam === 'pending' ||
    statusParam === 'success' ||
    Boolean(searchParams.get('order_id'))

  return (
    <div className="min-h-dvh bg-background text-foreground overflow-x-hidden w-full">
      <SeoHead title={title} description={description} lang={language} path="/sponsor/profile" />
      <Navbar onOpenGithubModal={() => setShowGithubModal(true)} />

      <main className="pb-24">
        <section className="mx-auto max-w-2xl px-4 pt-10 sm:px-8 sm:pt-14">
          <h1 className="text-3xl sm:text-4xl tracking-tight text-foreground text-balance">
            <span className="font-display font-bold">{t('Profil Sponsor')}</span>
          </h1>
          <p className="mt-3 text-sm sm:text-base text-muted-foreground leading-relaxed">
            {t(
              'Halaman ini adalah satu-satunya tempat untuk melengkapi atau memperbarui profil sponsor Anda — logo, tautan website, dan tagline yang tampil di Wall of Fame cuan.work.',
            )}
          </p>

          {isReturnFromCheckout && (
            <div className="mt-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-emerald-800 dark:text-emerald-300 flex items-start gap-3.5">
              <Sparkles className="h-5 w-5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
              <div>
                <h2 className="font-display font-bold text-sm sm:text-base">
                  {statusParam === 'success'
                    ? t('Pembayaran sponsor berhasil diverifikasi!')
                    : t('Terima kasih atas kontribusi sponsor Anda!')}
                </h2>
                <p className="text-xs sm:text-sm mt-1 leading-relaxed opacity-90">
                  {t(
                    'Dukungan Anda sedang diproses. Silakan lengkapi profil brand, tautan, dan logo Anda pada formulir di bawah ini agar langsung kami tampilkan di direktori sponsor resmi & repositori GitHub.',
                  )}
                </p>
              </div>
            </div>
          )}

          <div className="mt-6">
            <SponsorProfileForm
              isReturnBanner={isReturnFromCheckout}
              initialOrderId={searchParams.get('order_id') || ''}
              initialEmail={searchParams.get('email') || ''}
              initialToken={searchParams.get('token') || ''}
            />
          </div>

          <p className="mt-6 text-sm text-muted-foreground">
            <Link
              to={sponsorPath}
              className="font-medium text-primary hover:underline inline-flex items-center gap-1.5"
            >
              <span>{t('Kembali ke halaman sponsor & Wall of Fame')}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </p>
        </section>
      </main>

      <Footer onOpenGithubModal={() => setShowGithubModal(true)} />
      <GithubNoticeModal
        isOpen={showGithubModal}
        onClose={() => setShowGithubModal(false)}
        actionLabel={t('Dukung Sekarang')}
      />
    </div>
  )
}

export default SponsorProfilePage
