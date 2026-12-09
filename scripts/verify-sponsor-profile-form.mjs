import http from 'http'
import { spawn } from 'child_process'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { createRequire } from 'module'

const require = createRequire(import.meta.url)
const playwright = require(process.env.CUAN_BROWSER_MODULE || 'playwright')

const artifactsDir =
  process.env.SPONSOR_VERIFY_ARTIFACTS_DIR ||
  process.env.CUAN_TASK_ARTIFACTS_DIR ||
  path.join(os.tmpdir(), 'cuan-sponsor-verify-artifacts')
if (!fs.existsSync(artifactsDir)) {
  fs.mkdirSync(artifactsDir, { recursive: true })
}

function waitPort(port, timeoutMs = 30000) {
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
          setTimeout(tryConnect, 350)
        }
      })
    }
    tryConnect()
  })
}

function assert(cond, message) {
  if (!cond) {
    throw new Error(`Assertion failed: ${message}`)
  }
}

// Valid 1x1 PNG binary
const VALID_PNG_BYTES = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49484452' +
    '000000010000000108060000001f15c489'.slice(16),
  'hex'
)
// Proper minimal 1x1 transparent PNG
const REAL_1X1_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
)

async function verifyServerValidationAndHelpers() {
  console.log('\n--- 1. Testing Validation & Crypto Helpers ---')
  const {
    isValidEmail,
    formatUrl,
    validateWebsiteUrl,
    validateGithubUsername,
    validateLogoUrl,
    validateLogoFile,
  } = await import('../lib/sponsors/validation.ts')
  const { md5Hex } = await import('../lib/sponsors/crypto.ts')
  const { mergeSponsorsWithProfiles } = await import('../lib/sponsors/db.ts')

  assert(isValidEmail('sponsor@example.com'), 'Valid email accepted')
  assert(!isValidEmail('invalid-email'), 'Invalid email rejected')
  assert(!isValidEmail(''), 'Empty email rejected')
  assert(!isValidEmail('@domain.com'), 'Malformed email rejected')

  assert(formatUrl('example.com') === 'https://example.com', 'URL prefix works')
  assert(formatUrl('http://example.com') === 'http://example.com', 'http preserved')

  assert(validateWebsiteUrl('sinergidigital.id').ok, 'Domain without scheme accepted & normalized')
  assert(validateWebsiteUrl('https://cuan.work/promo').ok, 'Valid https URL accepted')
  assert(!validateWebsiteUrl('javascript:alert(1)').ok, 'javascript: scheme rejected')
  assert(!validateWebsiteUrl('ftp://example.com').ok, 'ftp: scheme rejected')
  assert(!validateWebsiteUrl('http://localhost:3000').ok, 'localhost rejected')
  assert(!validateWebsiteUrl('not a valid url').ok, 'URL with spaces rejected')

  const ghValid = validateGithubUsername('@octo-cat')
  assert(ghValid.ok && ghValid.value === 'octo-cat', 'GitHub @ stripped and valid accepted')
  assert(!validateGithubUsername('-bad').ok, 'Leading hyphen GitHub rejected')
  assert(!validateGithubUsername('bad--name').ok, 'Consecutive hyphens GitHub rejected')
  assert(!validateGithubUsername('user name').ok, 'Space in GitHub rejected')

  assert(!validateLogoUrl('blob:https://cuan.work/123').ok, 'blob: logo URL rejected')
  assert(validateLogoUrl('/api/sponsors/logo/logo_abc123.png').ok, 'Internal logo API path accepted')

  const pngRes = await validateLogoFile(new File([REAL_1X1_PNG], 'logo.png', { type: 'image/png' }))
  assert(pngRes.ok && pngRes.value.contentType === 'image/png', 'Valid PNG accepted')

  const fakePngRes = await validateLogoFile(
    new File([Buffer.from('not-actually-a-png')], 'fake.png', { type: 'image/png' })
  )
  assert(!fakePngRes.ok, 'Fake PNG rejected by magic byte check')

  const xssSvgRes = await validateLogoFile(
    new File(
      [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')],
      'evil.svg',
      { type: 'image/svg+xml' }
    )
  )
  assert(!xssSvgRes.ok, 'SVG with <script> rejected')

  assert(
    md5Hex('test@example.com') === '55502f40dc8b7c769880b10874abc9d0',
    'MD5 gravatar hash matches RFC test vector'
  )

  const merged = mergeSponsorsWithProfiles(
    {
      batch: 'v1.0',
      total: 106,
      target: 100,
      sponsors: [
        {
          id: '156',
          brand_name: 'OldBrand',
          website_url: 'https://old.example.com',
          slogan: 'Old slogan',
          github_username: null,
          logo_url: null,
          logo_path: '',
          avatar_url: 'https://www.gravatar.com/avatar/55502f40dc8b7c769880b10874abc9d0?s=120&d=404',
          amount_idr: 2500000,
          paid_at: '2026-11-16T12:43:58+00:00',
        },
      ],
    },
    [
      {
        id: 'sp_1',
        email: 'test@example.com',
        email_md5: '55502f40dc8b7c769880b10874abc9d0',
        token_hash: 'secret_hash',
        dojo_sponsor_id: '156',
        order_id: null,
        brand_name: 'UpdatedBrand',
        website_url: 'https://updated.example.com/',
        slogan: 'New slogan',
        github_username: 'updatedgh',
        logo_url: '/api/sponsors/logo/logo_1.png',
        logo_path: '/api/sponsors/logo/logo_1.png',
        amount_idr: 2500000,
        paid_at: '2026-11-16T12:43:58+00:00',
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
    ]
  )
  assert(merged.sponsors.length === 1, 'Matched Dojo sponsor merged in-place without duplication')
  assert(merged.sponsors[0].brand_name === 'UpdatedBrand', 'Brand updated in merged output')
  assert(merged.sponsors[0].github_username === 'updatedgh', 'github_username returned in merged output')
  assert(merged.total === 106, 'Existing total preserved for matched sponsor')

  console.log('✓ Validation, magic bytes, MD5, and merge assertions passed')
}

async function run() {
  await verifyServerValidationAndHelpers()

  const persistDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cuan-wrangler-state-'))
  const port = 8788
  const baseUrl = `http://127.0.0.1:${port}`

  console.log(`\n--- 2. Starting Wrangler Pages Dev (D1 + KV) on ${baseUrl} ---`)
  const wranglerEnv = { ...process.env }
  delete wranglerEnv.CUAN_TASK_CAPABILITY_JSON
  delete wranglerEnv.CUAN_TASK_CAPABILITY_FILE
  delete wranglerEnv.CUAN_TASK_EXECUTABLE
  delete wranglerEnv.CUAN_TASK_ARTIFACTS_DIR

  const devServer = spawn(
    './node_modules/.bin/wrangler',
    [
      'pages',
      'dev',
      'dist',
      '--port',
      String(port),
      '--persist-to',
      persistDir,
      '--d1',
      'SPONSORS_DB=cuan-sponsors',
      '--kv',
      'SPONSOR_LOGOS_KV',
    ],
    {
      stdio: 'inherit',
      cwd: process.cwd(),
      env: wranglerEnv,
    }
  )

  try {
    await waitPort(port)
    console.log('Wrangler Pages Dev ready at', baseUrl)

    // ==========================================
    // API SECURITY, VALIDATION & CROSS-PROFILE TESTS
    // ==========================================
    console.log('\n--- 3. Testing Real Backend APIs (D1 + KV + Auth + Validation) ---')

    // 3.1 Unauthenticated GET/PUT/upload-logo rejected with 401
    const unauthGet = await fetch(`${baseUrl}/api/sponsors/profile`)
    assert(unauthGet.status === 401, `GET without token expected 401, got ${unauthGet.status}`)

    const unauthPut = await fetch(`${baseUrl}/api/sponsors/profile`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ brand_name: 'Hack' }),
    })
    assert(unauthPut.status === 401, `PUT without token expected 401, got ${unauthPut.status}`)

    const unauthUploadForm = new FormData()
    unauthUploadForm.append('logo', new Blob([REAL_1X1_PNG], { type: 'image/png' }), 'test.png')
    const unauthUpload = await fetch(`${baseUrl}/api/sponsors/upload-logo`, {
      method: 'POST',
      body: unauthUploadForm,
    })
    assert(unauthUpload.status === 401, `Upload without token expected 401, got ${unauthUpload.status}`)
    console.log('✓ Unauthenticated GET/PUT/upload-logo rejected with 401')

    // 3.2 Server-side validation tests on POST
    const badUrlRes = await fetch(`${baseUrl}/api/sponsors/profile`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: 'badurl@example.com',
        brand_name: 'Bad URL Co',
        website_url: 'javascript:alert(1)',
      }),
    })
    assert(badUrlRes.status === 400, `Invalid website URL expected 400, got ${badUrlRes.status}`)

    const badGhRes = await fetch(`${baseUrl}/api/sponsors/profile`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: 'badgh@example.com',
        brand_name: 'Bad GH Co',
        github_username: '--invalid-gh--',
      }),
    })
    assert(badGhRes.status === 400, `Invalid GitHub username expected 400, got ${badGhRes.status}`)
    console.log('✓ Server-side validation rejects invalid website_url and github_username with 400')

    // 3.3 Legacy JSON POST submission creates Sponsor B and returns edit_token
    const legacyPostRes = await fetch(`${baseUrl}/api/sponsors/profile`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: 'sponsor.b@example.com',
        brand_name: 'Beta Nusantara',
        website_url: 'betanusantara.id',
        slogan: 'Partner teknologi UMKM',
        github_username: 'betanusantara',
      }),
    })
    assert(legacyPostRes.status === 201, `Legacy POST expected 201, got ${legacyPostRes.status}`)
    const sponsorB = await legacyPostRes.json()
    assert(Boolean(sponsorB.edit_token), 'Sponsor B received edit_token')
    assert(String(sponsorB.edit_url || '').includes('/sponsor/profile?token='), 'Edit URL points to canonical sponsor profile page')
    console.log('✓ Edit URL uses canonical /sponsor/profile route')
    console.log('✓ Legacy JSON POST submission works & persists Sponsor B')

    // 3.4 Launch Playwright Browser for real UI E2E flow
    const browser = await playwright.chromium.launch({
      headless: true,
      args: ['--no-sandbox'],
    })

    const context = await browser.newContext({
      viewport: { width: 1280, height: 860 },
      deviceScaleFactor: 2,
    })
    const page = await context.newPage()

    console.log('\n--- 4. E2E UI Flow: Create + Logo Upload + Reload + Edit + Directory Sync ---')
    await page.goto(`${baseUrl}/sponsor/profile?status=pending&order_id=dojo_sp_e2e_1`, {
      waitUntil: 'networkidle',
    })

    const tmpLogoPath = path.join(persistDir, 'test-logo.png')
    fs.writeFileSync(tmpLogoPath, REAL_1X1_PNG)

    await page.locator('#sponsor-email').fill('sponsor.a@example.com')
    await page.locator('#sponsor-brand').fill('Alpha Cuan Studio')
    await page.locator('#sponsor-url').fill('alphacuan.id')
    await page.locator('#sponsor-github').fill('@alphacuan')
    await page.locator('#sponsor-slogan').fill('Otomasi bisnis untuk kreator digital')
    await page.locator('input[type="file"]').setInputFiles(tmpLogoPath)

    await page.locator('button[type="submit"]:has-text("Kirim Profil Sponsor")').click()
    await page.waitForSelector('text=Profil Sponsor Berhasil Disimpan', { timeout: 10000 })
    console.log('✓ Sponsor A profile + PNG logo created via UI')

    // Test copy button feedback ("Tersalin!")
    const copyBtn = page.locator('button:has-text("Salin Tautan")')
    assert(await copyBtn.isVisible(), 'Unique edit link copy button visible')
    await copyBtn.click()
    await page.waitForSelector('button:has-text("Tersalin!")', { timeout: 3000 })
    console.log('✓ Copy edit link button provides immediate "Tersalin!" feedback')

    const urlAfterSave = page.url()
    const tokenA = new URL(urlAfterSave).searchParams.get('token')
    assert(Boolean(tokenA), 'Browser URL updated with unique ?token= for reload persistence')

    // Reload page and confirm saved data loads back into editable form
    await page.reload({ waitUntil: 'networkidle' })
    await page.waitForSelector('text=Perbarui Profil Brand & Akses Sponsor', { timeout: 10000 })
    assert((await page.locator('#sponsor-email').inputValue()) === 'sponsor.a@example.com', 'Email persisted after reload')
    assert((await page.locator('#sponsor-brand').inputValue()) === 'Alpha Cuan Studio', 'Brand persisted after reload')
    assert((await page.locator('#sponsor-url').inputValue()) === 'https://alphacuan.id/', 'Website persisted after reload')
    assert((await page.locator('#sponsor-github').inputValue()) === 'alphacuan', 'GitHub persisted after reload')
    assert((await page.locator('#sponsor-slogan').inputValue()) === 'Otomasi bisnis untuk kreator digital', 'Slogan persisted after reload')
    assert(await page.locator('img[alt="Logo Preview"]').isVisible(), 'Uploaded logo preview persisted after reload')
    console.log('✓ After full page reload, all saved fields & uploaded logo loaded back into editable form')

    // Edit Sponsor A's profile and save
    await page.locator('#sponsor-brand').fill('Alpha Cuan Pro')
    await page.locator('#sponsor-github').fill('alphacuanpro')
    await page.locator('#sponsor-slogan').fill('Versi terbaru Alpha Cuan Pro')
    await page.locator('button[type="submit"]:has-text("Simpan Perubahan Profil")').click()
    await page.waitForSelector('text=Profil Sponsor Berhasil Disimpan', { timeout: 10000 })

    // Reload again to verify edit persistence
    await page.reload({ waitUntil: 'networkidle' })
    await page.waitForSelector('text=Perbarui Profil Brand & Akses Sponsor', { timeout: 10000 })
    assert((await page.locator('#sponsor-brand').inputValue()) === 'Alpha Cuan Pro', 'Updated brand persisted after reload')
    assert((await page.locator('#sponsor-github').inputValue()) === 'alphacuanpro', 'Updated GitHub persisted after reload')

    // Verify public directory renders updated Sponsor A profile & /api/sponsors/current returns github_username
    // (directory lives on /sponsor; the profile form itself now lives only on /sponsor/profile)
    await page.goto(`${baseUrl}/sponsor`, { waitUntil: 'networkidle' })
    assert((await page.locator('#sponsor-email').count()) === 0, 'Sponsor page must not embed the profile form')
    console.log('✓ Sponsor page no longer embeds the profile form (form lives only on /sponsor/profile)')
    await page.waitForSelector('#directory', { timeout: 10000 })
    const directoryText = await page.locator('#directory').innerText()
    assert(directoryText.includes('Alpha Cuan Pro'), 'Updated sponsor visible in public directory')
    assert(directoryText.includes('Beta Nusantara'), 'Legacy submitted sponsor visible in public directory')

    const currentApiRes = await fetch(`${baseUrl}/api/sponsors/current`)
    assert(currentApiRes.ok, '/api/sponsors/current returned 200')
    const currentApiData = await currentApiRes.json()
    const foundA = currentApiData.sponsors.find((s) => s.brand_name === 'Alpha Cuan Pro')
    const foundB = currentApiData.sponsors.find((s) => s.brand_name === 'Beta Nusantara')
    assert(foundA && foundA.github_username === 'alphacuanpro', 'API /api/sponsors/current returns Sponsor A github_username')
    assert(foundA && String(foundA.logo_url || '').startsWith('/api/sponsors/logo/'), 'API /api/sponsors/current returns persistent KV logo URL')
    assert(foundB && foundB.github_username === 'betanusantara', 'API /api/sponsors/current returns Sponsor B github_username')
    assert(currentApiData.sponsors.length >= 2, 'Existing and new sponsors intact in API')
    console.log('✓ Public directory & /api/sponsors/current synchronized with github_username & logo')

    const desktopScreenshot = path.join(artifactsDir, 'sponsor-edit-persisted-desktop.png')
    await page.screenshot({ path: desktopScreenshot, fullPage: false })

    // ==========================================
    // CROSS-PROFILE SECURITY CHECKS (Sponsor B vs Sponsor A)
    // ==========================================
    console.log('\n--- 5. Testing Cross-Profile Isolation (403 Forbidden) ---')
    const tokenB = sponsorB.edit_token
    const sponsorAId = foundA.id

    const crossGetByEmail = await fetch(
      `${baseUrl}/api/sponsors/profile?email=sponsor.a@example.com`,
      { headers: { Authorization: `Bearer ${tokenB}` } }
    )
    assert(crossGetByEmail.status === 403, `Cross-profile GET by email expected 403, got ${crossGetByEmail.status}`)

    const crossGetById = await fetch(
      `${baseUrl}/api/sponsors/profile?id=${encodeURIComponent(sponsorAId)}`,
      { headers: { Authorization: `Bearer ${tokenB}` } }
    )
    assert(crossGetById.status === 403, `Cross-profile GET by id expected 403, got ${crossGetById.status}`)

    const crossPut = await fetch(`${baseUrl}/api/sponsors/profile`, {
      method: 'PUT',
      headers: {
        'content-type': 'application/json',
        Authorization: `Bearer ${tokenB}`,
      },
      body: JSON.stringify({
        id: sponsorAId,
        email: 'sponsor.a@example.com',
        brand_name: 'Hijacked Brand',
      }),
    })
    assert(crossPut.status === 403, `Cross-profile PUT expected 403, got ${crossPut.status}`)

    const hijackPostNoToken = await fetch(`${baseUrl}/api/sponsors/profile`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: 'sponsor.a@example.com',
        brand_name: 'Hijacked Without Token',
      }),
    })
    assert(hijackPostNoToken.status === 403, `POST overwrite without token expected 403, got ${hijackPostNoToken.status}`)

    const crossUploadForm = new FormData()
    crossUploadForm.append('email', 'sponsor.a@example.com')
    crossUploadForm.append('logo', new Blob([REAL_1X1_PNG], { type: 'image/png' }), 'hack.png')
    const crossUpload = await fetch(`${baseUrl}/api/sponsors/upload-logo`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenB}` },
      body: crossUploadForm,
    })
    assert(crossUpload.status === 403, `Cross-profile upload expected 403, got ${crossUpload.status}`)
    console.log('✓ All cross-profile GET/PUT/POST/upload attacks rejected with 403 Forbidden')

    // ==========================================
    // NO SILENT-SUCCESS CHECK ON SERVER ERROR
    // ==========================================
    console.log('\n--- 6. Verifying Zero Silent-Success on Server Failure ---')
    await page.goto(`${baseUrl}/sponsor/profile?token=${encodeURIComponent(tokenA)}`, {
      waitUntil: 'networkidle',
    })
    await page.waitForSelector('text=Perbarui Profil Brand & Akses Sponsor', { timeout: 10000 })
    await page.route('**/api/sponsors/profile', async (route) => {
      if (route.request().method() === 'PUT') {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Simulasi gangguan database server.' }),
        })
      } else {
        await route.continue()
      }
    })
    await page.locator('button[type="submit"]:has-text("Simpan Perubahan Profil")').click()
    await page.waitForSelector('[role="alert"]:has-text("Simulasi gangguan database server.")', {
      timeout: 5000,
    })
    const silentSuccessShown = await page
      .locator('text=Profil Sponsor Berhasil Disimpan')
      .isVisible()
    assert(!silentSuccessShown, 'Success view must NEVER appear when save fails with 500')
    console.log('✓ Server 500 failure displays explicit error alert (zero silent-success)')

    // ==========================================
    // MOBILE VIEWPORTS (375px & 390px)
    // ==========================================
    console.log('\n--- 7. Testing Mobile Viewports (375px & 390px) ---')
    for (const width of [375, 390]) {
      const mobileContext = await browser.newContext({
        viewport: { width, height: 800 },
        deviceScaleFactor: 2,
        isMobile: true,
      })
      const mobilePage = await mobileContext.newPage()
      await mobilePage.goto(`${baseUrl}/sponsor/profile?token=${encodeURIComponent(tokenA)}`, {
        waitUntil: 'networkidle',
      })
      await mobilePage.waitForSelector('text=Perbarui Profil Brand & Akses Sponsor', { timeout: 10000 })

      const overflow = await mobilePage.evaluate(() => {
        const docEl = document.documentElement
        return {
          scrollWidth: docEl.scrollWidth,
          clientWidth: docEl.clientWidth,
          hasHorizontalScroll: docEl.scrollWidth > docEl.clientWidth,
        }
      })
      assert(
        !overflow.hasHorizontalScroll,
        `Horizontal overflow on ${width}px: scrollWidth=${overflow.scrollWidth} > clientWidth=${overflow.clientWidth}`
      )
      const mobileScreenshot = path.join(artifactsDir, `sponsor-profile-mobile-${width}px.png`)
      await mobilePage.screenshot({ path: mobileScreenshot, fullPage: false })
      console.log(`✓ Viewport ${width}px clean (zero horizontal overflow)`)
      await mobileContext.close()
    }

    await browser.close()
    console.log('\n==========================================')
    console.log('ALL E2E SPONSOR PROFILE CHECKS PASSED!')
    console.log('==========================================\n')
  } finally {
    devServer.kill('SIGTERM')
    fs.rmSync(persistDir, { recursive: true, force: true })
  }
}

run().catch((err) => {
  console.error('Verification failed:', err)
  process.exit(1)
})
