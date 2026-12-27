import { reusableWorker } from './client'
import { assets } from './types'

export function ftlc(language: 'c' | 'cpp') {
  return reusableWorker(() => new Worker(new URL('./ftlc-worker.ts', import.meta.url), { type: 'module' }), {
    language,
  })
}

// Kotlin exposes a classic worker API via importScripts.
export function compiler(name: string, options: object) {
  return reusableWorker(() => new Worker(assets('compiler-worker.js')), {
    script: assets(`${name}/${name}-wasm.global.js`),
    library: name + 'Wasm',
    args: [{ ...options, baseUrl: assets(name + '/') }],
  })
}
