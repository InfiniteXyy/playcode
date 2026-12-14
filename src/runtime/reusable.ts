import type { RunContext, Runner } from './types'

// The workspace runs one job at a time. Keep only its toolchain warm. Each
// invocation still runs new code with its own output and cancellation signal.
export function reusable<T extends object>(
  create: (signal: AbortSignal) => T | Promise<T>,
  execute: (runtime: T, context: RunContext) => Promise<void | string>,
  destroy: (runtime: T) => void,
): Runner {
  let runtime: T | undefined
  function dispose() {
    if (runtime) destroy(runtime)
    runtime = undefined
  }

  const run: Runner = async (context) => {
    const { signal } = context
    if (!runtime) {
      const loaded = await create(signal)
      if (signal.aborted) return destroy(loaded)
      runtime = loaded
    }

    // A stopped job or broken runtime needs a fresh instance. Normal program
    // diagnostics are returned separately so editing and retrying stays fast.
    signal.addEventListener('abort', dispose)
    let error
    try {
      error = await execute(runtime, context)
    } catch (cause) {
      if (!signal.aborted) dispose()
      throw cause
    } finally {
      signal.removeEventListener('abort', dispose)
    }
    if (error) throw new Error(error)
  }
  run.dispose = dispose
  return run
}
