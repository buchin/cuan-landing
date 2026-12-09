import { Globe } from 'lucide-react'
import {
  BcaIcon,
  StripeIcon,
  GithubIcon,
  FacebookIcon,
  SubstackIcon,
} from '../../../components/brand/BrandIcons'
import { useLanguage } from '../../../context/LanguageContext'
import { SPONSORWARE_TARGET } from '../types'

interface SponsorHeroProps {
  sponsorCount?: number
  target?: number
}

export function SponsorHero({
  sponsorCount = 100,
  target = SPONSORWARE_TARGET,
}: SponsorHeroProps) {
  const { t } = useLanguage()
  const percent = Math.min(100, Math.round((sponsorCount / target) * 100))
  const isTargetMet = sponsorCount >= target

  return (
    <>
      {/* Hero Section */}
      <section className="mx-auto max-w-4xl px-4 pt-10 pb-8 text-center sm:px-8 sm:pt-14 sm:pb-10">
        <h1 className="text-3xl sm:text-5xl md:text-6xl lg:leading-[1.12] tracking-tight text-foreground text-balance">
          {isTargetMet ? (
            <>
              <span className="font-display font-bold">{t('Komitmen Terpenuhi: Cuan Resmi')}</span>{' '}
              <span className="font-serif italic font-normal text-foreground/90 whitespace-nowrap">
                {t('Open Source!')}
              </span>
            </>
          ) : (
            <>
              <span className="font-display font-bold">{t('Bantu Rilis Cuan v1.0 Jadi')}</span>{' '}
              <span className="font-serif italic font-normal text-foreground/90 whitespace-nowrap">
                {t('Open Source.')}
              </span>
            </>
          )}
        </h1>

        <p className="mt-4 text-sm sm:text-base md:text-lg text-muted-foreground leading-relaxed max-w-2xl mx-auto text-balance">
          {isTargetMet
            ? t(
                'Berkat 100 Founding Backers yang luar biasa, repositori Cuan resmi dibuka untuk publik sebagai Public Alpha (Developer Preview). Dukung pengembangan aktif untuk mendapatkan penempatan permanen di Wall of Fame.',
              )
            : t(
                'Script Cuan saat ini dalam tahap pengembangan aktif dan akan dirilis gratis di GitHub saat 100 sponsor komunitas terpenuhi. Dukung mulai Rp 300.000 (Bayar Suka-Suka) untuk tercatat permanen sebagai Founding Backer di Wall of Fame.',
              )}
        </p>

        {/* Milestone Progress Card */}
        <div className="mx-auto max-w-md mt-6 mb-7 rounded-2xl border border-border/70 bg-card p-4 sm:p-5 shadow-2xs text-left space-y-2.5">
          <div className="flex items-center justify-between text-xs sm:text-sm font-semibold text-foreground">
            <span className="text-muted-foreground">
              {isTargetMet ? t('Status Milestone Sponsorware') : t('Progress Menuju Rilis Publik')}
            </span>
            <span className="font-mono font-bold text-foreground tabular-nums">
              {sponsorCount} / {target}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-muted/80 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {isTargetMet
                ? t('Target 100 sponsor tercapai! Repositori dibuka di GitHub (Public Alpha)')
                : `${target - sponsorCount} ${t('sponsor lagi menuju rilis gratis')}`}
            </span>
            <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
              {percent}%
            </span>
          </div>
        </div>

      </section>

      {/* Value Highlights Cards */}
      <section className="mx-auto max-w-5xl px-4 sm:px-8 mb-16">
        <div className="grid gap-4 sm:gap-5 sm:grid-cols-3">
          {/* Highlight 1 */}
          <div className="rounded-2xl border border-border/60 bg-card p-5 sm:p-6 shadow-2xs text-left flex flex-col justify-between">
            <div>
              <div className="mb-3.5 flex items-center gap-2.5 text-foreground/80">
                <GithubIcon className="h-5 w-5 shrink-0" aria-label="GitHub" />
                <Globe className="h-5 w-5 text-foreground/80 shrink-0" strokeWidth={1.75} aria-label="cuan.work" />
              </div>
              <h3 className="font-display text-sm sm:text-base font-bold text-foreground">
                {t('Wall of Fame Permanen')}
              </h3>
              <p className="mt-2 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {t(
                  'Pencantuman permanen logo brand & backlink dofollow di Wall of Fame cuan.work, serta README GitHub resmi Cuan.',
                )}
              </p>
            </div>
          </div>

          {/* Highlight 2 */}
          <div className="rounded-2xl border border-border/60 bg-card p-5 sm:p-6 shadow-2xs text-left flex flex-col justify-between">
            <div>
              <div className="mb-3.5 flex items-center gap-2.5 text-foreground/80">
                <FacebookIcon className="h-5 w-5 shrink-0" aria-label="Facebook" />
                <SubstackIcon className="h-5 w-5 shrink-0" aria-label="Substack" />
              </div>
              <h3 className="font-display text-sm sm:text-base font-bold text-foreground">
                {t('Sorotan Audiens')}
              </h3>
              <p className="mt-2 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {t(
                  'Sorotan berkala ke 63.000+ audiens untuk sponsor Titan di Facebook Buchin & Buletin Dojo.',
                )}
              </p>
            </div>
          </div>

          {/* Highlight 3 */}
          <div className="rounded-2xl border border-border/60 bg-card p-5 sm:p-6 shadow-2xs text-left flex flex-col justify-between">
            <div>
              <div className="mb-3.5 flex items-center gap-3 text-foreground/85">
                <BcaIcon className="h-4 w-auto fill-current" />
                <span className="text-border/80 text-xs font-mono select-none">/</span>
                <StripeIcon className="h-4 w-auto fill-current" />
              </div>
              <h3 className="font-display text-sm sm:text-base font-bold text-foreground">
                {t('Bayar Suka-Suka (Min. Rp 300rb)')}
              </h3>
              <p className="mt-2 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {t(
                  'Satu kali pembayaran tanpa biaya langganan berulang. Mendukung Transfer Bank BCA (Lokal) dan Stripe (Internasional) via Dojo Checkout yang aman.',
                )}
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
