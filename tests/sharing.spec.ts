import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { deflateSync } from 'node:zlib'
import { expect, test, type Page, type WebSocketRoute } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const source = (page: Page) => page.locator('.source .view-lines')
const draft = (page: Page) => page.evaluate(() => localStorage.getItem('runner-store'))

async function edit(page: Page, code: string) {
  await page.locator('.source .view-line').first().click()
  await page.keyboard.press('ControlOrMeta+a')
  if (code) await page.keyboard.insertText(code)
  else await page.keyboard.press('Backspace')
  await page.keyboard.press('Escape')
}

async function seedPythonDraft(page: Page, code: string) {
  await page.addInitScript((python) => {
    localStorage.setItem(
      'runner-store',
      JSON.stringify({ version: 2, state: { language: 'python', codeMap: { python } } }),
    )
  }, code)
}

async function copyLink(page: Page, label: string) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await button(page, label).click()
  await expect(button(page, 'Link copied')).toBeVisible()
  const link = await page.evaluate(() => navigator.clipboard.readText())
  await page.keyboard.press('Escape')
  return link
}

async function startRoom(page: Page) {
  await button(page, 'Share').click()
  await button(page, 'Create room').click()
  const link = await copyLink(page, 'Copy room link')
  expect(link).toBe(page.url())
  expect(new URL(link).hash).toMatch(/^#room=[a-f0-9]{32}\.[a-f0-9]{32}$/)
  return link
}

// Route only the Nostr discovery messages locally. The isolated browsers still negotiate
// real RTCPeerConnections and send all Yjs updates over their own RTCDataChannels.
function signaling() {
  const subscriptions = new Map<WebSocketRoute, { id: string; topics: string[] }>()
  const frames: string[] = []
  async function connect(page: Page) {
    await page.routeWebSocket(/^wss:/, (socket) => {
      socket.onClose(() => {
        subscriptions.delete(socket)
      })
      socket.onMessage((message) => {
        frames.push(String(message))
        const [kind, value, filter] = JSON.parse(String(message))
        if (kind === 'REQ') {
          subscriptions.set(socket, { id: value, topics: filter['#x'] })
          socket.send(JSON.stringify(['EOSE', value]))
        } else if (kind === 'CLOSE') {
          subscriptions.delete(socket)
        } else if (kind === 'EVENT') {
          socket.send(JSON.stringify(['OK', value.id, true, '']))
          for (const [peer, { id, topics }] of subscriptions) {
            if (peer.url() === socket.url() && topics.includes(value.tags[0][1])) {
              peer.send(JSON.stringify(['EVENT', id, value]))
            }
          }
        }
      })
    })
  }
  return { connect, frames }
}

test('snapshots carry Unicode and the language, keep both drafts private and never auto-run', async ({
  page,
  browser,
  baseURL,
}) => {
  const guest = await browser.newPage()
  const sockets: string[] = []
  const requests: string[] = []
  for (const tab of [page, guest]) {
    tab.on('websocket', (ws) => sockets.push(ws.url()))
    tab.on('request', (request) => requests.push(request.url()))
  }
  await page.goto('./javascript/')
  const code = 'console.log("你好 🌍 #?+/=&")'
  await edit(page, code)
  await button(page, 'Share').click()
  const link = await copyLink(page, 'Copy snapshot link')
  expect(link.split('#')[0]).toBe(new URL('javascript/', baseURL).href)
  expect(new URL(link).hash).toMatch(/^#snippet=1\.[\w-]+$/)
  await edit(page, 'console.log("changed later")')
  await guest.goto(new URL('javascript/', baseURL).href)
  await edit(guest, '// my private draft')
  const original = await draft(guest)
  await guest.goto(link)
  await expect(guest.locator('.choice')).toHaveText('JavaScript')
  await expect(source(guest)).toHaveText(code)
  await expect(guest.locator('footer')).toContainText('Snapshot')
  await expect(guest.locator('.terminal-pane')).toHaveCount(0)
  await button(guest, 'Run').click()
  await expect(guest.locator('.terminal-pane')).toContainText('你好 🌍 #?+/=&')
  await edit(guest, '// my copy')
  expect(await draft(guest)).toBe(original)
  await expect(source(page)).toHaveText('console.log("changed later")')
  await guest.reload()
  await expect(source(guest)).toHaveText(code)
  await guest.goBack()
  await expect(source(guest)).toHaveText('// my private draft')
  await guest.goForward()
  await expect(source(guest)).toHaveText(code)
  await edit(guest, '// keep this version')
  await button(guest, 'Share').click()
  await button(guest, 'Close snapshot').click()
  await button(guest, 'Replace draft').click()
  await expect(guest).toHaveURL(new URL('javascript/', baseURL).href)
  await expect(source(guest)).toHaveText('// keep this version')
  await guest.reload()
  await expect(source(guest)).toHaveText('// keep this version')
  expect(sockets).toEqual([])
  expect(requests.filter((url) => url.includes('#snippet') || /\/room-.*\.js/.test(url))).toEqual([])
  await guest.close()
})

test('empty snapshots, clipboard fallback and malformed or oversized links on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 })
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await page.goto('./')
  await edit(page, '')
  await button(page, 'Share').click()
  await expect(button(page, 'Create room')).toBeInViewport({ ratio: 1 })
  await button(page, 'Copy snapshot link').click()
  const link = await page.getByLabel('Snapshot link', { exact: true }).inputValue()
  await page.keyboard.press('Escape')
  await edit(page, '// saved locally')
  const original = await draft(page)
  await page.goto(link)
  await expect(source(page)).toHaveText('')
  await expect(button(page, 'Run')).toBeEnabled()
  const oversized = deflateSync('a'.repeat(256 * 1024 + 1)).toString('base64url')
  for (const hash of [
    '#room=abc',
    '#snippet=1.invalid',
    '#snippet=1.' + oversized,
    '#snippet=1.' + 'X'.repeat(17000),
  ]) {
    await page.goto('./cpp/' + hash)
    await expect(page.getByRole('region', { name: 'Editor', exact: true }).getByRole('alert')).toBeVisible()
    await expect(button(page, 'Run')).toBeDisabled()
    await button(page, 'Back to draft').click()
    await expect(source(page)).toHaveText('// saved locally')
    expect(await draft(page)).toBe(original)
  }
})

test('snapshots work without WebRTC and oversized files do not yield truncated links', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'RTCPeerConnection', { value: undefined }))
  await page.goto('./python/')
  await button(page, 'Share').click()
  await expect(button(page, 'Create room')).toBeDisabled()
  const snapshot = await copyLink(page, 'Copy snapshot link')
  await page.goto(snapshot)
  await expect(source(page)).toContainText('Hello, Python!')
  await seedPythonDraft(page, randomBytes(18000).toString('base64url'))
  await page.goto('./')
  await button(page, 'Share').click()
  await button(page, 'Copy snapshot link').click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Too much code')
  await expect(button(page, 'Link copied')).toHaveCount(0)
})

