import { reusableWorker } from './client'
import { assets } from './types'
import url from './compiler-worker.js?url'

// These toolchains expose a classic worker API via importScripts.
export function compiler(name: string, options: object, dialect?: string) {
  const config = { ...options, baseUrl: assets(name + '/') }
  return reusableWorker(() => new Worker(url), {
    script: assets(`${name}/${name}-wasm.global.js`),
    library: name + 'Wasm',
    args: dialect ? [dialect, config] : [config],
  })
}

export const clang = (language: 'c' | 'cpp') => compiler('clang', {}, language)
