import { Link } from 'react-router-dom'
import {
  ShieldCheck,
  Zap,
  Check,
} from 'lucide-react'
import {
  WordPressIcon,
  WooCommerceIcon,
  EnvatoIcon,
  GithubIcon,
  GhostIcon,
  LaravelIcon,
  CloudflareIcon,
  YouTubeIcon,
  TikTokIcon,
  InstagramIcon,
  PinterestIcon,
  TelegramIcon,
  DiscordIcon,
} from '../../../components/brand/BrandIcons'
import { useLanguage } from '../../../context/LanguageContext'

const platformLogos = [
  { name: 'WordPress', color: 'hover:text-[#21759B]', Icon: WordPressIcon },
  { name: 'WooCommerce', color: 'hover:text-[#96588A]', Icon: WooCommerceIcon },
  { name: 'CodeCanyon', color: 'hover:text-[#82B541]', Icon: EnvatoIcon },
  { name: 'GitHub', color: 'hover:text-black dark:hover:text-white', Icon: GithubIcon },
  { name: 'Ghost', color: 'hover:text-[#15171A] dark:hover:text-white', Icon: GhostIcon },
  { name: 'Laravel', color: 'hover:text-[#FF2D20]', Icon: LaravelIcon },
  { name: 'Cloudflare', color: 'hover:text-[#F38020]', Icon: CloudflareIcon },
  { name: 'YouTube', color: 'hover:text-[#FF0000]', Icon: YouTubeIcon },
  { name: 'TikTok', color: 'hover:text-[#FE2C55]', Icon: TikTokIcon },
  { name: 'Reels', color: 'hover:text-[#E4405F]', Icon: InstagramIcon },
  { name: 'Pinterest', color: 'hover:text-[#BD081C]', Icon: PinterestIcon },
  { name: 'Telegram', color: 'hover:text-[#24A1DE]', Icon: TelegramIcon },
  { name: 'Discord', color: 'hover:text-[#5865F2]', Icon: DiscordIcon },
]

export function HeroSection() {
  const { t, language } = useLanguage()
  const sponsorPath = language === 'en' ? '/en/sponsor' : '/sponsor'

  return (
    <section
      className="relative mx-auto max-w-6xl px-6 pb-12 pt-10 text-center sm:px-8 sm:pb-16 sm:pt-14"
      aria-labelledby="landing-title"
    >
      <div className="mx-auto max-w-3xl">
        <h1
          id="landing-title"
          className="text-4xl sm:text-5xl md:text-6xl lg:leading-[1.12] tracking-tight text-foreground max-w-3xl mx-auto"
        >
          <span className="font-display font-bold">{t('AI untuk Kelola Aset Digital')}</span>{' '}
          <span className="font-serif italic font-normal text-foreground/90">{t('dari Ide sampai Cuan.')}</span>
        </h1>

        <p className="mt-4 sm:mt-5 text-sm sm:text-base md:text-lg font-normal text-muted-foreground/90 leading-relaxed max-w-2xl mx-auto">
          {t('Dari website, blog, toko online, konten sosmed, hingga custom script — Cuan bantu jalankan berbagai proyek digital Anda di server sendiri.')}
        </p>

        {/* Calm Monochrome Platform Logo Wall */}
        <div
          id="hero-platform-logos"
          role="list"
          aria-label={t('Ekosistem Project')}
          className="mt-6 sm:mt-7 flex flex-wrap items-center justify-center gap-x-4 gap-y-3 sm:gap-x-5 max-w-2xl mx-auto"
        >
          {platformLogos.map(({ name, color, Icon: BrandSvg }) => (
            <span
              key={name}
              role="listitem"
              aria-label={name}
              title={name}
              className={`inline-flex items-center justify-center text-muted-foreground transition-colors duration-200 ${color}`}
            >
              <BrandSvg className="h-5 w-5 shrink-0" />
            </span>
          ))}
        </div>

        <div className="mt-8 max-w-xl mx-auto w-full space-y-2">
          <p className="text-xs sm:text-sm text-muted-foreground/90 leading-relaxed">
            <strong className="font-medium text-foreground/85">{t('Sponsorware · Pengembangan aktif v0.9/dev')}</strong>{' '}
            {t('Cuan belum tersedia untuk unduhan publik. Founding Backer mendapat akses private repo GitHub, dev updates, pencantuman nama di README/web, dan akses penuh saat rilis open-source v1.0 (target 100 backer).')}
          </p>
          <p className="text-xs sm:text-sm">
            <Link
              to={sponsorPath}
              className="font-medium text-primary hover:underline inline-flex items-center gap-1"
            >
              <span>{t('Pelajari program Founding Backer')}</span>
              <span aria-hidden="true">→</span>
            </Link>
          </p>
        </div>
      </div>

      {/* Centered 3-Device Mockup Showcase */}
      <div className="mx-auto mt-10 max-w-4xl sm:mt-14">
        <div className="relative">
          <img
            src="/landing/cuan.webp"
            alt={t('Cuan multi-device workspace on Laptop, Tablet, and Mobile')}
            width={2000}
            height={1088}
            className="max-h-[480px] w-full object-contain [filter:drop-shadow(0_16px_36px_rgba(0,0,0,0.08))_drop-shadow(0_4px_12px_rgba(0,0,0,0.03))]"
            loading="eager"
          />
        </div>
      </div>

      {/* Trust Highlights */}
      <div className="mx-auto mt-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-xs sm:text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4" strokeWidth={1.5} />
          {t('Kendali penuh di server sendiri')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Zap className="h-4 w-4" strokeWidth={1.5} />
          {t('Bebas biaya dobel · Bawa akun resmi AI sendiri (Claude, ChatGPT, Gemini, DeepSeek)')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Check className="h-4 w-4 text-emerald-500" strokeWidth={1.5} />
          {t('Nol biaya langganan platform tambahan')}
        </span>
      </div>
    </section>
  )
}
