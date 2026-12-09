import fs from 'node:fs/promises'
import path from 'node:path'
import { createRequire } from 'node:module'
import { preview } from 'vite'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.CUAN_BROWSER_MODULE || 'playwright-core')

const outputDir = process.env.CUAN_TASK_ARTIFACTS_DIR || path.join(process.cwd(), '.verify-artifacts')
await fs.mkdir(outputDir, { recursive: true })

const landingRoot = process.cwd()
const server = await preview({
  root: landingRoot,
  preview: { host: '127.0.0.1', port: 0, open: false },
})

const port = server.httpServer.address().port
const baseUrl = `http://127.0.0.1:${port}`
console.log(`Preview server running at ${baseUrl}`)

const browser = await chromium.launch({ headless: true })

try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  })
  const page = await context.newPage()

  // 1. Test /docs/work-with-cuan (Indonesian)
  await page.goto(`${baseUrl}/docs/work-with-cuan`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  const idTitle = await page.title()
  console.log('ID Docs Title:', idTitle)
  if (!idTitle.includes('Bekerja dengan Cuan')) {
    throw new Error(`Expected ID title to have 'Bekerja dengan Cuan', got: ${idTitle}`)
  }

  // Capture desktop ID
  await page.screenshot({
    path: path.join(outputDir, 'seo-01-work-with-cuan-desktop-id.png'),
  })
  console.log('Captured seo-01-work-with-cuan-desktop-id.png')

  // Capture scrolled status indicators section
  const statusSec = page.locator('#status-indicators')
  await statusSec.scrollIntoViewIfNeeded()
  await page.waitForTimeout(300)
  await statusSec.screenshot({
    path: path.join(outputDir, 'seo-07-status-symbols-desktop.png'),
  })
  console.log('Captured seo-07-status-symbols-desktop.png')

  // 2. Test clicking EN button in navbar from /docs/work-with-cuan
  const enBtn = page.locator('header button:has-text("ID")')
  await enBtn.click()
  await page.waitForTimeout(400)
  console.log('Current URL after EN click:', page.url())
  if (!page.url().includes('/en/docs/work-with-cuan')) {
    throw new Error(`Expected URL to have '/en/docs/work-with-cuan', got: ${page.url()}`)
  }
  const enTitle = await page.title()
  console.log('EN Docs Title:', enTitle)
  if (!enTitle.includes('Work with Cuan')) {
    throw new Error(`Expected EN title to have 'Work with Cuan', got: ${enTitle}`)
  }

  // Capture desktop EN
  await page.screenshot({
    path: path.join(outputDir, 'seo-02-work-with-cuan-desktop-en.png'),
  })
  console.log('Captured seo-02-work-with-cuan-desktop-en.png')

  // 3. Test legacy slug redirect /docs/work-with-agent -> /docs/work-with-cuan
  await page.goto(`${baseUrl}/docs/work-with-agent`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(300)
  console.log('URL after visiting /docs/work-with-agent:', page.url())
  if (!page.url().endsWith('/docs/work-with-cuan')) {
    throw new Error(`Expected redirect to /docs/work-with-cuan, got: ${page.url()}`)
  }

  // 4. Test Customer Support Live Chat Widget subsection notes
  await page.goto(`${baseUrl}/docs/customer-support`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(300)
  await page.screenshot({
    path: path.join(outputDir, 'seo-03-customer-support-widget-desktop.png'),
  })
  console.log('Captured seo-03-customer-support-widget-desktop.png')

  // 5. Test English Landing Page /en
  await page.goto(`${baseUrl}/en`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  const lpEnTitle = await page.title()
  console.log('EN Landing Title:', lpEnTitle)
  await page.screenshot({
    path: path.join(outputDir, 'seo-04-landing-en-desktop.png'),
  })
  console.log('Captured seo-04-landing-en-desktop.png')

  // 5b. Verify hero platform logo row on /en sits between subheadline and Quick Install box
  const enHeroLogos = page.locator('#hero-platform-logos')
  if (!(await enHeroLogos.isVisible())) {
    throw new Error('Hero platform logo row is not visible on /en')
  }
  const enLogoCount = await enHeroLogos.locator('[role="listitem"]').count()
  if (enLogoCount !== 13) {
    throw new Error(`Expected 13 hero logos on /en, got ${enLogoCount}`)
  }
  for (const name of ['WordPress', 'WooCommerce', 'CodeCanyon', 'GitHub', 'Ghost', 'Laravel', 'Cloudflare', 'YouTube', 'TikTok', 'Reels', 'Pinterest', 'Telegram', 'Discord']) {
    if ((await enHeroLogos.locator(`[aria-label="${name}"]`).count()) !== 1) {
      throw new Error(`Missing hero platform logo on /en: ${name}`)
    }
  }
  const enSubheadlineBox = await page.locator('#landing-title + p').boundingBox()
  const enLogoBox = await enHeroLogos.boundingBox()
  const enInstallBox = await page.locator('#quick-install').boundingBox()
  if (!enSubheadlineBox || !enLogoBox || !enInstallBox) {
    throw new Error('Unable to measure hero layout boxes on /en')
  }
  if (!(enSubheadlineBox.y + enSubheadlineBox.height <= enLogoBox.y && enLogoBox.y + enLogoBox.height <= enInstallBox.y)) {
    throw new Error('Hero logo row on /en is not between subheadline and Quick Install box')
  }
  console.log('Verified: /en hero platform logo row sits above the Quick Install box.')

  // 6. Test English Sponsor Page /en/sponsor
  await page.goto(`${baseUrl}/en/sponsor`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  const sponsorEnTitle = await page.title()
  console.log('EN Sponsor Title:', sponsorEnTitle)
  await page.screenshot({
    path: path.join(outputDir, 'seo-05-sponsor-en-desktop.png'),
  })
  console.log('Captured seo-05-sponsor-en-desktop.png')

  // 7. Test Example Section: Social Media Automation
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(`${baseUrl}/docs/social-media-automation`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(300)
  const socialTitle = await page.title()
  console.log('Social Media Title:', socialTitle)
  await page.screenshot({
    path: path.join(outputDir, 'seo-09-social-media-automation-desktop.png'),
  })
  console.log('Captured seo-09-social-media-automation-desktop.png')

  // Capture the documented social media workflow content
  const proofCard = page.locator('#wip-status')
  await proofCard.scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  await page.screenshot({
    path: path.join(outputDir, 'seo-12-social-media-docs-content.png'),
  })
  console.log('Captured seo-12-social-media-docs-content.png')

  // 8. Test Example Section: WordPress Niche Site
  await page.goto(`${baseUrl}/docs/wordpress-niche-site`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(300)
  const wpTitle = await page.title()
  console.log('WP Niche Site Title:', wpTitle)
  await page.screenshot({
    path: path.join(outputDir, 'seo-10-wordpress-niche-site-desktop.png'),
  })
  console.log('Captured seo-10-wordpress-niche-site-desktop.png')

  // 9. Test Mobile Viewport 390x844 on /en/docs/social-media-automation
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${baseUrl}/en/docs/social-media-automation`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(300)
  await page.screenshot({
    path: path.join(outputDir, 'seo-11-social-media-mobile-en.png'),
  })
  console.log('Captured seo-11-social-media-mobile-en.png')

  await context.close()
  console.log('All tests passed successfully!')
} finally {
  await browser.close()
  await server.close()
}
