import { test, expect, type Page } from '@playwright/test'
import { languages as examples } from '../src/languages/metadata'

const languages = [
  'C++',
  'C',
  'C#',
  'Go',
  'Java',
  'JavaScript',
  'Kotlin',
  'Lua',
  'PHP',
  'Python',
  'Ruby',
  'Rust',
  'Swift',
  'TypeScript',
]

async function select(page: Page, language: string) {
  await page.locator('.choice').click()
  await page.locator('.menu').getByRole('option', { name: language, exact: true }).click()
  await expect(page.locator('.choice')).toHaveText(language)
  await expect(page.locator('.source .view-line').first()).toBeVisible()
}

async function replace(page: Page, code: string) {
  await page.locator('.source .view-line').first().click()
  await page.keyboard.press('ControlOrMeta+a')
  if (code.includes('\n')) {
    // Paste whole programs so Monaco doesn't auto-close braces while typing.
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.evaluate((code) => navigator.clipboard.writeText(code), code)
    await page.keyboard.press('ControlOrMeta+v')
    await expect(page.locator('.source .view-line')).toHaveText(code.split('\n'))
  } else if (code) await page.keyboard.insertText(code)
  else await page.keyboard.press('Backspace')
  await page.keyboard.press('Escape')
}

const warmToolchains = new Set(['C++', 'C', 'Go', 'Java', 'Kotlin', 'PHP', 'Ruby', 'Rust', 'Swift'])

for (const { name: language, example } of Object.values(examples)) {
  test(`runs ${language} in the browser`, async ({ page, context }) => {
    const errors: string[] = []
    const downloads: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    context.on('request', (request) => {
      const path = new URL(request.url()).pathname
      if (/\.(wasm|gz|bin|zip|dat)(\.\d+)?$|\/sandrun\/(wasi|sucrase)\.js$/.test(path)) downloads.push(path)
    })
    await page.goto('./')
    await select(page, language)
    async function run(greeting: string) {
      await page.getByRole('button', { name: 'Run', exact: true }).click()
      await expect(page.locator('.output [role=status]')).toHaveText(/Done|Error/, { timeout: 80_000 })
      await expect(page.locator('.output [role=status]')).toHaveText('Done')
      await expect(page.locator('.terminal-pane')).toContainText(`${greeting}, ${language}!`)
    }
    await run('Hello')
    if (language !== 'JavaScript') expect(downloads.length).toBeGreaterThan(0)
    downloads.length = 0
    await replace(page, example.replace('Hello,', 'Updated,'))
    await run('Updated')
    if (warmToolchains.has(language)) expect(downloads).toEqual([])
    downloads.length = 0
    await page.reload()
    await run('Updated')
    expect(downloads).toEqual([])
    expect(errors).toEqual([])
  })
}

test('FTLC distinguishes C++ diagnostics from program output and nonzero exits', async ({ page }) => {
  await page.goto('./cpp/')
  const status = page.locator('.output [role=status]')
  const terminal = page.locator('.terminal-pane')
  await replace(page, 'int main() { return missing; }')
  await page.locator('.run').click()
  await expect(status).toHaveText('Error', { timeout: 20_000 })
  await expect(terminal).toContainText('main.cpp:1:')
  await expect(terminal).toContainText('missing')

  await replace(
    page,
    `#include <iostream>
int main() {
    std::cerr << "from stderr";
    return 7;
}`,
  )
  await page.locator('.run').click()
  await expect(terminal).toContainText('from stderr')
  await expect(terminal).toContainText('Exited with code 7')
  await expect(terminal).not.toContainText('missing')
  await expect(status).toHaveText('Error')

  await replace(page, examples.cpp.example)
  await page.locator('.run').click()
  await expect(status).toHaveText('Done')
  await expect(terminal).toContainText('Hello, C++!')
})

test('C and C++ share the FTLC download across Stop and language changes', async ({ page, context }) => {
  let downloads = 0
  context.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith('/runtimes/ftlc/ftlc.wasm')) downloads++
  })
  await page.goto('./c/')
  await replace(
    page,
    `#include <stdio.h>
int main(void) {
    puts("started");
    fflush(stdout);
    for (;;) {}
}`,
  )
  expect(downloads).toBe(0)
  await page.locator('.run').click()
  await expect(page.locator('.terminal-pane')).toContainText('started', { timeout: 20_000 })
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(page.locator('.output [role=status]')).toHaveText('Stopped')
  expect(downloads).toBe(1)

  await select(page, 'C++')
  await page.locator('.run').click()
  await expect(page.locator('.output [role=status]')).toHaveText('Done', { timeout: 20_000 })
  await expect(page.locator('.terminal-pane')).toContainText('Hello, C++!')
  expect(downloads).toBe(1)
})

