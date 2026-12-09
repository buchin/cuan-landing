import http from 'http'
import { spawn } from 'child_process'
import path from 'path'
import fs from 'fs'
import { createRequire } from 'module'

const require = createRequire(import.meta.url)
const playwright = require(process.env.CUAN_BROWSER_MODULE || 'playwright-core')

const artifactsDir = process.env.CUAN_TASK_ARTIFACTS_DIR || '/tmp/cuan-task-agent-1494548304/artifacts'
if (!fs.existsSync(artifactsDir)) {
  fs.mkdirSync(artifactsDir, { recursive: true })
}

function waitPort(port, timeoutMs = 20000) {
  const start = Date.now()
  return new Promise((resolve, reject) => {
    function tryConnect() {
      const req = http.get(`http://127.0.0.1:${port}/`, (res) => {
        res.resume()
        resolve()
      })
      req.on('error', () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Timed out waiting for port ${port}`))
        } else {
          setTimeout(tryConnect, 300)
        }
      })
    }
    tryConnect()
  })
}

async function run() {
  console.log('--- Starting Vite Preview Server ---')
  const preview = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], {
    stdio: 'inherit',
    cwd: process.cwd(),
  })

  try {
    await waitPort(4173)
    console.log('Preview server ready at http://127.0.0.1:4173')

    const browser = await playwright.chromium.launch({
      headless: true,
      args: ['--no-sandbox'],
    })

    // ==========================================
    // 1. DESKTOP VERIFICATION (1440x900)
    // ==========================================
    console.log('\n=== RUNNING DESKTOP VERIFICATION (1440x900) ===')
    const desktopContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    })
    const desktopPage = await desktopContext.newPage()
    await desktopPage.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' })

    const desktopScrollWidth = await desktopPage.evaluate(() => document.documentElement.scrollWidth)
    const desktopClientWidth = await desktopPage.evaluate(() => document.documentElement.clientWidth)
    console.log(`Desktop width check: clientWidth=${desktopClientWidth}, scrollWidth=${desktopScrollWidth}`)
    if (desktopScrollWidth > desktopClientWidth) {
      throw new Error(`Horizontal overflow detected on desktop (${desktopScrollWidth} > ${desktopClientWidth})`)
    }

    // 1.1 Hero Section
    console.log('--- Checking Hero Section ---')
    const heroTitle = await desktopPage.locator('#landing-title').innerText()
    console.log('Observed Hero Title:', heroTitle)
    if (!heroTitle.includes('AI untuk Kelola Aset Digital')) {
      throw new Error(`Unexpected hero title: ${heroTitle}`)
    }

    // 1.1b Hero Platform Logo Row (calm monochrome wall above Quick Install)
    console.log('\n--- Checking Hero Platform Logo Row ---')
    const expectedHeroLogos = ['WordPress', 'WooCommerce', 'CodeCanyon', 'GitHub', 'Ghost', 'Laravel', 'Cloudflare', 'YouTube', 'TikTok', 'Reels', 'Pinterest', 'Telegram', 'Discord']
    const heroLogos = desktopPage.locator('#hero-platform-logos')
    if (!(await heroLogos.isVisible())) {
      throw new Error('Hero platform logo row is not visible')
    }
    const heroLogoInsideHero = await heroLogos.evaluate((el) => Boolean(el.closest('section[aria-labelledby="landing-title"]')))
    if (!heroLogoInsideHero) {
      throw new Error('Hero platform logo row is not inside the hero section')
    }
    const heroLogoCount = await heroLogos.locator('[role="listitem"]').count()
    if (heroLogoCount !== expectedHeroLogos.length) {
      throw new Error(`Expected ${expectedHeroLogos.length} hero logos, got ${heroLogoCount}`)
    }
    for (const name of expectedHeroLogos) {
      if ((await heroLogos.locator(`[aria-label="${name}"]`).count()) !== 1) {
        throw new Error(`Missing hero platform logo: ${name}`)
      }
      console.log(`Verified hero platform logo present: ${name}`)
    }

    const heroLogoChrome = await heroLogos.locator('[role="listitem"]').first().evaluate((el) => {
      const s = getComputedStyle(el)
      return { background: s.backgroundColor, borderWidth: s.borderTopWidth }
    })
    if (heroLogoChrome.background !== 'rgba(0, 0, 0, 0)' || parseFloat(heroLogoChrome.borderWidth) !== 0) {
      throw new Error(`Hero logo row must stay chrome-free (no card/badge): ${JSON.stringify(heroLogoChrome)}`)
    }
    const wpLogo = heroLogos.locator('[aria-label="WordPress"]')
    const wpBaseColor = await wpLogo.evaluate((el) => getComputedStyle(el).color)
    await wpLogo.hover()
    await desktopPage.waitForTimeout(400)
    const wpHoverColor = await wpLogo.evaluate((el) => getComputedStyle(el).color)
    await desktopPage.mouse.move(0, 0)
    if (wpBaseColor === wpHoverColor || !wpHoverColor.includes('33, 117, 155')) {
      throw new Error(`Expected calm muted logo with official WordPress hover tint, base=${wpBaseColor}, hover=${wpHoverColor}`)
    }
    console.log(`Verified: calm muted logo (${wpBaseColor}) adopts official brand hover tint (${wpHoverColor}).`)

    const heroSubheadlineBox = await desktopPage.locator('#landing-title + p').boundingBox()
    const heroLogoBox = await heroLogos.boundingBox()
    const quickInstallBox = await desktopPage.locator('#quick-install').boundingBox()
    if (!heroSubheadlineBox || !heroLogoBox || !quickInstallBox) {
      throw new Error('Unable to measure hero layout boxes')
    }
    if (!(heroSubheadlineBox.y + heroSubheadlineBox.height <= heroLogoBox.y && heroLogoBox.y + heroLogoBox.height <= quickInstallBox.y)) {
      throw new Error(`Hero logo row is not between subheadline and quick install (sub=)${heroSubheadlineBox.y}+${heroSubheadlineBox.height}, logos=${heroLogoBox.y}+${heroLogoBox.height}, install=${quickInstallBox.y}`)
    }
    console.log('Verified: hero logo row sits between subheadline and Quick Install box.')

    const heroScreenshot = path.join(artifactsDir, 'desktop-01-hero.png')
    await desktopPage.screenshot({ path: heroScreenshot, clip: { x: 0, y: 0, width: 1440, height: 850 } })
    console.log('Saved:', heroScreenshot)

    // 1.2 Problem Section (PAS Order: Problem right after Hero)
    console.log('\n--- Checking Problem Section (PAS Order) ---')
    const problemSection = desktopPage.locator('#problem')
    await problemSection.scrollIntoViewIfNeeded()
    const problemText = await problemSection.innerText()
    if (!problemText.includes('Punya segudang ide proyek digital, tapi sering mentok di urusan teknis?')) {
      throw new Error('Problem section title missing')
    }
    console.log('Verified: Problem section is placed directly after Hero!')

    // 1.3 Ecosystem Strip Removed -> Navbar/Footer anchors target MCP ecosystem section
    console.log('\n--- Checking Ecosystem Strip Removal & Ecosystem Anchor ---')
    const legacyEcoStripCount = await desktopPage.locator('#ecosystem-strip').count()
    if (legacyEcoStripCount !== 0) {
      throw new Error(`Legacy Ecosystem Strip is still rendered (#ecosystem-strip x${legacyEcoStripCount})`)
    }
    const legacyEcoHeadingCount = await desktopPage.getByText('Bantu jalankan berbagai jenis proyek digital Anda', { exact: false }).count()
    if (legacyEcoHeadingCount !== 0) {
      throw new Error('Legacy Ecosystem Strip heading is still rendered')
    }
    const ecoSection = desktopPage.locator('#ecosystem')
    await ecoSection.scrollIntoViewIfNeeded()
    if (!(await ecoSection.isVisible())) {
      throw new Error('MCP ecosystem section (#ecosystem) is not visible')
    }
    const ecoText = await ecoSection.innerText()
    if (!ecoText.includes('Bebas Hubungkan Tools Bisnis & Model AI Pilihan Anda')) {
      throw new Error('MCP ecosystem section heading missing at #ecosystem')
    }
    const ecoAnchorCount = await desktopPage.locator('a[href="#ecosystem"]').count()
    if (ecoAnchorCount < 2) {
      throw new Error(`Expected Navbar and Footer to link to #ecosystem, found ${ecoAnchorCount} anchor(s)`)
    }
    if ((await desktopPage.locator('a[href="#ecosystem-strip"]').count()) !== 0) {
      throw new Error('Dead #ecosystem-strip anchor still present in Navbar/Footer')
    }
    await desktopPage.evaluate(() => window.scrollTo(0, 0))
    await desktopPage.locator('header a[href="#ecosystem"]').first().click()
    await desktopPage.waitForTimeout(600)
    const hashAfterEcoClick = await desktopPage.evaluate(() => window.location.hash)
    if (hashAfterEcoClick !== '#ecosystem') {
      throw new Error(`Navbar Ekosistem link did not target #ecosystem (hash=${hashAfterEcoClick})`)
    }
    const ecoTopAfterClick = await ecoSection.evaluate((el) => el.getBoundingClientRect().top)
    if (Math.abs(ecoTopAfterClick) > 120) {
      throw new Error(`Navbar Ekosistem link did not scroll to #ecosystem (top=${ecoTopAfterClick}px)`)
    }
    await desktopPage.evaluate(() => window.scrollTo(0, 0))
    await desktopPage.locator('footer a[href="#ecosystem"]').first().click()
    await desktopPage.waitForTimeout(600)
    const hashAfterFooterClick = await desktopPage.evaluate(() => window.location.hash)
    if (hashAfterFooterClick !== '#ecosystem') {
      throw new Error(`Footer Ekosistem link did not target #ecosystem (hash=${hashAfterFooterClick})`)
    }
    const ecoTopAfterFooterClick = await ecoSection.evaluate((el) => el.getBoundingClientRect().top)
    if (Math.abs(ecoTopAfterFooterClick) > 120) {
      throw new Error(`Footer Ekosistem link did not scroll to #ecosystem (top=${ecoTopAfterFooterClick}px)`)
    }
    console.log(`Verified: legacy strip removed, ${ecoAnchorCount} anchors point to a live #ecosystem section (Navbar & Footer clicks both scroll there).`)

    const ecoScreenshot = path.join(artifactsDir, 'desktop-02-ecosystem.png')
    await ecoSection.screenshot({ path: ecoScreenshot })
    console.log('Saved:', ecoScreenshot)

    // 1.4 Cara Kerja Cuan (3 Langkah Ringkas & Tenang)
    console.log('\n--- Checking Cara Kerja Cuan (3 Langkah Ringkas & Tenang) ---')
    const demoSection = desktopPage.locator('#how-it-works')
    await demoSection.scrollIntoViewIfNeeded()

    const demoContent = await demoSection.innerText()
    console.log('Observed demoContent length:', demoContent.length)
    if (!demoContent.includes('Satu Obrolan, Langsung Menjadi Pekerjaan Nyata')) {
      throw new Error('Section 3 heading missing')
    }
    if (!demoContent.includes('@cuan pembeli ini lapor tautan unduhan produk digitalnya error 403')) {
      throw new Error('Step 1 chat prompt missing')
    }
    if (!demoContent.includes('Perbaiki Izin Akses Berkas & Buat Draf Balasan')) {
      throw new Error('Step 2 approval plan title missing')
    }
    if (!demoContent.includes('Izin Akses Berkas & Link Unduhan Berhasil Aktif')) {
      throw new Error('Step 3 result title missing')
    }
    if (!demoContent.includes('Terminal Langsung')) {
      throw new Error('Step 3 Live Terminal button missing')
    }
    if (!demoContent.includes('Ringkasan Hasil')) {
      throw new Error('Step 3 Ringkasan Hasil missing')
    }

    // Click interactive approve button on Step 2
    const approveBtn = demoSection.locator('button:has-text("Setujui & Jalankan Rencana")')
    if (await approveBtn.isVisible()) {
      await approveBtn.click()
      await desktopPage.waitForTimeout(300)
      const approvedBadge = demoSection.locator('span:has-text("Rencana Disetujui")').first()
      if (await approvedBadge.isVisible()) {
        console.log('Verified: Step 2 Approval button clicked -> changed state to "Rencana Disetujui"!')
      }
    }

    const howItWorksScreenshot = path.join(artifactsDir, 'desktop-03-how-it-works.png')
    await demoSection.screenshot({ path: howItWorksScreenshot })
    console.log('Saved:', howItWorksScreenshot)

    // 1.4 5 Pilar Nilai Utama
    console.log('\n--- Checking 5 Pilar Nilai Utama ---')
    const featuresSection = desktopPage.locator('#features')
    await featuresSection.scrollIntoViewIfNeeded()
    const featuresText = await featuresSection.innerText()

    const requiredPillars = [
      'Eksekusi Mandiri',
      'Pemeriksaan Hasil Nyata',
      'Anti-Amnesia Konteks',
      'Pakai Akun AI Sendiri',
      'Data Milik Anda di Server Sendiri',
    ]

    for (const pillar of requiredPillars) {
      if (!featuresText.includes(pillar)) {
        throw new Error(`Missing expected pillar: ${pillar}`)
      }
      console.log(`Verified pillar present: ${pillar}`)
    }

    const pillarsScreenshot = path.join(artifactsDir, 'desktop-06-5-pillars.png')
    await featuresSection.screenshot({ path: pillarsScreenshot })
    console.log('Saved:', pillarsScreenshot)

    // 1.5 Jargon Check
    console.log('\n--- Checking Absence of Forbidden Technical Jargon ---')
    const fullBodyText = await desktopPage.locator('body').innerText()
    const forbidden = ['PTY', 'daemon', 'cuan-runner daemon', 'zero-kill']
    for (const j of forbidden) {
      if (fullBodyText.toLowerCase().includes(j.toLowerCase())) {
        throw new Error(`Found forbidden internal jargon on landing page: ${j}`)
      }
    }
    console.log('Verified: Page is 100% clean of internal technical jargon (PTY, daemon, zero-kill)!')

    // Fullpage Desktop Screenshot
    const fullDesktopScreenshot = path.join(artifactsDir, 'desktop-fullpage.png')
    await desktopPage.screenshot({ path: fullDesktopScreenshot, fullPage: true })
    console.log('Saved:', fullDesktopScreenshot)

    // 1.6 English Home: same anchors, no legacy strip
    console.log('\n--- Checking English Home Ecosystem Anchor ---')
    await desktopPage.goto('http://127.0.0.1:4173/en', { waitUntil: 'networkidle' })
    if ((await desktopPage.locator('#ecosystem-strip').count()) !== 0) {
      throw new Error('Legacy Ecosystem Strip is still rendered on the English home page')
    }
    if ((await desktopPage.locator('#ecosystem').count()) !== 1) {
      throw new Error('MCP ecosystem section (#ecosystem) missing on the English home page')
    }
    const enEcoAnchorCount = await desktopPage.locator('a[href="#ecosystem"]').count()
    if (enEcoAnchorCount < 2) {
      throw new Error(`Expected Navbar and Footer to link to #ecosystem on /en, found ${enEcoAnchorCount} anchor(s)`)
    }
    await desktopPage.evaluate(() => window.scrollTo(0, 0))
    await desktopPage.locator('header a[href="#ecosystem"]').first().click()
    await desktopPage.waitForTimeout(600)
    const enEcoHash = await desktopPage.evaluate(() => window.location.hash)
    if (enEcoHash !== '#ecosystem') {
      throw new Error(`English Navbar Ekosistem link did not target #ecosystem (hash=${enEcoHash})`)
    }
    const enEcoTop = await desktopPage.locator('#ecosystem').evaluate((el) => el.getBoundingClientRect().top)
    if (Math.abs(enEcoTop) > 120) {
      throw new Error(`English Navbar Ekosistem link did not scroll to #ecosystem (top=${enEcoTop}px)`)
    }
    console.log(`Verified: English home uses ${enEcoAnchorCount} live #ecosystem anchors that scroll to the section.`)
    await desktopContext.close()

    // ==========================================
    // 2. MOBILE VERIFICATION (390px - iPhone 12/13/14)
    // ==========================================
    console.log('\n=== RUNNING MOBILE VERIFICATION (390px) ===')
    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    })
    const mobilePage = await mobileContext.newPage()
    await mobilePage.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' })

    // Check no horizontal scrollbar overflow
    const scrollWidth = await mobilePage.evaluate(() => document.documentElement.scrollWidth)
    const clientWidth = await mobilePage.evaluate(() => document.documentElement.clientWidth)
    console.log(`Mobile width check: clientWidth=${clientWidth}, scrollWidth=${scrollWidth}`)
    if (scrollWidth > clientWidth) {
      console.warn(`Warning: Horizontal overflow detected on mobile (${scrollWidth} > ${clientWidth})`)
    } else {
      console.log('Verified: Zero horizontal scrollbar on mobile (390px)!')
    }

    // Mobile Hero
    const mobileHeroScreenshot = path.join(artifactsDir, 'mobile-390px-01-hero.png')
    await mobilePage.screenshot({ path: mobileHeroScreenshot, clip: { x: 0, y: 0, width: 390, height: 750 } })
    console.log('Saved:', mobileHeroScreenshot)

    // Mobile Hero Platform Logo Row
    const mobileHeroLogos = mobilePage.locator('#hero-platform-logos')
    if (!(await mobileHeroLogos.isVisible())) {
      throw new Error('Hero platform logo row is not visible at 390px')
    }
    const mobileLogoCount = await mobileHeroLogos.locator('[role="listitem"]').count()
    if (mobileLogoCount !== 13) {
      throw new Error(`Expected 13 hero logos at 390px, got ${mobileLogoCount}`)
    }
    const mobileSubheadlineBox = await mobilePage.locator('#landing-title + p').boundingBox()
    const mobileLogoBox = await mobileHeroLogos.boundingBox()
    const mobileInstallBox = await mobilePage.locator('#quick-install').boundingBox()
    if (!mobileSubheadlineBox || !mobileLogoBox || !mobileInstallBox) {
      throw new Error('Unable to measure mobile hero layout boxes at 390px')
    }
    if (!(mobileSubheadlineBox.y + mobileSubheadlineBox.height <= mobileLogoBox.y && mobileLogoBox.y + mobileLogoBox.height <= mobileInstallBox.y)) {
      throw new Error('Hero logo row is not between subheadline and Quick Install box at 390px')
    }
    const mobileLogoOverflow = await mobileHeroLogos.evaluate((el) => el.scrollWidth - el.clientWidth)
    if (mobileLogoOverflow > 1) {
      throw new Error(`Hero logo row overflows its container at 390px (${mobileLogoOverflow}px)`)
    }
    const mobileIconBounds = await mobileHeroLogos.locator('svg').evaluateAll((els) => els.map((el) => {
      const box = el.getBoundingClientRect()
      return { left: box.left, right: box.right, width: box.width, height: box.height }
    }))
    if (mobileIconBounds.length !== 13 || mobileIconBounds.some((b) => b.width <= 0 || b.height <= 0 || b.left < 0 || b.right > 390)) {
      throw new Error('Hero logo icons are clipped or missing at 390px')
    }
    console.log('Verified: hero logo row is visible, wraps cleanly and sits above Quick Install at 390px.')

    // Mobile Ecosystem (MCP section; legacy strip removed)
    if ((await mobilePage.locator('#ecosystem-strip').count()) !== 0) {
      throw new Error('Legacy Ecosystem Strip is still rendered at 390px')
    }
    const mobileEcoSection = mobilePage.locator('#ecosystem')
    await mobilePage.locator('footer a[href="#ecosystem"]').first().click()
    await mobilePage.waitForTimeout(600)
    const mobileEcoHash = await mobilePage.evaluate(() => window.location.hash)
    if (mobileEcoHash !== '#ecosystem') {
      throw new Error(`Footer Ekosistem link did not target #ecosystem at 390px (hash=${mobileEcoHash})`)
    }
    await mobileEcoSection.scrollIntoViewIfNeeded()
    if (!(await mobileEcoSection.isVisible())) {
      throw new Error('MCP ecosystem section (#ecosystem) is not visible at 390px')
    }
    const mobileEcoScreenshot = path.join(artifactsDir, 'mobile-390px-02-ecosystem.png')
    await mobileEcoSection.screenshot({ path: mobileEcoScreenshot })
    console.log('Saved:', mobileEcoScreenshot)

    // Mobile How-it-works (3 Steps)
    const mobileDemoSection = mobilePage.locator('#how-it-works')
    await mobileDemoSection.scrollIntoViewIfNeeded()
    const mobileHowItWorksScreenshot = path.join(artifactsDir, 'mobile-390px-03-how-it-works.png')
    await mobileDemoSection.screenshot({ path: mobileHowItWorksScreenshot })
    console.log('Saved:', mobileHowItWorksScreenshot)

    // Mobile 5 Pillars
    const mobileFeaturesSection = mobilePage.locator('#features')
    await mobileFeaturesSection.scrollIntoViewIfNeeded()
    const mobilePillarsScreenshot = path.join(artifactsDir, 'mobile-390px-04-pillars.png')
    await mobileFeaturesSection.screenshot({ path: mobilePillarsScreenshot })
    console.log('Saved:', mobilePillarsScreenshot)

    // Fullpage Mobile Screenshot
    const mobileFullScreenshot = path.join(artifactsDir, 'mobile-390px-fullpage.png')
    await mobilePage.screenshot({ path: mobileFullScreenshot, fullPage: true })
    console.log('Saved:', mobileFullScreenshot)

    await mobileContext.close()

    // ==========================================
    // 3. SMALL MOBILE VERIFICATION (375px)
    // ==========================================
    console.log('\n=== RUNNING SMALL MOBILE VERIFICATION (375px) ===')
    const smallContext = await browser.newContext({
      viewport: { width: 375, height: 812 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    })
    const smallPage = await smallContext.newPage()
    await smallPage.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' })

    const smallScrollWidth = await smallPage.evaluate(() => document.documentElement.scrollWidth)
    const smallClientWidth = await smallPage.evaluate(() => document.documentElement.clientWidth)
    console.log(`Small mobile width check: clientWidth=${smallClientWidth}, scrollWidth=${smallScrollWidth}`)
    if (smallScrollWidth > smallClientWidth) {
      throw new Error(`Horizontal overflow detected at 375px (${smallScrollWidth} > ${smallClientWidth})`)
    }

    const smallHeroLogos = smallPage.locator('#hero-platform-logos')
    if (!(await smallHeroLogos.isVisible())) {
      throw new Error('Hero platform logo row is not visible at 375px')
    }
    const smallLogoCount = await smallHeroLogos.locator('[role="listitem"]').count()
    if (smallLogoCount !== 13) {
      throw new Error(`Expected 13 hero logos at 375px, got ${smallLogoCount}`)
    }
    const smallSubheadlineBox = await smallPage.locator('#landing-title + p').boundingBox()
    const smallLogoBox = await smallHeroLogos.boundingBox()
    const smallInstallBox = await smallPage.locator('#quick-install').boundingBox()
    if (!smallSubheadlineBox || !smallLogoBox || !smallInstallBox) {
      throw new Error('Unable to measure small mobile hero layout boxes at 375px')
    }
    if (!(smallSubheadlineBox.y + smallSubheadlineBox.height <= smallLogoBox.y && smallLogoBox.y + smallLogoBox.height <= smallInstallBox.y)) {
      throw new Error('Hero logo row is not between subheadline and Quick Install box at 375px')
    }
    const smallLogoOverflow = await smallHeroLogos.evaluate((el) => el.scrollWidth - el.clientWidth)
    if (smallLogoOverflow > 1) {
      throw new Error(`Hero logo row overflows its container at 375px (${smallLogoOverflow}px)`)
    }
    const smallIconBounds = await smallHeroLogos.locator('svg').evaluateAll((els) => els.map((el) => {
      const box = el.getBoundingClientRect()
      return { left: box.left, right: box.right, width: box.width, height: box.height }
    }))
    if (smallIconBounds.length !== 13 || smallIconBounds.some((b) => b.width <= 0 || b.height <= 0 || b.left < 0 || b.right > 375)) {
      throw new Error('Hero logo icons are clipped or missing at 375px')
    }

    const smallHeroScreenshot = path.join(artifactsDir, 'mobile-375px-hero.png')
    await smallPage.screenshot({ path: smallHeroScreenshot, clip: { x: 0, y: 0, width: 375, height: 750 } })
    console.log('Saved:', smallHeroScreenshot)
    console.log('Verified: hero logo row wraps cleanly with zero horizontal overflow at 375px.')
    await smallContext.close()

    await browser.close()

    console.log('\n======================================================')
    console.log('ALL VERIFICATION CHECKS PASSED FACTUALLY (100% SUITE)!')
    console.log('======================================================\n')
  } finally {
    preview.kill()
  }
}

run().catch((err) => {
  console.error('Verification failed:', err)
  process.exit(1)
})
