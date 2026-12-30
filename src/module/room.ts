import { joinRoom } from 'trystero'
import * as Y from 'yjs'
import { MonacoBinding } from 'y-monaco'
import { Awareness, applyAwarenessUpdate, encodeAwarenessUpdate, removeAwarenessStates } from 'y-protocols/awareness'
import { base64Url, decodeBase64Url, type RoomLink } from './share-links'
import type { SharedFile } from './shared-file'

export function join(
  { language, token, seed }: RoomLink,
  onFile: (file: SharedFile) => void,
  onPeers: (count: number) => void,
  onIssue: (message: string) => void,
) {
  const [id, password] = token.split('.')
  const room = joinRoom(
    { appId: 'InfiniteXyy/playcode/v1', password, identity: 'none', maxReceiveBytes: 8 * 1024 * 1024 },
    language + '/' + id,
  )
  const updates = room.makeAction<Uint8Array>('code')
  const presence = room.makeAction<Uint8Array>('cursor')
  const clients = new Map<string, number | undefined>()
  const doc = new Y.Doc()
  const source = doc.getText('code')
  const meta = doc.getMap('file')
  const awareness = new Awareness(doc)
  const cacheKey = 'playcode-room:' + language + ':' + token
  let ready = false
  let closed = false

  function sendFailed() {
    if (!closed) onIssue('Sync interrupted. Check your connection or share a snapshot.')
  }

  // The marker distinguishes an intentionally empty file from a peer still waiting for its first update.
  doc.on('update', (update: Uint8Array, origin) => {
    if (!ready && meta.get('language') === language) {
      ready = true
      onFile({
        code: source.toString(),
        bind(editor) {
          const model = editor.getModel()!
          const binding = new MonacoBinding(source, model, new Set([editor]), awareness)
          const history = new Y.UndoManager(source, { trackedOrigins: new Set([binding]) })
          // Both Monaco's keybindings and its context menu dispatch to the active model.
          // Offset-based undo would overwrite concurrent changes made by another editor.
          Object.assign(model, {
            undo: () => history.undo(),
            redo: () => history.redo(),
            canUndo: () => history.canUndo(),
            canRedo: () => history.canRedo(),
          })
        },
      })
    }
    // A partially connected mesh can still converge. Yjs emits only newly integrated changes.
    const target = [...clients.keys()].filter((peer) => peer !== origin)
    if (target.length) updates.send(update, { target }).catch(sendFailed)
  })

  if (seed !== undefined) {
    doc.transact(() => {
      meta.set('language', language)
      source.insert(0, seed.replace(/\r\n?/g, '\n'))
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
    if (!ready) return
    try {
      sessionStorage.setItem(cacheKey, base64Url(Y.encodeStateAsUpdate(doc)))
    } catch {
      // Storage is optional. Live changes still flow between connected browsers.
    }
  }
  window.addEventListener('pagehide', saveForReload)

  const sendPresence = (target?: string) =>
    presence.send(encodeAwarenessUpdate(awareness, [doc.clientID]), { target }).catch(sendFailed)
  awareness.on('update', ({ added, updated }: { added: number[]; updated: number[] }, origin: string) => {
    if (closed) return
    if (origin === 'local' && clients.size) sendPresence()
    else if (clients.has(origin)) clients.set(origin, added[0] ?? updated[0])
  })

  updates.onMessage((data, { peerId }) => {
    if (closed || !(data instanceof Uint8Array)) return
    try {
      Y.applyUpdate(doc, data, peerId)
    } catch {
      sendFailed()
    }
  })
  presence.onReceive(({ byteLength }) => byteLength <= 4096)
  presence.onMessage((data, { peerId }) => {
    if (closed || !(data instanceof Uint8Array)) return
    try {
      applyAwarenessUpdate(awareness, data, peerId)
    } catch {
      // A malformed cursor must not interrupt editing.
    }
  })
  room.onPeerJoin(({ peerId }) => {
    clients.set(peerId, undefined)
    onPeers(clients.size)
    onIssue('')
    if (ready) updates.send(Y.encodeStateAsUpdate(doc), { target: peerId }).catch(sendFailed)
    sendPresence(peerId)
  })
  room.onPeerLeave(({ peerId }) => {
    const client = clients.get(peerId)
    clients.delete(peerId)
    if (client !== undefined) removeAwarenessStates(awareness, [client], 'disconnect')
    onPeers(clients.size)
  })
  room.onError(({ code }) => {
    if (code === 'peer-connect-failed') {
      onIssue('Direct connection failed. Try a different network or a snapshot.')
    } else if (code === 'relay-failed' && !clients.size) {
      onIssue('Cannot reach the signaling relays. Retrying…')
    }
  })
  room.ready.catch(sendFailed)

  return () => {
    closed = true
    window.removeEventListener('pagehide', saveForReload)
    void room.leave().catch(sendFailed)
    doc.destroy()
    try {
      sessionStorage.removeItem(cacheKey)
    } catch {
      // Storage may be disabled.
    }
  }
}
