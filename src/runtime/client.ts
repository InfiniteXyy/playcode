import { reusable } from './reusable'
import type { RunContext, Runner, WorkerMessage } from './types'

function runWorker(worker: Worker, { code, signal, write }: RunContext, options?: object) {
  return new Promise<string | undefined>((resolve, reject) => {
    signal.throwIfAborted()
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    worker.onerror = (event) => reject(new Error(event.message || 'Worker failed to load'))
    worker.onmessageerror = () => reject(new Error('Invalid worker response'))
    worker.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
      switch (data.type) {
        case 'write':
          write(data.text)
          break
        case 'error':
          reject(new Error(data.text))
          break
        case 'done':
          resolve(data.error)
          break
      }
    }
    worker.postMessage({ code, ...options })
  }).finally(() => {
    worker.onmessage = worker.onerror = worker.onmessageerror = null
  })
}

export function reusableWorker(create: () => Worker, options?: object): Runner {
  return reusable(
    create,
    (worker, context) => runWorker(worker, context, options),
    (worker) => worker.terminate(),
  )
}

export function inWorker(create: () => Worker): Runner {
  return async (context) => {
    const worker = create()
    try {
      const error = await runWorker(worker, context)
      if (error) throw new Error(error)
    } finally {
      worker.terminate()
    }
  }
}
