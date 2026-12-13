import type { Runner, WorkerMessage } from './types'

export function inWorker(create: () => Worker, options?: object): Runner {
  return ({ code, signal, write }) =>
    new Promise<void>((resolve, reject) => {
      signal.throwIfAborted()
      const worker = create()
      const cancel = () => finish(signal.reason)
      function finish(error?: unknown) {
        signal.removeEventListener('abort', cancel)
        worker.terminate()
        if (error) reject(error)
        else resolve()
      }
      signal.addEventListener('abort', cancel)
      worker.onerror = (event) => finish(new Error(event.message || 'Worker failed to load'))
      worker.onmessageerror = () => finish(new Error('Invalid worker response'))
      worker.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
        switch (data.type) {
          case 'write':
            write(data.text)
            break
          case 'error':
            finish(new Error(data.text))
            break
          case 'done':
            finish()
            break
        }
      }
      worker.postMessage({ code, ...options })
    })
}
