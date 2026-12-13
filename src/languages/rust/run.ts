import { assets, type Runner } from '../../runtime/types'

const run: Runner = ({ code, signal, write }) =>
  new Promise((resolve, reject) => {
    const worker = new Worker(assets('rust/worker.iife.js'))
    signal.addEventListener('abort', () => {
      worker.terminate()
      reject(signal.reason)
    })
    worker.onerror = (event) => reject(new Error(event.message))
    worker.onmessage = ({ data }) => {
      if (data.type === 'result') {
        write(data.stdout + data.stderr)
        if (data.exitCode) reject(new Error(data.trap || `Exited with code ${data.exitCode}`))
        else resolve()
      } else if (data.type === 'error' || data.type === 'run-error') {
        reject(new Error(data.message))
      }
    }
    worker.postMessage({ type: 'init', toolchain: { baseUrl: assets('rust/'), gzipped: true } })
    worker.postMessage({ type: 'run', id: 1, code })
  })

export default run
