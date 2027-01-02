import { Link } from 'react-router-dom'
import { X, ExternalLink, AlertTriangle } from 'lucide-react'
import { useLanguage } from '../../context/LanguageContext'

interface GithubNoticeModalProps {
  isOpen: boolean
  onClose: () => void
  onActionClick?: () => void
  actionLabel?: string
}

export function GithubNoticeModal({
  isOpen,
  onClose,
}: GithubNoticeModalProps) {
  const { t, language } = useLanguage()
  const sponsorPath = language === 'en' ? '/en/sponsor' : '/sponsor'
  const docsPath = language === 'en' ? '/en/docs' : '/docs'

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="github-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-border/80 bg-card p-6 shadow-xl space-y-4 text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div>
              <h3 id="github-modal-title" className="font-display text-base font-bold text-foreground">
                {t('Status Pengembangan Cuan')}
              </h3>
              <div className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>{t('Sponsorware · Pengembangan aktif v0.9/dev')}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            aria-label={t('Tutup')}
          >
            <X className="h-5 w-5" strokeWidth={1.5} />
          </button>
        </div>

        {/* Stability Warning */}
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 dark:bg-amber-500/10 p-3.5 space-y-1.5 text-xs">
          <div className="inline-flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{t('Status Kestabilan: Masih Belum Stabil (Developer Preview)')}</span>
          </div>
          <p className="text-foreground/80 leading-relaxed">
            {t(
              'Cuan masih dalam pengembangan aktif v0.9/dev dan belum tersedia untuk unduhan publik. Target 100 Founding Backer mendukung rilis open-source v1.0. Founding Backer mendapat akses private repository, dev updates, pencantuman nama di README/web, dan akses penuh saat rilis.',
            )}
          </p>
        </div>

        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          {t(
            'Halaman Sponsor menjelaskan cara mendukung pengembangan Cuan dan memperoleh eksposur brand melalui logo serta backlink dofollow permanen.',
          )}
        </p>

        <div className="rounded-xl border border-border/60 bg-muted/20 p-3 text-xs text-muted-foreground flex items-center justify-between">
          <span>{t('Lisensi Terbuka:')}</span>
          <span className="font-mono font-semibold text-foreground">Apache License 2.0</span>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row gap-2">
          <Link
            to={sponsorPath}
            onClick={onClose}
            className="action-primary flex-1 min-h-11 px-4 text-xs sm:text-sm font-semibold justify-center items-center text-center inline-flex gap-2 cursor-pointer shadow-xs"
          >
            <span>{t('Dukung pengembangan & eksposur brand')}</span>
            <ExternalLink className="h-3.5 w-3.5 opacity-80" />
          </Link>
          <Link
            to={docsPath}
            onClick={onClose}
            className="action-secondary min-h-11 px-4 text-xs sm:text-sm font-semibold justify-center items-center inline-flex cursor-pointer"
          >
            {t('Dokumentasi')}
          </Link>
          <Link
            to={`${sponsorPath}#directory`}
            onClick={onClose}
            className="action-secondary min-h-11 px-4 text-xs sm:text-sm font-semibold justify-center items-center inline-flex cursor-pointer"
          >
            {t('Hall of Fame')}
          </Link>
        </div>
      </div>
    </div>
  )
}
