import { readFile } from 'node:fs/promises'
import { test, expect, type Page } from '@playwright/test'

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
}

async function edit(page: Page, code: string) {
  await page.locator('.source .view-line').first().click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText(code)
  await page.keyboard.press('Escape')
}

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await expect(button(page, 'Run')).toBeEnabled()
})

test('searches by abbreviation and runs from the keyboard after a language change', async ({ page }) => {
  await button(page, 'Language, C++').click()
  const search = page.getByRole('combobox')
  await search.fill('unknown')
  await expect(page.getByText('No languages found')).toBeVisible()
  await search.fill('c')
  await expect(page.getByRole('option', { selected: true })).toHaveText('C')
  await search.fill('ts')
  await page.keyboard.press('Enter')
  await expect(button(page, 'Language, TypeScript')).toBeVisible()
  await expect(button(page, 'Run')).toBeEnabled()
  await page.keyboard.press('ControlOrMeta+Enter')
  await expect(page.locator('.terminal-pane')).toContainText('Hello, TypeScript!')
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await button(page, 'Copy output').click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('Hello, TypeScript!')
  await button(page, 'Clear terminal').click()
  await expect(page.locator('.terminal-pane')).toHaveCount(0)
  await expect(button(page, 'Clear terminal')).toBeDisabled()
})

test('theme, typography and panel layout persist without resetting the draft or undo history', async ({ page }) => {
  await edit(page, 'testing')
  await expect(page.getByText('Saved locally')).toBeVisible()
  await button(page, 'Switch to light mode').click()
  await button(page, 'Stacked').click()
  await button(page, 'Editor settings').click()
  await button(page, 'Increase font size').click()
  await page.getByRole('switch', { name: 'Line numbers' }).click()
  await page.getByRole('switch', { name: 'Word wrap' }).click()
  await page.keyboard.press('Escape')
  await expect(page.locator('.source .view-lines')).toHaveCSS('font-size', '17px')
  await expect(page.locator('.source')).toContainText('testing')
  await page.locator('.source .view-line').first().click()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(page.locator('.source')).toContainText('Hello, C++!')
  await page.reload()
  await expect(button(page, 'Switch to dark mode')).toBeVisible()
  await expect(page.locator('.source .view-lines')).toHaveCSS('font-size', '17px')
  await expect(page.locator('.source .line-numbers')).toHaveCount(0)
  await expect(page.getByRole('separator', { name: 'Resize panels' })).toHaveAttribute('aria-orientation', 'horizontal')
  await button(page, 'Editor settings').click()
  await expect(page.getByRole('switch', { name: 'Word wrap' })).not.toBeChecked()
})

test('both maximized panels fill the workspace and restore the adjusted split', async ({ page }) => {
  const group = page.locator('[data-slot="resizable-panel-group"]')
  const editor = page.getByRole('region', { name: 'Editor', exact: true })
  const output = page.getByRole('region', { name: 'Output' })
  const divider = page.getByRole('separator', { name: 'Resize panels' })
  const width = (await group.boundingBox())!.width
  const initial = (await editor.boundingBox())!.width
  await divider.press('ArrowRight')
  await expect.poll(async () => (await editor.boundingBox())!.width).toBeGreaterThan(initial)
  const adjusted = (await editor.boundingBox())!.width
  await button(page, 'Maximize terminal').click()
  await expect(editor).toBeHidden()
  expect((await output.boundingBox())!.width).toBeCloseTo(width, 0)
  await button(page, 'Restore panels').click()
  await button(page, 'Maximize editor').click()
  await expect(output).toBeHidden()
  expect((await editor.boundingBox())!.width).toBeCloseTo(width, 0)
  await page.keyboard.press('Escape')
  await expect(divider).toBeVisible()
  expect((await editor.boundingBox())!.width).toBeCloseTo(adjusted, 0)
  await page.reload()
  await expect(button(page, 'Run')).toBeEnabled()
  expect((await editor.boundingBox())!.width).toBeCloseTo(adjusted, 0)
})

test('copies and downloads the active file and makes reset cancellable and undoable', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const code = '// my draft'
  await edit(page, code)
  await button(page, 'Copy code').click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(code)
  const downloading = page.waitForEvent('download')
  await button(page, 'Download code').click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe('main.cpp')
  expect(await readFile(await download.path(), 'utf8')).toBe(code)
  await button(page, 'Reset code').click()
  await button(page, 'Cancel').click()
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await expect(page.locator('.source')).toContainText('my draft')
  await button(page, 'Reset code').click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Reset code' }).click()
  await expect(page.locator('.source')).toContainText('Hello, C++!')
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await expect(page.locator('.source:focus-within')).toBeVisible()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(page.locator('.source')).toContainText('my draft')
})

test('keeps controls visible on narrow screens and fits the idle message in a short terminal', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 })
  await expect(page.locator('header img')).toBeInViewport()
  expect((await page.locator('header img').boundingBox())!.width).toBeGreaterThan(20)
  await expect(button(page, 'Editor settings')).toBeInViewport({ ratio: 1 })
  await expect(button(page, 'Stacked')).toBeHidden()
  await page.setViewportSize({ width: 820, height: 480 })
  await button(page, 'Stacked').click()
  await expect(page.getByText('Run your code to see the output')).toBeInViewport({ ratio: 1 })
})