test('leaving a shared file preserves drafts edited in other tabs', async ({ page, context }) => {
  await page.goto('./python/')
  await edit(page, 'print(1)')
  await button(page, 'Share').click()
  const link = await copyLink(page, 'Copy snapshot link')
  const shared = await context.newPage()
  await shared.goto(link)
  await expect(source(shared)).toHaveText('print(1)')
  await edit(page, 'print(2)')
  await page.goto('./javascript/')
  await edit(page, '// new in the other tab')
  await button(shared, 'Share').click()
  await button(shared, 'Close snapshot').click()
  await button(shared, 'Keep my draft').click()
  await expect(source(shared)).toHaveText('print(2)')
  await page.reload()
  await expect(source(page)).toHaveText('// new in the other tab')
})

test('three peers receive the full multiline file and can undo a shared reset', async ({ page, browser }) => {
  const guest = await browser.newPage()
  const late = await browser.newPage()
  const relay = signaling()
  for (const tab of [page, guest, late]) await relay.connect(tab)
  const code = Array.from({ length: 1600 }, (_, i) => `print("line ${i} 🌍")`).join('\n')
  await seedPythonDraft(page, code.replaceAll('\n', '\r\n'))
  await page.goto('./python/')
  const link = await startRoom(page)
  await guest.goto(link)
  await expect(source(guest)).toContainText('line 0', { timeout: 15000 })
  await guest.locator('.source .view-line').first().click()
  await guest.keyboard.press('ControlOrMeta+End')
  await guest.keyboard.insertText(' # done')
  await late.goto(link)
  for (const tab of [page, guest, late]) {
    await expect(tab.locator('footer')).toContainText('3 online', { timeout: 15000 })
  }
  const downloaded = late.waitForEvent('download')
  await button(late, 'Download code').click()
  const file = await downloaded
  expect(await readFile(await file.path(), 'utf8')).toBe(code + ' # done')
  await button(late, 'Reset code').click()
  await expect(late.getByRole('alertdialog')).toContainText('everyone in the room')
  await late.getByRole('alertdialog').getByRole('button', { name: 'Reset code' }).click()
  await expect(source(page)).toContainText('Hello, Python!')
  await expect(late.locator('.source:focus-within')).toBeVisible()
  await late.keyboard.press('ControlOrMeta+z')
  await expect(source(late)).toContainText('line 0')
  await expect(source(page)).toContainText('line 0')
  await guest.close()
  await late.close()
})

