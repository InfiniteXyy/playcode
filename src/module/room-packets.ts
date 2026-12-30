import { base64Url, decodeBase64Url } from './share-links'

export const maxUpdateBytes = 8 * 1024 * 1024
// Keep each encrypted MQTT publication below 48 KiB, even after base64 encoding.
const chunkBytes = 32 * 1024
const ivBytes = 12
const headerBytes = 21
const encoder = new TextEncoder()

export const packet = { hello: 1, reply: 2, update: 3, cursor: 4, ping: 5, leave: 6 } as const
export type Kind = (typeof packet)[keyof typeof packet]

export async function roomKey(topic: string, password: string) {
  // The invitation contains a random 128-bit secret. Derive a key specific to this protocol and room.
  const secret = await crypto.subtle.importKey('raw', encoder.encode(password), 'HKDF', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: encoder.encode(topic), info: encoder.encode('playcode/relay/v1') },
    secret,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export function roomPackets(key: CryptoKey, me: number) {
  const session = crypto.getRandomValues(new Uint32Array(1))[0]
  let sequence = 0
  const pending = new Map<string, { chunks: Map<number, Uint8Array>; started: number }>()

  async function* encode(kind: Kind, body: Uint8Array = new Uint8Array(), to = 0) {
    const message = ++sequence
    if (body.length > maxUpdateBytes) throw new Error('Room update too large')
    const count = Math.max(1, Math.ceil(body.length / chunkBytes))
    for (let i = 0; i < count; i++) {
      const chunk = body.subarray(i * chunkBytes, (i + 1) * chunkBytes)
      const plain = new Uint8Array(headerBytes + chunk.length)
      const header = new DataView(plain.buffer)
      header.setUint8(0, kind)
      header.setUint32(1, me)
      header.setUint32(5, session)
      header.setUint32(9, to)
      header.setUint32(13, message)
      header.setUint16(17, i)
      header.setUint16(19, count)
      plain.set(chunk, headerBytes)
      const iv = crypto.getRandomValues(new Uint8Array(ivBytes))
      const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain)
      const frame = new Uint8Array(ivBytes + ciphertext.byteLength)
      frame.set(iv)
      frame.set(new Uint8Array(ciphertext), ivBytes)
      yield base64Url(frame)
    }
  }

  async function decode(payload: string) {
    if (payload.length > 48 * 1024) return
    const frame = decodeBase64Url(payload)
    const iv = frame.subarray(0, ivBytes)
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, frame.subarray(ivBytes))
    const header = new DataView(plain)
    const kind = header.getUint8(0) as Kind
    const from = header.getUint32(1)
    const session = header.getUint32(5)
    const to = header.getUint32(9)
    const message = header.getUint32(13)
    const i = header.getUint16(17)
    const count = header.getUint16(19)
    if ((to && to !== me) || kind < packet.hello || kind > packet.leave) return
    const chunk = new Uint8Array(plain, headerBytes)
    if (i >= count || count > maxUpdateBytes / chunkBytes || chunk.length > chunkBytes) return
    if (count === 1) return { kind, from, session, body: chunk }

    // Authenticate each fragment before keeping it. Bound incomplete transfers if a sender disappears.
    const id = [from, session, message, kind, count].join('/')
    const now = Date.now()
    for (const [key, partial] of pending) if (now - partial.started > 60000) pending.delete(key)
    if (!pending.has(id) && pending.size >= 4) return
    const partial = pending.get(id) ?? { chunks: new Map<number, Uint8Array>(), started: now }
    pending.set(id, partial)
    partial.chunks.set(i, chunk)
    if (partial.chunks.size < count) return
    pending.delete(id)
    const body = new Uint8Array((count - 1) * chunkBytes + partial.chunks.get(count - 1)!.length)
    for (const [index, bytes] of partial.chunks) body.set(bytes, index * chunkBytes)
    return { kind, from, session, body }
  }

  return { session, encode, decode }
}
