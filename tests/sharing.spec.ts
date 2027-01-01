import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { deflateSync } from 'node:zlib'
import { expect, test, type Page, type WebSocketRoute } from '@playwright/test'
import mqtt from 'mqtt-packet'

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

async function switchLanguage(page: Page, language: string) {
  await page.locator('.choice').click()
  await page.getByRole('option', { name: language, exact: true }).click()
  await expect(page.locator('.choice')).toHaveText(language)
  await expect(button(page, 'Run')).toBeEnabled()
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

// Block the data relays and route only Nostr discovery locally. The browsers must negotiate
// real RTCPeerConnections and send all Yjs updates over their RTCDataChannels.
function signaling() {
  const subscriptions = new Map<WebSocketRoute, { id: string; topics: string[] }>()
  const frames: string[] = []
  async function connect(page: Page) {
    await page.routeWebSocket(/^wss:/, (socket) => {
      if (new URL(socket.url()).pathname === '/mqtt') {
        void socket.close()
        return
      }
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

// The app runs the real MQTT client. Replay only the broker's routing and acknowledgements,
// keeping CI independent of public infrastructure, permissions and NAT.
function mockBrokers() {
  const connections = new Map<WebSocketRoute, { tab: Page; topic?: string }>()
  const frames: Buffer[] = []
  const published: Buffer[] = []
  const muted = new Set<Page>()
  const blocked = new Set<string>()
  const drop = new Set<Page>()
  let dropped = 0
  let attempts = 0

  function broadcast(url: string, topic: string, payload: string | Buffer, qos: 0 | 1 = 0, messageId?: number) {
    for (const [peer, subscription] of connections) {
      if (peer.url() !== url || subscription.topic !== topic || muted.has(subscription.tab)) continue
      peer.send(mqtt.generate({ cmd: 'publish', topic, payload, qos, messageId, dup: false, retain: false }))
    }
  }

  async function connect(tab: Page, direct = false) {
    if (!direct) await tab.addInitScript(() => Object.defineProperty(window, 'RTCPeerConnection', { value: undefined }))
    await tab.routeWebSocket(/^wss:\/\/[^/]+\/mqtt$/, (ws) => {
      attempts++
      if (blocked.has(ws.url())) {
        void ws.close()
        return
      }
      const state: { tab: Page; topic?: string } = { tab }
      connections.set(ws, state)
      const parser = mqtt.parser()
      let will: mqtt.IConnectPacket['will']
      ws.onClose(() => {
        connections.delete(ws)
        if (will) broadcast(ws.url(), will.topic, will.payload)
      })
      parser.on('packet', (packet) => {
        if (muted.has(tab)) return
        if (packet.cmd === 'connect') {
          expect(packet.clean).toBe(true)
          will = packet.will
          ws.send(mqtt.generate({ cmd: 'connack', returnCode: 0, sessionPresent: false }))
        } else if (packet.cmd === 'subscribe') {
          state.topic = packet.subscriptions[0].topic
          ws.send(mqtt.generate({ cmd: 'suback', granted: [1], messageId: packet.messageId }))
        } else if (packet.cmd === 'pingreq') {
          ws.send(mqtt.generate({ cmd: 'pingresp' }))
        } else if (packet.cmd === 'publish') {
          expect(packet.retain).toBe(false)
          published.push(Buffer.from(packet.payload))
          if (packet.qos === 1) ws.send(mqtt.generate({ cmd: 'puback', messageId: packet.messageId }))
          if (drop.has(tab) && packet.qos) {
            // The sender sees a successful echo. Only the remote participant misses this edit.
            ws.send(mqtt.generate(packet))
            dropped++
          } else {
            broadcast(ws.url(), packet.topic, packet.payload, packet.qos === 1 ? 1 : 0, packet.messageId)
          }
        }
      })
      ws.onMessage((data) => {
        const frame = Buffer.from(data)
        frames.push(frame)
        parser.parse(frame)
      })
    })
  }

  return {
    connect,
    connections,
    frames,
    published,
    muted,
    blocked,
    drop,
    broadcast,
    attempts: () => attempts,
    dropped: () => dropped,
  }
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
  await expect(guest.locator('.choice')).toBeDisabled()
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
  await expect(button(page, 'Create room')).toBeEnabled()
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

test('any member can switch the room language without leaving, sharing private drafts or losing edits', async ({
  page,
  browser,
  baseURL,
}) => {
  const guest = await browser.newPage()
  const broker = mockBrokers()
  const errors: string[] = []
  for (const tab of [page, guest]) {
    await broker.connect(tab)
    tab.on('pageerror', (error) => errors.push(error.message))
  }
  await guest.goto(new URL('python/', baseURL).href)
  await edit(guest, '# private')
  const original = await draft(guest)
  await page.goto('./javascript/')
  const seed = 'console.log("started"); while (true) {}'
  await edit(page, seed)
  const link = await startRoom(page)
  await guest.goto(link)
  await expect(source(guest)).toHaveText(seed)
  await button(page, 'Run').click()
  await expect(page.locator('.terminal-pane')).toContainText('started')
  const attempts = broker.attempts()
  await switchLanguage(guest, 'Python')
  for (const tab of [page, guest]) {
    await expect(tab.locator('.choice')).toHaveText('Python')
    await expect(tab).toHaveTitle('Online Python Editor – PlayCode')
    await expect(tab.getByRole('heading', { name: 'main.py' })).toBeVisible()
    await expect(source(tab)).toHaveText('print("Hello, Python!")')
    await expect(tab.locator('footer')).toContainText('2 online')
    await expect(tab).toHaveURL(link)
    await expect(tab.getByRole('dialog')).toHaveCount(0)
  }
  await expect(page.locator('.terminal-pane, iframe')).toHaveCount(0)
  const python = 'print("room")'
  await edit(guest, python)
  await expect(source(page)).toHaveText(python)
  await button(page, 'Share').click()
  await expect(page.getByLabel('Room link', { exact: true })).toHaveValue(link)
  const snapshot = await copyLink(page, 'Copy snapshot link')
  expect(snapshot.split('#')[0]).toBe(new URL('python/', baseURL).href)

  await switchLanguage(page, 'JavaScript')
  for (const tab of [page, guest]) {
    await expect(source(tab)).toHaveText(seed)
    await expect(tab.locator('.terminal-pane')).toHaveCount(0)
  }
  await edit(page, '')
  await expect(source(guest)).toHaveText('')
  await switchLanguage(page, 'Python')
  await expect(source(guest)).toHaveText(python)
  await guest.locator('.source .view-line').first().click()
  await guest.keyboard.press('ControlOrMeta+z')
  await expect(source(page)).toHaveText('print("Hello, Python!")')
  expect(broker.attempts()).toBe(attempts)
  expect(await draft(guest)).toBe(original)

  await button(guest, 'Share').click()
  await button(guest, 'Leave room').click()
  await button(guest, 'Keep my draft').click()
  await expect(source(guest)).toHaveText('# private')
  await page.reload()
  await expect(source(page)).toHaveText('print("Hello, Python!")')
  await guest.goto(link)
  await expect(source(guest)).toHaveText('print("Hello, Python!")')
  await switchLanguage(guest, 'JavaScript')
  await expect(source(page)).toHaveText('')
  expect(errors).toEqual([])
  await guest.close()
})

test('reconnecting follows a language switch and merges offline edits into their original file', async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage()
  const broker = mockBrokers()
  for (const tab of [page, guest]) await broker.connect(tab)
  await page.goto('./javascript/')
  const link = await startRoom(page)
  await guest.goto(link)
  await expect(source(guest)).toContainText('JavaScript')
  await guest.context().setOffline(true)
  await expect(guest.locator('footer')).toContainText('Offline')
  await switchLanguage(page, 'Python')
  await edit(page, 'print(42)')
  await edit(guest, '// offline edit')
  await guest.context().setOffline(false)
  await expect(source(guest)).toHaveText('print(42)')
  await switchLanguage(guest, 'JavaScript')
  for (const tab of [page, guest]) await expect(source(tab)).toHaveText('// offline edit')
  await guest.close()
})

test('WebSocket rooms merge both sides of a mobile network switch and preserve local undo', async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage({ viewport: { width: 393, height: 851 }, isMobile: true, hasTouch: true })
  const broker = mockBrokers()
  const errors: string[] = []
  for (const tab of [page, guest]) {
    await broker.connect(tab)
    tab.on('pageerror', (error) => errors.push(error.message))
  }
  await page.goto('./javascript/')
  const seed = 'console.log("private-room-code-27851")'
  await edit(page, seed)
  const link = await startRoom(page)
  await guest.goto(link)
  await expect(source(guest)).toHaveText(seed)
  // A simulated mobile keyboard can emit dozens of changes in one paste.
  const code = 'console.log("mobile-paste-完整")'
  await edit(guest, code)
  await expect(source(page)).toHaveText(code)
  await expect(page.locator('footer')).toContainText('WebSocket')
  await expect(guest.locator('footer')).toContainText('2 online')
  await guest.keyboard.press('ControlOrMeta+a')
  await expect(page.locator('.source .yRemoteSelection').first()).toBeVisible()

  await guest.context().setOffline(true)
  await expect(guest.locator('footer')).toContainText('Offline')
  await guest.keyboard.press('End')
  await guest.keyboard.insertText('/*B*/')
  await page.locator('.source .view-line').first().click()
  await page.keyboard.press('Home')
  await page.keyboard.insertText('/*A*/')
  await expect(source(page)).toHaveText('/*A*/' + code)
  await expect(source(guest)).toHaveText(code + '/*B*/')
  await guest.context().setOffline(false)
  for (const tab of [guest, page]) {
    await expect(source(tab)).toHaveText('/*A*/' + code + '/*B*/')
    await expect(tab.locator('footer')).toContainText('2 online')
    await expect(tab).toHaveURL(link)
  }
  await guest.keyboard.press('ControlOrMeta+z')
  await expect(source(page)).toHaveText('/*A*/' + code)
  await button(guest, 'Share').click()
  await button(guest, 'Reconnect').click()
  await guest.keyboard.press('Escape')
  await expect(guest.locator('footer')).toContainText('2 online')
  await expect(source(guest)).toHaveText('/*A*/' + code)
  await edit(guest, '// after reconnect')
  await expect(source(page)).toHaveText('// after reconnect')
  const wire = Buffer.concat(broker.frames)
  expect(wire.includes('private-room-code-27851')).toBe(false)
  expect(wire.includes(new URL(link).hash.split('.')[1])).toBe(false)
  expect(broker.published.length).toBeGreaterThan(0)
  for (const payload of broker.published) {
    expect(Buffer.from(payload.toString(), 'base64url').includes('private-room-code-27851')).toBe(false)
  }
  await button(guest, 'Share').click()
  await button(guest, 'Leave room').click()
  await button(guest, 'Keep my draft').click()
  await expect(page.locator('footer')).toContainText('Waiting for others')
  await expect.poll(() => broker.connections.size).toBe(2)
  expect(errors).toEqual([])
  await guest.close()
})

test('WebSocket repairs a dropped deletion and a half-open socket with no browser offline event', async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage()
  const broker = mockBrokers()
  for (const tab of [page, guest]) await broker.connect(tab)
  await page.goto('./javascript/')
  await edit(page, '// abc')
  const link = await startRoom(page)
  await guest.goto(link)
  await expect(source(guest)).toHaveText('// abc')
  await guest.locator('.source .view-line').first().click()
  await guest.keyboard.press('End')
  broker.drop.add(guest)
  await guest.keyboard.press('Backspace')
  await expect(source(guest)).toHaveText('// ab')
  await expect.poll(broker.dropped).toBeGreaterThan(0)
  await expect(source(page)).toHaveText('// abc')
  broker.drop.clear()
  await expect(source(page)).toHaveText('// ab', { timeout: 15000 })

  const attempts = broker.attempts()
  broker.muted.add(guest)
  await edit(page, '// missed while changing networks')
  await expect(source(guest)).toHaveText('// ab')
  await expect.poll(() => broker.attempts(), { timeout: 19000 }).toBeGreaterThan(attempts)
  broker.muted.clear()
  await expect(source(guest)).toHaveText('// missed while changing networks', { timeout: 23000 })
  await expect(guest.locator('footer')).toContainText('2 online')
  await guest.close()
})

test('losing one broker mid-edit uses the remaining connection and leaves one copy of the file', async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage()
  const broker = mockBrokers()
  for (const tab of [page, guest]) await broker.connect(tab)
  await page.goto('./javascript/')
  await edit(page, '// initial')
  const link = await startRoom(page)
  await guest.goto(link)
  await expect(source(guest)).toHaveText('// initial')
  await expect.poll(() => [...broker.connections.values()].filter((s) => s.topic).length).toBe(4)
  const primary = 'wss://broker.emqx.io:8084/mqtt'
  broker.blocked.add(primary)
  broker.drop.add(guest)
  await edit(guest, '// cut off while typing')
  await expect.poll(broker.dropped).toBeGreaterThan(0)
  broker.drop.clear()
  for (const [ws] of broker.connections) {
    if (ws.url() === primary) {
      broker.connections.delete(ws)
      await ws.close()
    }
  }
  await expect(source(page)).toHaveText('// cut off while typing')
  await expect(page.locator('footer')).toContainText('2 online')
  await edit(page, '// still connected')
  await expect(source(guest)).toHaveText('// still connected')
  await guest.close()
})

test('a second WebSocket broker can serve a large file and ignores unrelated or corrupted packets', async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage()
  const stranger = await browser.newPage()
  const broker = mockBrokers()
  for (const tab of [page, guest, stranger]) await broker.connect(tab)
  broker.blocked.add('wss://broker.emqx.io:8084/mqtt')
  const code = Array.from({ length: 4000 }, (_, i) => 'print("🌍 line ' + i + '")').join('\n')
  await seedPythonDraft(page, code)
  await page.goto('./python/')
  const link = await startRoom(page)
  await guest.goto(link)
  await expect(source(guest)).toContainText('line 0')
  const downloaded = guest.waitForEvent('download')
  await button(guest, 'Download code').click()
  expect(await readFile(await (await downloaded).path(), 'utf8')).toBe(code)
  expect(broker.published.filter((frame) => frame.length > 30000).length).toBeGreaterThan(1)
  await stranger.goto(link.slice(0, -32) + randomBytes(16).toString('hex'))
  await expect.poll(() => [...broker.connections.values()].filter((s) => s.tab === stranger && s.topic).length).toBe(1)
  const [ws, subscription] = [...broker.connections].find(([, v]) => v.tab === guest)!
  broker.broadcast(ws.url(), subscription.topic!, 'bogus')
  broker.broadcast(ws.url(), subscription.topic!, randomBytes(96).toString('base64url'))
  await edit(guest, '# after invalid data')
  await expect(source(page)).toHaveText('# after invalid data')
  await expect(page.locator('footer')).toContainText('2 online')
  await expect(stranger.getByText('Waiting for room code…')).toBeVisible()
  await expect(source(stranger)).toHaveCount(0)
  await guest.close()
  await stranger.close()
})

test('a direct room falls back to WebSocket without counting the same peer twice', async ({ page, browser }) => {
  const guest = await browser.newPage()
  const rtc = signaling()
  const broker = mockBrokers()
  for (const tab of [page, guest]) {
    await rtc.connect(tab)
    await broker.connect(tab, true)
  }
  await page.goto('./javascript/')
  await edit(page, '// hybrid')
  const link = await startRoom(page)
  await guest.goto(link)
  await expect(source(guest)).toHaveText('// hybrid')
  await expect(page.locator('footer')).toContainText('WebRTC', { timeout: 15000 })
  await expect(page.locator('footer')).toContainText('2 online')
  await expect.poll(() => broker.connections.size).toBe(4)
  await guest.context().setOffline(true)
  await expect(guest.locator('footer')).toContainText('Offline')
  await guest.evaluate(() => Object.defineProperty(window, 'RTCPeerConnection', { value: undefined }))
  await edit(page, '// direct path lost')
  await guest.context().setOffline(false)
  await expect(source(guest)).toHaveText('// direct path lost')
  for (const tab of [page, guest]) {
    await expect(tab.locator('footer')).toContainText('WebSocket', { timeout: 20000 })
    await expect(tab.locator('footer')).toContainText('2 online')
  }
  await edit(guest, '// using WebSocket')
  await expect(source(page)).toHaveText('// using WebSocket')
  await guest.close()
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
  await switchLanguage(guest, 'JavaScript')
  for (const tab of [page, guest, late]) await expect(source(tab)).toContainText('JavaScript')
  await switchLanguage(late, 'Python')
  for (const tab of [page, guest, late]) await expect(source(tab)).toContainText('line 0')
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
  await expect(late.locator('.choice')).toBeDisabled()
  await expect(button(late, 'Run')).toBeDisabled()
  await expect(source(late)).toHaveCount(0)
  await button(late, 'Back to draft').click()
  await expect(source(late)).toContainText('Hello, C++!')
  await late.close()
})
