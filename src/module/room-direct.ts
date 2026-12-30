import { getRelaySockets, joinRoom } from 'trystero'
import * as Y from 'yjs'
import { applyAwarenessUpdate, encodeAwarenessUpdate, type Awareness } from 'y-protocols/awareness'
import { maxUpdateBytes } from './room-packets'

export function connectDirect(
  name: string,
  password: string,
  doc: Y.Doc,
  awareness: Awareness,
  changed: () => void,
  lost: () => void,
) {
  const room = joinRoom(
    { appId: 'InfiniteXyy/playcode/v1', password, identity: 'none', maxReceiveBytes: maxUpdateBytes },
    name,
  )
  const updates = room.makeAction<Uint8Array>('code')
  const presence = room.makeAction<Uint8Array>('cursor')
  const peers = new Map<string, number | undefined>()
  let closed = false

  function drop(peerId: string) {
    if (closed || !peers.delete(peerId)) return
    changed()
    lost()
  }

  function sendCursor(target?: string) {
    if (!peers.size) return
    const cursor = encodeAwarenessUpdate(awareness, [doc.clientID])
    presence.send(cursor, { target, metadata: doc.clientID }).catch(() => {
      if (!closed) lost()
    })
  }

  function sendUpdate(update: Uint8Array, origin: unknown) {
    const target = [...peers.keys()].filter((peer) => peer !== origin)
    if (!target.length) return
    updates.send(update, { target, metadata: doc.clientID }).catch(() => {
      if (!closed) lost()
    })
  }

  // The same editor can appear through multiple brokers and RTC. Identify it by its Yjs client ID.
  function identify(peerId: string, client: unknown) {
    if (typeof client !== 'number' || peers.get(peerId) === client) return
    peers.set(peerId, client)
    changed()
  }

  updates.onMessage((data, { peerId, metadata }) => {
    if (closed || !(data instanceof Uint8Array)) return
    try {
      identify(peerId, metadata)
      Y.applyUpdate(doc, data, peerId)
    } catch {
      lost()
    }
  })
  presence.onReceive(({ byteLength }) => byteLength <= 4096)
  presence.onMessage((data, { peerId, metadata }) => {
    if (closed || !(data instanceof Uint8Array)) return
    try {
      identify(peerId, metadata)
      applyAwarenessUpdate(awareness, data, peerId)
    } catch {
      // Ignore malformed cursors.
    }
  })
  room.onPeerJoin(({ peerId }) => {
    const connection = room.getPeers()[peerId]?.connection
    function start() {
      if (closed || peers.has(peerId)) return
      peers.set(peerId, undefined)
      changed()
      if (doc.getMap('file').has('language')) {
        updates.send(Y.encodeStateAsUpdate(doc), { target: peerId, metadata: doc.clientID }).catch(() => drop(peerId))
      }
      sendCursor(peerId)
    }
    // ICE can recover during the grace period. Use the relay as soon as the data channel stalls.
    connection?.addEventListener('connectionstatechange', () => {
      if (connection.connectionState === 'connected') start()
      else drop(peerId)
    })
    start()
  })
  room.onPeerLeave(({ peerId }) => drop(peerId))
  room.ready.catch(() => {
    if (!closed) lost()
  })

  return {
    peers,
    canDiscover: () => Object.values(getRelaySockets()).some((socket) => socket.readyState === WebSocket.OPEN),
    sendUpdate,
    sendCursor,
    close() {
      closed = true
      peers.clear()
      void room.leave().catch(() => {})
    },
  }
}
