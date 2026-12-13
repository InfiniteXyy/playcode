import { test, expect, type Page } from '@playwright/test'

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
  if (code) await page.keyboard.insertText(code)
  else await page.keyboard.press('Backspace')
  await page.keyboard.press('Escape')
}

for (const language of languages) {
  test(`runs ${language} in the browser`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('./')
    await select(page, language)
    await page.getByRole('button', { name: 'Run', exact: true }).click()
    await expect(page.locator('.output [role=status]')).toHaveText(/Done|Error/, { timeout: 80_000 })
    await expect(page.locator('.terminal-pane')).toContainText(`Hello, ${language}!`)
    await expect(page.locator('.output [role=status]')).toHaveText('Done')
    expect(errors).toEqual([])
  })
}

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
  expect(requests.some((path) => path.includes('/runtimes/clang/'))).toBe(false)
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
