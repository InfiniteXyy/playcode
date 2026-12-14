import { runtimeFetch } from './cache'
import { assets } from './types'

const root = assets('')
export const fetchRuntime = runtimeFetch(root, __RUNTIME_HASHES__)

export async function runtimeFiles(paths: string[], signal: AbortSignal) {
  const entries = await Promise.all(
    paths.map(async (path) => {
      const url = assets(path)
      const response = await fetchRuntime(url, { signal })
      return [url, await response.blob()] as const
    }),
  )
  return Object.fromEntries(entries)
}
