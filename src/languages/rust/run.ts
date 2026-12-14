import { reusable } from '../../runtime/reusable'
import { assets, type RunContext } from '../../runtime/types'

function createWorker() {
  const worker = new Worker(assets('rust/worker.iife.js'))
  worker.postMessage({ type: 'init', toolchain: { baseUrl: assets('rust/'), gzipped: true } })
  return worker
}

function execute(worker: Worker, { code, signal, write }: RunContext) {
  return new Promise<void | string>((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    worker.onerror = (event) => reject(new Error(event.message))
    worker.onmessage = ({ data }) => {
      if (data.type === 'result') {
        write(data.stdout + data.stderr)
        if (data.exitCode) resolve(data.trap || `Exited with code ${data.exitCode}`)
        else resolve()
      } else if (data.type === 'error' || data.type === 'run-error') {
        reject(new Error(data.message))
      }
    }
    worker.postMessage({ type: 'run', id: 1, code })
  }).finally(() => {
    worker.onmessage = worker.onerror = null
  })
}

export default function rust() {
  return reusable(createWorker, execute, (worker) => worker.terminate())
}
