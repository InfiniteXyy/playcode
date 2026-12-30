import type { LanguageId } from '../languages'
import { languagePath } from '../site'

export type RoomLink = { kind: 'room'; language: LanguageId; token: string; seed?: string }
export type SharedPage =
  RoomLink | { kind: 'snapshot'; language: LanguageId; token: string } | { kind: 'invalid'; language: LanguageId }

const maxLinkLength = 16_384
const maxSourceBytes = 256 * 1024

export const roomsAvailable = window.isSecureContext && !!window.crypto?.subtle && !!window.WebSocket
export const roomRequirements = 'Live rooms need HTTPS or localhost, WebSocket and Web Crypto.'

function urlFor(language: LanguageId, fragment: string) {
  const url = new URL(import.meta.env.BASE_URL + languagePath(language), location.origin)
  url.hash = fragment
  return url.href
}

export function roomUrl(language: LanguageId, token: string) {
  return urlFor(language, 'room=' + token)
}

export function newRoomUrl(language: LanguageId) {
  // Only the public room ID is used for discovery. The second value stays in the invitation.
  const random = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')
  return roomUrl(language, random() + '.' + random())
}

export function parseShare(language: LanguageId, hash: string): SharedPage | null {
  if (!/^#(?:room|snippet)(?:=|$)/.test(hash)) return null
  if (hash.length <= maxLinkLength) {
    if (/^#room=[a-f0-9]{32}\.[a-f0-9]{32}$/.test(hash)) {
      return { kind: 'room', language, token: hash.slice('#room='.length) }
    }
    if (/^#snippet=1\.[\w-]+$/.test(hash)) {
      return { kind: 'snapshot', language, token: hash.slice('#snippet=1.'.length) }
    }
  }
  return { kind: 'invalid', language }
}

export function base64Url(bytes: Uint8Array) {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  }
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

export function decodeBase64Url(token: string) {
  return Uint8Array.from(atob(token.replaceAll('-', '+').replaceAll('_', '/')), (char) => char.charCodeAt(0))
}

export async function snapshotUrl(language: LanguageId, code: string) {
  const source = new Blob([code])
  if (source.size > maxSourceBytes) return null
  const stream = source.stream().pipeThrough(new CompressionStream('deflate'))
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer())
  const url = urlFor(language, 'snippet=1.' + base64Url(bytes))
  return url.length <= maxLinkLength ? url : null
}

export async function readSnapshot(token: string) {
  const stream = new Blob([decodeBase64Url(token)]).stream().pipeThrough(new DecompressionStream('deflate'))
  // Bound decompression as we read. A short, untrusted URL can expand into a very large file.
  const reader = stream.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
  let size = 0
  let code = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return code + decoder.decode()
    size += value.byteLength
    if (size > maxSourceBytes) {
      await reader.cancel()
      throw new Error('Snapshot too large')
    }
    code += decoder.decode(value, { stream: true })
  }
}
