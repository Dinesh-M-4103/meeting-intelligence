// Takes the README screenshots of the running app (real backend, real answers).
//
//   cd frontend && npm install            (installs playwright; uses your installed Chrome)
//   docker compose up --build -d          (from the repository root, then wait until healthy)
//   node scripts/screenshots.mjs          (from the repository root)
//
// Optional: BASE_URL=http://localhost:8080 (default). Output: docs/screenshots/*.png

import { mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const { chromium } = createRequire(path.join(root, 'frontend', 'package.json'))('playwright')

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:8080'
const SAMPLES = path.join(root, 'samples')
const OUT = path.join(root, 'docs', 'screenshots')
const ANSWER_TIMEOUT_MS = 90_000

const words = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

async function listMeetings() {
  const response = await fetch(`${BASE_URL}/api/meetings`)
  if (!response.ok) throw new Error(`GET /api/meetings -> ${response.status}`)
  return response.json()
}

/** Uploads every sample that is not in the app yet, then returns the meetings. */
async function ensureSamples() {
  let meetings = await listMeetings()
  for (const file of readdirSync(SAMPLES).filter((name) => name.endsWith('.txt'))) {
    const text = readFileSync(path.join(SAMPLES, file), 'utf8')
    const title = text.match(/^Title:\s*(.+)$/m)?.[1] ?? path.basename(file, '.txt')
    if (meetings.some((m) => words(m.title) === words(title))) continue
    const form = new FormData()
    form.append('file', new Blob([text], { type: 'text/plain' }), file)
    const response = await fetch(`${BASE_URL}/api/meetings`, { method: 'POST', body: form })
    if (!response.ok) throw new Error(`upload ${file} -> ${response.status}`)
    console.log(`uploaded ${file}`)
    meetings = await listMeetings()
  }
  return meetings
}

async function settle(page) {
  await page.waitForLoadState('networkidle')
  await page.locator('[role="status"][aria-label^="Loading"]').first().waitFor({ state: 'detached' }).catch(() => {})
  await page.waitForTimeout(300)
}

/** Types a question and waits until its answer (with the "How this answer was made" row) is shown. */
async function ask(page, question) {
  const traces = page.getByText('How this answer was made')
  const before = await traces.count()
  await page.getByLabel('Ask a question').fill(question)
  await page.getByRole('button', { name: 'Send message' }).click()
  await page.waitForFunction(
    ([label, count]) =>
      [...document.querySelectorAll('summary')].filter((s) => s.textContent.includes(label)).length > count,
    ['How this answer was made', before],
    { timeout: ANSWER_TIMEOUT_MS },
  )
  await page.waitForTimeout(400)
}

async function main() {
  mkdirSync(OUT, { recursive: true })
  const meetings = await ensureSamples()
  const mobile = meetings.find((m) => words(m.title) === words('Mobile App Roadmap Review'))
  if (!mobile) throw new Error('Mobile App Roadmap Review is missing')

  const browser = await chromium.launch({ channel: 'chrome' })
  const open = async (theme) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
      colorScheme: theme,
    })
    await context.addInitScript((value) => localStorage.setItem('theme', value), theme)
    return { context, page: await context.newPage() }
  }
  const shot = (page, name) => page.screenshot({ path: path.join(OUT, name) })

  const light = await open('light')
  const { page } = light

  await page.goto(BASE_URL)
  await settle(page)
  await shot(page, '01-home.png')

  await page.goto(`${BASE_URL}/meetings/${mobile.id}`)
  await settle(page)
  await shot(page, '02-meeting-insights.png')

  await ask(page, 'Who is fixing MOB-517?')
  await page.getByText('How this answer was made').last().click()
  await page.waitForTimeout(300)
  await shot(page, '03-chat-citation.png')

  await page.locator('button', { hasText: /^S\d+\s·/ }).first().click()
  await page.getByRole('tab', { name: 'Transcript' }).waitFor()
  await page.locator('.line-highlight').first().waitFor({ timeout: 5000 })
  await page.mouse.move(700, 1100) // hide the chip tooltip
  await shot(page, '04-transcript-jump.png')

  // A reload starts a fresh conversation, so each answer is the only one on screen.
  await page.goto(`${BASE_URL}/meetings/${mobile.id}`)
  await settle(page)
  await ask(page, 'What was decided?')
  await shot(page, '05-aggregate-answer.png')

  await page.goto(`${BASE_URL}/meetings/${mobile.id}`)
  await settle(page)
  await ask(page, 'What is the weather in Paris?')
  await shot(page, '06-not-found.png')
  await light.context.close()

  const dark = await open('dark')
  await dark.page.goto(`${BASE_URL}/meetings/${mobile.id}`)
  await settle(dark.page)
  await ask(dark.page, 'Who is fixing MOB-517?')
  await shot(dark.page, '07-dark-mode.png')
  await dark.context.close()

  const all = await open('light')
  await all.page.goto(`${BASE_URL}/ask`)
  await settle(all.page)
  await ask(all.page, 'What decisions were made across all meetings?')
  await shot(all.page, '08-ask-all-meetings.png')
  await all.context.close()

  await browser.close()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
