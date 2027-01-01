import { connectDirect } from './room-direct'
import { maxUpdateBytes, packet, roomKey, type Kind } from './room-packets'
import { brokers, createRelay, type Relay } from './room-relay'
import * as Y from 'yjs'
import { MonacoBinding } from 'y-monaco'
import { Awareness, applyAwarenessUpdate, encodeAwarenessUpdate, removeAwarenessStates } from 'y-protocols/awareness'
import { languageIds, languages, type LanguageId } from '../languages/metadata'
import { base64Url, decodeBase64Url, type RoomLink } from './share-links'
import type { Connection, SharedFile } from './shared-file'

export function join(
  { language: initialLanguage, token, seed }: RoomLink,
  onFile: (file: SharedFile) => void,
  onStatus: (status: Connection) => void,
  onIssue: (message: string) => void,
) {
  const [id, password] = token.split('.')
  // The invitation identifies the room even after its active language changes.
  const name = initialLanguage + '/' + id
  const topic = 'playcode/v1/' + name
  const cacheKey = 'playcode-room:' + initialLanguage + ':' + token
  const relays: Relay[] = []
  let direct: ReturnType<typeof connectDirect> | undefined
  const doc = new Y.Doc()
  const meta = doc.getMap<LanguageId>('file')
  const awareness = new Awareness(doc)
  const histories = new Map<LanguageId, Y.UndoManager>()
  let active: LanguageId | undefined
  let closed = false

  let online = false
  let retrying = false
  let digest: Promise<Uint8Array> | undefined
  const pending = new Map<Relay, Uint8Array[]>()
  let flushTimer: number | undefined

  // A Yjs snapshot includes deletions as well as insert clocks. Comparing a small digest
  // detects missed updates without retransmitting the document on idle heartbeats.
  function fingerprint() {
    if (!digest) {
      const state = new Uint8Array(Y.encodeSnapshot(Y.snapshot(doc)))
      digest = crypto.subtle.digest('SHA-256', state).then((value) => new Uint8Array(value))
    }
    return digest
  }

  // Select the first working path to each editor. A second broker only carries edits for
  // participants who cannot reach the first one, or when that connection drops.
  function routes(origin?: unknown) {
    const reached = new Set(direct?.peers.values())
    const received = relays.find((relay) => relay === origin)
    received?.peers.forEach((_, id) => reached.add(id))
    return relays.filter((relay) => {
      let needed = false
      for (const id of relay.peers.keys()) {
        if (!reached.has(id)) needed = true
        reached.add(id)
      }
      return needed
    })
  }

  function refresh() {
    if (closed) return
    const ids = new Set(direct?.peers.values())
    for (const relay of relays) relay.peers.forEach((_, id) => ids.add(id))
    const stale = [...awareness.getStates().keys()].filter((id) => id !== doc.clientID && !ids.has(id))
    if (stale.length) removeAwarenessStates(awareness, stale, 'disconnect')
    const viaRTC = !!direct?.peers.size
    const viaWS = routes().length > 0
    const brokerReady = relays.some((relay) => relay.connected)
    const connected = viaRTC || brokerReady || direct?.canDiscover()
    if (connected) online = true
    const transport = viaRTC ? (viaWS ? 'WebRTC + WebSocket' : 'WebRTC') : brokerReady ? 'WebSocket' : 'WebRTC'
    const network = !navigator.onLine
      ? 'Offline'
      : connected
        ? transport
        : online || retrying
          ? 'Reconnecting…'
          : 'Connecting…'
    // Ignore the short interval between RTC join and the first message identifying that client.
    ids.delete(undefined)
    const peers = Math.max(ids.size, direct?.peers.size ?? 0)
    onStatus({ peers, network })
  }

  function sync(relay: Relay) {
    relay.send(packet.hello, Y.encodeStateVector(doc))
  }

  function syncAll() {
    if (!closed) for (const relay of relays) if (relay.connected) sync(relay)
  }

  function sendCursor(relay: Relay, to?: number) {
    relay.send(packet.cursor, encodeAwarenessUpdate(awareness, [doc.clientID]), to)
  }

  function sendUpdate(relay: Relay, update: Uint8Array, to?: number) {
    if (update.length > maxUpdateBytes) {
      onIssue('This update exceeds 8 MiB. Download the file to keep your changes.')
      return
    }
    relay.send(packet.update, update, to)
  }

  function receive(relay: Relay, from: number, kind: Kind, body: Uint8Array) {
    if (closed) return
    if (kind === packet.update) {
      Y.applyUpdate(doc, body, relay)
    } else if (kind === packet.cursor && body.length <= 4096) {
      applyAwarenessUpdate(awareness, body, relay)
    } else if (kind === packet.ping) {
      // A missing join or mismatched document digest warrants a two-way repair.
      relay.send(packet.hello, Y.encodeStateVector(doc), from)
    } else if (kind === packet.hello || kind === packet.reply) {
      if (kind === packet.hello) relay.send(packet.reply, Y.encodeStateVector(doc), from)
      if (active) {
        // Exchange both directions, including delete-only changes with identical state vectors.
        const missing = Y.encodeStateAsUpdate(doc, body)
        if (missing.length > 2) sendUpdate(relay, missing, from)
      }
      sendCursor(relay, from)
    }
  }

  function flush() {
    window.clearTimeout(flushTimer)
    flushTimer = undefined
    for (const [relay, changes] of pending) {
      sendUpdate(relay, changes.length === 1 ? changes[0] : Y.mergeUpdates(changes))
    }
    pending.clear()
  }

  function sourceFor(language: LanguageId) {
    return doc.getText(language === initialLanguage ? 'code' : 'code:' + language)
  }

  // The language also marks a room as ready, even when its current file is empty.
  meta.observe(() => {
    const language = meta.get('language')
    if (!language || !languageIds.includes(language) || language === active) return
    if (active) {
      histories.get(active)?.stopCapturing()
      awareness.setLocalStateField('selection', null)
    }
    active = language
    const source = sourceFor(language)
    // Track local bindings across editor remounts without retaining disposed editors.
    const undoManager =
      histories.get(language) ?? new Y.UndoManager(source, { trackedOrigins: new Set([MonacoBinding]) })
    histories.set(language, undoManager)
    onFile({
      language,
      code: source.toString(),
      selectLanguage(id) {
        if (!closed && id !== active) meta.set('language', id)
      },
      bind(editor) {
        const model = editor.getModel()!
        new MonacoBinding(source, model, new Set([editor]), awareness)
        // Both Monaco's keybindings and its context menu dispatch to the active model.
        // Offset-based undo would overwrite concurrent changes made by another editor.
        Object.assign(model, {
          undo: () => undoManager.undo(),
          redo: () => undoManager.redo(),
          canUndo: () => undoManager.canUndo(),
          canRedo: () => undoManager.canRedo(),
        })
      },
    })
  })

  doc.on('update', (update: Uint8Array, origin) => {
    digest = undefined
    direct?.sendUpdate(update, origin)
    // Mobile keyboards can produce a separate transaction per character during one paste.
    for (const relay of routes(origin)) {
      if (!pending.has(relay)) pending.set(relay, [])
      pending.get(relay)!.push(update)
      flushTimer ??= window.setTimeout(flush, 110)
    }
  })

  if (seed !== undefined) {
    doc.transact(() => {
      // Only the creator seeds examples, so concurrent first switches cannot duplicate them.
      for (const language of languageIds) {
        const code = language === initialLanguage ? seed.replace(/\r\n?/g, '\n') : languages[language].example
        sourceFor(language).insert(0, code)
      }
      meta.set('language', initialLanguage)
    })
  } else {
    // Restore a reload in this tab using the original CRDT operations, never the local language draft.
    try {
      const saved = sessionStorage.getItem(cacheKey)
      if (saved) Y.applyUpdate(doc, decodeBase64Url(saved))
    } catch {
      // An unavailable or evicted cache just means waiting for another peer.
    }
  }

  function saveForReload() {
    if (!active) return
    flush()
    try {
      sessionStorage.setItem(cacheKey, base64Url(Y.encodeStateAsUpdate(doc)))
    } catch {
      // Storage is optional. Live changes still flow between connected browsers.
    }
  }
  window.addEventListener('pagehide', saveForReload)

  // Keep the same document, editor and undo history while transports are replaced.
  awareness.setLocalState({})
  let cursorTimer: number | undefined
  awareness.on('update', (_changes: unknown, origin: unknown) => {
    if (closed || origin !== 'local') return
    direct?.sendCursor()
    if (cursorTimer !== undefined || !routes().length) return
    cursorTimer = window.setTimeout(() => {
      cursorTimer = undefined
      for (const relay of routes()) sendCursor(relay)
    }, 180)
  })

  function startDirect() {
    if (!window.RTCPeerConnection || !navigator.onLine || direct) return
    try {
      direct = connectDirect(name, password, doc, awareness, refresh, syncAll)
    } catch {
      // Some browsers expose WebRTC but disable peer connections. WSS works independently.
    }
  }

  function reconnect() {
    // Keep offline edits in their own undo group even on a very quick network change.
    if (active) histories.get(active)?.stopCapturing()
    direct?.close()
    direct = undefined
    awareness.setLocalState(awareness.getLocalState())
    startDirect()
    for (const relay of relays) relay.reconnect()
    refresh()
  }

  function resume() {
    if (document.hidden) return saveForReload()
    if (!navigator.onLine) return
    for (const relay of relays) relay.probe()
    syncAll()
  }

  const connection = (navigator as Navigator & { connection?: EventTarget }).connection
  connection?.addEventListener('change', resume)
  window.addEventListener('online', reconnect)
  window.addEventListener('offline', reconnect)
  window.addEventListener('pageshow', resume)
  document.addEventListener('visibilitychange', resume)
  const retryTimer = window.setTimeout(() => {
    retrying = true
    refresh()
  }, 15000)
  startDirect()
  refresh()
  roomKey(topic, password)
    .then((key) => {
      if (closed) return
      for (const url of brokers) {
        relays.push(
          createRelay(url, topic, key, doc.clientID, {
            opened: sync,
            changed: refresh,
            lost: syncAll,
            fingerprint,
            receive,
          }),
        )
      }
    })
    .catch(() => {
      if (!closed && !direct) onIssue('Could not start encrypted sharing in this browser.')
    })

  function close() {
    flush()
    closed = true
    window.clearTimeout(cursorTimer)
    window.clearTimeout(retryTimer)
    connection?.removeEventListener('change', resume)
    window.removeEventListener('online', reconnect)
    window.removeEventListener('offline', reconnect)
    window.removeEventListener('pageshow', resume)
    document.removeEventListener('visibilitychange', resume)
    window.removeEventListener('pagehide', saveForReload)
    direct?.close()
    for (const relay of relays) relay.close()
    doc.destroy()
    try {
      sessionStorage.removeItem(cacheKey)
    } catch {
      // Storage may be disabled.
    }
  }
  return { reconnect, close }
}
