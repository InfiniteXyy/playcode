import { reusable } from '../../runtime/reusable'
import { assets } from '../../runtime/types'

interface SwiftSDK {
  createRuntime(): Promise<{
    destroy(): void
    run(code: string): Promise<{ ok: boolean; output: string; error: string }>
  }>
}

function loadSwift() {
  return new Promise<SwiftSDK>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = assets('swift/dist/swift-wasm.iife.js')
    script.onload = () => {
      script.remove()
      resolve(Reflect.get(globalThis, 'SwiftWasm'))
    }
    script.onerror = () => {
      script.remove()
      reject(new Error('Could not load the Swift toolchain'))
    }
    document.head.append(script)
  })
}

async function createRuntime(signal: AbortSignal) {
  const sdk = (Reflect.get(globalThis, 'SwiftWasm') as SwiftSDK | undefined) ?? (await loadSwift())
  signal.throwIfAborted()
  return sdk.createRuntime()
}

export default function swift() {
  return reusable(
    createRuntime,
    async (runtime, { code, write }) => {
      const result = await runtime.run(code)
      write(result.output)
      if (!result.ok) return result.error || 'Execution failed'
    },
    (runtime) => runtime.destroy(),
  )
}