test('PHP starts with a clean filesystem on each run', async ({ page }) => {
  await page.goto('./php/')
  await replace(
    page,
    `<?php echo file_exists('/tmp/marker') ? 'stale' : 'clean'; file_put_contents('/tmp/marker', '1');`,
  )
  for (let i = 0; i < 2; i++) {
    await page.locator('.run').click()
    await expect(page.locator('.output [role=status]')).toHaveText('Done', { timeout: 20_000 })
    await expect(page.locator('.terminal-pane')).toContainText('clean')
  }
})

test('Go retries failed downloads, keeps the module after code errors and releases it on Stop', async ({
  page,
  context,
}) => {
  let downloads = 0
  await context.route('**/go/yaegi.wasm*', (route) => (++downloads === 1 ? route.abort() : route.continue()))
  await page.goto('./go/')
  const status = page.locator('.output [role=status]')
  await page.locator('.run').click()
  await expect(status).toHaveText('Error', { timeout: 15_000 })
  await replace(page, 'package main\nfunc main() { missing() }')
  await page.locator('.run').click()
  await expect(status).toHaveText('Error', { timeout: 20_000 })
  await expect(page.locator('.terminal-pane')).toContainText('missing')
  await replace(page, 'package main\nimport "fmt"\nfunc main() { fmt.Println("started"); for {} }')
  await page.locator('.run').click()
  await expect(page.locator('.terminal-pane')).toContainText('started')
  expect(downloads).toBe(2)
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(status).toHaveText('Stopped')
  await expect(page.locator('iframe')).toHaveCount(0)
  await replace(page, examples.go.example)
  await page.locator('.run').click()
  await expect(status).toHaveText('Done', { timeout: 20_000 })
  await expect(page.locator('.terminal-pane')).toContainText('Hello, Go!')
  expect(downloads).toBe(2)
  await select(page, 'Python')
  await expect(page.locator('iframe')).toHaveCount(0)
})

test('Go refreshes only outdated files and can run with their downloads blocked', async ({
  page,
  context,
  baseURL,
}) => {
  const wasm = new URL('runtimes/go/yaegi.wasm', baseURL).href
  const wasi = new URL('runtimes/sandrun/wasi.js', baseURL).href
  const downloads: string[] = []
  context.on('request', (request) => {
    const url = request.url().split('?')[0]
    if (url === wasm || url === wasi) downloads.push(url)
  })
  const run = async () => {
    await page.locator('.run').click()
    await expect(page.locator('.output [role=status]')).toHaveText('Done', { timeout: 20_000 })
    await expect(page.locator('.terminal-pane')).toContainText('Hello, Go!')
  }
  await page.goto('./go/')
  await run()
  expect(downloads.sort()).toEqual([wasm, wasi].sort())
  await page.evaluate(async (url) => {
    const cache = await caches.open('playcode-runtimes-v1')
    await cache.put(url, new Response('old version', { headers: { 'X-PlayCode-Hash': 'old' } }))
  }, wasi)
  downloads.length = 0
  await page.reload()
  await run()
  expect(downloads).toEqual([wasi])
  downloads.length = 0
  await context.route(/\/(yaegi\.wasm|wasi\.js)(\?|$)/, (route) => route.abort())
  await page.reload()
  await run()
  expect(downloads).toEqual([])
  await expect(page.locator('iframe')).toHaveAttribute('sandbox', 'allow-scripts')
})

test('Go still runs when browser storage is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'caches', {
      get() {
        throw new DOMException('Storage disabled', 'SecurityError')
      },
    })
  })
  await page.goto('./go/')
  await page.locator('.run').click()
  await expect(page.locator('.output [role=status]')).toHaveText('Done', { timeout: 20_000 })
  await expect(page.locator('.terminal-pane')).toContainText('Hello, Go!')
})

test('the menu loads icons without activating any runtimes', async ({ page, context }) => {
  const requests: string[] = []
  context.on('request', (request) => requests.push(new URL(request.url()).pathname))
  await page.goto('./')
  await expect(page.locator('.source .view-line').first()).toBeVisible()
  await page.locator('.choice').click()
  await expect(page.locator('.menu [role=option]')).toHaveText(languages)
  await expect(page.locator('.menu svg.language-icon')).toHaveCount(languages.length)
  await page.getByRole('combobox').fill('python')
  await page.keyboard.press('Enter')
  await expect(page.locator('.source')).toContainText('Python!')
  expect(requests.filter((path) => /\/runtimes?\/|\.wasm$|ts\.worker|compiler-worker/.test(path))).toEqual([])
  await page.keyboard.press('Escape')
  await page.locator('.source .view-line').first().click()
  await page.keyboard.press('ControlOrMeta+Enter')
  await expect(page.locator('.terminal-pane')).toContainText('Hello, Python!', { timeout: 25_000 })
  expect(requests.some((path) => path.endsWith('pyodide.asm.wasm'))).toBe(true)
  expect(requests.some((path) => path.includes('/runtimes/ftlc/'))).toBe(false)
})

