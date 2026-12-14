// Also installed in the standalone compiler workers by scripts/runtimes.ts.
// Keep this function self-contained and limit it to the build's public files.
export function runtimeFetch(base: string, hashes: Record<string, string>) {
  const download = globalThis.fetch.bind(globalThis)
  const files = new Map(Object.entries(hashes).map(([path, hash]) => [new URL(path, base).href, hash]))
  let storage: Promise<Cache | undefined> | undefined

  async function open() {
    try {
      return await caches.open('playcode-runtimes-v1')
    } catch {
      // Private browsing and storage policies can disable Cache Storage.
      return undefined
    }
  }

  return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input)
    const hash = files.get(url)
    const method = init?.method ?? (input instanceof Request ? input.method : 'GET')
    if (!hash || method !== 'GET') return download(input, init)

    const cache = await (storage ??= open())
    const hit = await cache?.match(url).catch(() => undefined)
    init?.signal?.throwIfAborted()
    if (hit?.ok && hit.body && hit.headers.get('X-PlayCode-Hash') === hash) return hit

    // A stable storage key replaces the old version. Pin the network request
    // to its content so a stale CDN response can never populate the new entry.
    const response = await download(url + '?v=' + encodeURIComponent(hash.slice(0, 16)), {
      ...init,
      integrity: 'sha256-' + hash,
    })
    if (!response.ok) throw new Error(`Could not load ${url} (HTTP ${response.status})`)
    const file = await response.blob()
    if (cache) {
      const entry = new Response(file, { headers: { 'X-PlayCode-Hash': hash } })
      // A full disk must not prevent running a successfully downloaded toolchain.
      await cache.put(url, entry).catch(() => {})
    }
    return new Response(file)
  }
}
