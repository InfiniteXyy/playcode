import { connect, type MqttClient } from 'mqtt'
import { packet, roomPackets, type Kind } from './room-packets'

// Use a second provider on standard TLS port 443 for networks blocking custom ports.
const tbmq = 'wss://demo.tbmq.io/mqtt'
const defaults = 'wss://broker.emqx.io:8084/mqtt,' + tbmq
export const brokers = ((import.meta.env.VITE_ROOM_BROKERS as string | undefined) ?? defaults)
  .split(',')
  .map((url) => url.trim())
  .filter((url) => url.startsWith('wss://'))

type Peer = { session: number; seen: number }
export type Relay = {
  peers: Map<number, Peer>
  connected: boolean
  send: (kind: Kind, body?: Uint8Array, to?: number) => void
  reconnect: () => void
  probe: () => void
  close: () => void
}

type Events = {
  opened: (relay: Relay) => void
  changed: () => void
  lost: () => void
  fingerprint: () => Promise<Uint8Array>
  receive: (relay: Relay, from: number, kind: Kind, body: Uint8Array) => void
}

export function createRelay(url: string, topic: string, key: CryptoKey, me: number, events: Events): Relay {
  let client: MqttClient | undefined
  let timer: number | undefined
  let heartbeat: number | undefined
  let echoTimeout: number | undefined
  let generation = 0
  let failures = 0
  let closed = false
  const sending = new Set<Promise<void>>()

  const relay: Relay = {
    peers: new Map(),
    connected: false,
    send: () => {},
    reconnect,
    probe() {
      if (closed || echoTimeout !== undefined) return
      if (!client) return reconnect()
      if (!relay.connected) return
      // MQTT 3.1.1 echoes our own publication. Test the entire subscription, even if the
      // device still reports "online" and its old TCP socket hasn't closed after a handoff.
      const attempt = generation
      void events.fingerprint().then((value) => {
        if (attempt === generation) relay.send(packet.ping, value)
      })
      echoTimeout = window.setTimeout(reconnect, 5500)
    },
    close() {
      closed = true
      if (!sending.size || !relay.connected) return reset()
      // Let the last edit finish encryption and reach the broker on an explicit leave.
      // A broken socket must never keep a closed room alive indefinitely.
      clearTimers()
      const attempt = generation
      timer = window.setTimeout(reset, 1500)
      void Promise.all(sending).then(() => {
        if (attempt === generation) reset()
      })
    },
  }

  function clearTimers() {
    window.clearTimeout(timer)
    window.clearInterval(heartbeat)
    window.clearTimeout(echoTimeout)
    echoTimeout = undefined
  }

  function reset() {
    generation++
    clearTimers()
    const lostPeers = relay.peers.size > 0
    relay.connected = false
    relay.peers.clear()
    client?.end(true)
    client = undefined
    events.changed()
    if (lostPeers && !closed) events.lost()
  }

  function retry() {
    reset()
    const delay = Math.min(30000, 1000 * 2 ** failures++) + Math.random() * 500
    if (!closed && navigator.onLine) timer = window.setTimeout(reconnect, delay)
  }

  function reconnect() {
    if (closed) return
    reset()
    if (!navigator.onLine) return
    const attempt = generation
    open(attempt).catch(() => {
      if (attempt === generation) retry()
    })
  }

  async function open(attempt: number) {
    const codec = roomPackets(key, me)
    const { value: will } = await codec.encode(packet.leave).next()
    if (attempt !== generation || !will) return
    const socket = connect(url, {
      username: url === tbmq ? 'demo' : undefined,
      clean: true,
      queueQoSZero: false,
      reconnectPeriod: 0,
      connectTimeout: 10000,
      keepalive: 12,
      timerVariant: 'native',
      will: { topic, payload: will, retain: false, qos: 0 },
    })
    client = socket
    timer = window.setTimeout(retry, 14000)
    socket.on('close', () => {
      if (attempt === generation) retry()
    })
    socket.on('connect', () => {
      if (attempt !== generation) return
      socket.subscribe(topic, { qos: 1 }, (error, granted) => {
        if (attempt !== generation) return
        if (error || !granted?.length || granted[0].qos > 1) return retry()
        window.clearTimeout(timer)
        failures = 0
        relay.connected = true
        heartbeat = window.setInterval(() => {
          for (const [id, peer] of relay.peers) {
            if (Date.now() - peer.seen > 23000) {
              relay.peers.delete(id)
              events.changed()
            }
          }
          relay.probe()
        }, 8000)
        events.opened(relay)
        events.changed()
      })
    })

    async function publish(kind: Kind, body?: Uint8Array, to?: number) {
      if (!relay.connected || attempt !== generation) return
      const reliable = kind === packet.update || kind === packet.hello || kind === packet.reply
      const receipts: Promise<unknown>[] = []
      for await (const frame of codec.encode(kind, body, to)) {
        if (attempt !== generation) return
        if (!closed && kind === packet.update && !to) echoTimeout ??= window.setTimeout(reconnect, 5500)
        const receipt = socket.publishAsync(topic, frame, { qos: reliable ? 1 : 0, retain: false })
        receipts.push(receipt.catch(failed))
      }
      await Promise.all(receipts)
    }
    function failed() {
      if (attempt === generation) retry()
    }
    relay.send = (kind, body, to) => {
      if (closed) return
      const job = publish(kind, body, to).catch(failed)
      sending.add(job)
      void job.then(() => sending.delete(job))
    }

    socket.on('message', async (name, data, message) => {
      if (closed || name !== topic || message.retain || data.length > 48 * 1024 || attempt !== generation) return
      try {
        const frame = await codec.decode(data.toString())
        if (closed || !frame || attempt !== generation) return
        const { from, kind, body, session } = frame
        if (from === me) {
          if ((kind === packet.ping || kind === packet.update) && session === codec.session) {
            window.clearTimeout(echoTimeout)
            echoTimeout = undefined
          }
          return
        }
        const previous = relay.peers.get(from)
        if (kind === packet.leave) {
          // An old connection's last will can arrive after its replacement has joined.
          if (previous?.session === session) {
            relay.peers.delete(from)
            events.changed()
          }
          return
        }
        relay.peers.set(from, { session, seen: Date.now() })
        if (previous?.session !== session) events.changed()
        if (kind === packet.ping && previous?.session === session) {
          const local = await events.fingerprint()
          if (attempt !== generation || (local.length === body.length && local.every((b, i) => b === body[i]))) return
        }
        events.receive(relay, from, kind, body)
      } catch {
        // Public topics can receive arbitrary bytes. Only authenticated room messages are usable.
      }
    })
  }

  reconnect()
  return relay
}
