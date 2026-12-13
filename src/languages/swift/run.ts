import { assets, type Runner } from '../../runtime/types'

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

const run: Runner = async ({ code, write, signal }) => {
  const sdk = (Reflect.get(globalThis, 'SwiftWasm') as SwiftSDK | undefined) ?? (await loadSwift())
  signal.throwIfAborted()
  const runtime = await sdk.createRuntime()
  if (signal.aborted) return runtime.destroy()
  signal.addEventListener('abort', () => runtime.destroy())
  const result = await runtime.run(code)
  write(result.output)
  if (!result.ok) throw new Error(result.error || 'Execution failed')
}

export default run