test('WebRTC rooms merge concurrent edits, cursors and local undo without sharing execution or drafts', async ({
  page,
  browser,
  baseURL,
}) => {
  const guest = await browser.newPage()
  const relay = signaling()
  const errors: string[] = []
  for (const tab of [page, guest]) {
    tab.on('pageerror', (error) => errors.push(error.message))
    await relay.connect(tab)
    await tab.goto(new URL('javascript/', baseURL).href)
  }
  const code = 'console.log("seed-42")'
  await edit(page, code)
  await edit(guest, '// private')
  const original = await draft(guest)
  const link = await startRoom(page)
  await guest.goto(link)
  await expect(source(guest)).toHaveText(code, { timeout: 15000 })
  for (const tab of [page, guest]) await expect(tab.locator('footer')).toContainText('2 online')
  await guest.locator('.view-line').first().click()
  await guest.keyboard.press('ControlOrMeta+a')
  await expect(page.locator('.source .yRemoteSelection').first()).toBeVisible()
  await guest.keyboard.press('End')
  await page.locator('.view-line').first().click()
  await page.keyboard.press('Home')
  await Promise.all([page.keyboard.insertText('/*A*/'), guest.keyboard.insertText('/*B*/')])
  for (const tab of [page, guest]) await expect(source(tab)).toHaveText('/*A*/' + code + '/*B*/')
  await page.keyboard.press('ControlOrMeta+z')
  for (const tab of [page, guest]) await expect(source(tab)).toHaveText(code + '/*B*/')
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect(source(guest)).toHaveText('/*A*/' + code + '/*B*/')
  await guest.keyboard.press('ControlOrMeta+Enter')
  await expect(guest.locator('.terminal-pane')).toContainText('seed-42')
  await expect(page.locator('.terminal-pane')).toHaveCount(0)
  expect(await draft(guest)).toBe(original)
  expect(relay.frames.length).toBeGreaterThan(0)
  expect(relay.frames.join('')).not.toContain('seed-42')
  expect(relay.frames.join('')).not.toContain(new URL(link).hash.split('.')[1])
  await button(guest, 'Share').click()
  await button(guest, 'Leave room').click()
  await button(guest, 'Keep my draft').click()
  await expect(source(guest)).toHaveText('// private')
  await expect(page.locator('footer')).toContainText('Waiting for others')
  await edit(page, '// after leaving')
  await expect(source(guest)).toHaveText('// private')
  await page.reload()
  await expect(source(page)).toHaveText('// after leaving')
  await guest.goto(link)
  await expect(source(guest)).toHaveText('// after leaving', { timeout: 15000 })
  await guest.close()
  expect(errors).toEqual([])
})

test('only the creator seeds an empty room, and an expired invitation never shares the visitor’s draft', async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage()
  const relay = signaling()
  await relay.connect(guest)
  await relay.connect(page)
  await page.goto('./')
  await edit(page, '')
  const link = await startRoom(page)
  await guest.goto(link)
  await expect(source(guest)).toHaveText('', { timeout: 15000 })
  await edit(guest, '// first edit')
  await expect(source(page)).toHaveText('// first edit')
  await page.close()
  // A hard tab close skips beforeunload. Allow the browser to detect the ICE disconnect
  // and the transport to wait out its grace period before declaring a peer gone.
  await expect(guest.locator('footer')).toContainText('Waiting for others', { timeout: 30000 })
  const next = await browser.newPage()
  await relay.connect(next)
  await next.goto(link)
  await expect(source(next)).toHaveText('// first edit', { timeout: 15000 })
  await edit(next, '// after host left')
  await expect(source(guest)).toHaveText('// after host left')
  await button(guest, 'Share').click()
  const snapshot = await copyLink(guest, 'Copy snapshot link')
  await next.close()
  await guest.close()
  const late = await browser.newPage()
  await relay.connect(late)
  await late.goto(snapshot)
  await expect(source(late)).toHaveText('// after host left')
  await late.goto(link)
  await expect(late.getByText('Waiting for room code…')).toBeVisible()
  await expect(button(late, 'Run')).toBeDisabled()
  await expect(source(late)).toHaveCount(0)
  await button(late, 'Back to draft').click()
  await expect(source(late)).toContainText('Hello, C++!')
  await late.close()
})