test('preserves old drafts, empty edits and the last language across reloads', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() =>
    localStorage.setItem(
      'runner-store',
      JSON.stringify({
        version: 2,
        state: { language: 'python', codeMap: { python: 'print(123)', cpp: '// draft' }, workerMap: { cpp: {} } },
      }),
    ),
  )
  await page.reload()
  await expect(page.locator('.source')).toContainText('print(123)')
  await replace(page, '')
  await select(page, 'C++')
  await expect(page.locator('.source')).toContainText('draft')
  await replace(page, '// changed')
  await select(page, 'Python')
  await page.reload()
  await expect(page.locator('.choice')).toHaveText('Python')
  await expect(page.locator('.source .view-line')).toHaveText('')
  await select(page, 'C++')
  await expect(page.locator('.source')).toContainText('changed')
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('runner-store')!))
  expect(Object.keys(saved.state).sort()).toEqual(['codeMap', 'language'])
})

test('suggests snippets, library members and inferred TypeScript properties', async ({ page }) => {
  await page.goto('./')
  await select(page, 'Python')
  await replace(page, 'math')
  await page.keyboard.type('.sq')
  const suggestions = page.locator('.suggest-widget.visible')
  await expect(suggestions).toContainText('sqrt')
  await replace(page, 'pr')
  await page.keyboard.type('i')
  await expect(suggestions).toContainText('print')
  await page.keyboard.press('Tab')
  await expect(page.locator('.source')).toContainText('print()')
  await replace(page, 'sample_total_count = 42\nsample_tot')
  await page.keyboard.type('a')
  await expect(suggestions).toContainText('sample_total_count')
  await select(page, 'C++')
  await replace(page, 'std:')
  await page.keyboard.type(':')
  await expect(suggestions).toContainText('cout')
  await select(page, 'TypeScript')
  await replace(page, 'const box = { answer: 42 }; box')
  await page.keyboard.type('.')
  await expect(suggestions).toContainText('answer', { timeout: 15_000 })
  await expect(suggestions).not.toContainText('cout')
})

test('supports touch selection and stacks the panes on small screens', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true })
  await page.goto('./')
  await page.locator('.choice').tap()
  await page.locator('.menu').getByRole('option', { name: 'JavaScript', exact: true }).tap()
  await expect(page.locator('.choice')).toHaveText('JavaScript')
  await expect(page.locator('.divider')).toBeVisible()
  const editor = await page.locator('section.editor').boundingBox()
  const output = await page.locator('section.output').boundingBox()
  expect(output!.y).toBeGreaterThanOrEqual(editor!.y + editor!.height - 1)
  await page.locator('.run').tap()
  await expect(page.locator('.terminal-pane')).toContainText('Hello, JavaScript!')
  await page.close()
})

test('reports failed programs and clears errors on retry', async ({ page }) => {
  await page.goto('./')
  await select(page, 'JavaScript')
  await replace(page, 'throw new Error("retry-example")')
  await page.locator('.run').click()
  await expect(page.locator('.output [role=status]')).toHaveText('Error')
  await expect(page.locator('.terminal-pane')).toContainText('retry-example')
  await replace(page, 'console.log("it works")')
  await page.locator('.run').click()
  await expect(page.locator('.output [role=status]')).toHaveText('Done')
  await expect(page.locator('.terminal-pane')).toContainText('it works')
  await expect(page.locator('.terminal-pane')).not.toContainText('retry-example')
})

test('stops unbounded programs and discards late output when switching languages', async ({ page }) => {
  await page.goto('./')
  await select(page, 'JavaScript')
  await replace(page, 'console.log("started"); while (true) {}')
  await page.locator('.run').click()
  await expect(page.locator('.terminal-pane')).toContainText('started')
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(page.locator('.output [role=status]')).toHaveText('Stopped')
  await page.locator('.run').click()
  await select(page, 'Python')
  await expect(page.locator('.terminal-pane')).toHaveCount(0)
  await expect(page.locator('iframe')).toHaveCount(0)
  await page.locator('.run').click()
  await expect(page.locator('.terminal-pane')).toContainText('Hello, Python!', { timeout: 30_000 })
  await expect(page.locator('.terminal-pane')).not.toContainText('started')
})
