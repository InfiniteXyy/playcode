import { runtimeFetch } from '../../runtime/cache'
import { assets, type Runner } from '../../runtime/types'

const files = __CSHARP_HASHES__
const fetchRuntime = runtimeFetch(assets(''), files)

// Blazor passes the filename without its locale directory for satellite assemblies.
function resolveAsset(path: string) {
  const key = 'csharp/' + path
  if (Object.hasOwn(files, key)) return key
  if (path.startsWith('_framework/') && path.includes('.resources.')) {
    const suffix = path.slice('_framework'.length)
    return Object.keys(files).find((file) => file.endsWith(suffix))
  }
}

const run: Runner = ({ code, write, signal }) =>
  new Promise((resolve, reject) => {
    // Blazor needs a document and patches fetch. Give it its own disposable origin.
    const frame = document.createElement('iframe')
    frame.hidden = true
    frame.sandbox.add('allow-scripts')
    const onMessage = async (event: MessageEvent) => {
      if (event.source !== frame.contentWindow || !event.data) return
      const { type, output, error, path } = event.data
      if (type === 'ready') frame.contentWindow?.postMessage(code, '*')
      if (type === 'asset') {
        // The opaque frame can only request known, public .NET files.
        const port = event.ports[0]
        if (!port) return
        try {
          const key = typeof path === 'string' && resolveAsset(path)
          if (!key) return port.postMessage(null)
          const response = await fetchRuntime(assets(key), { signal })
          port.postMessage(await response.blob())
        } catch {
          port.postMessage(null)
        } finally {
          port.close()
        }
      }
      if (type === 'result') {
        if (output) write(output)
        if (error) reject(new Error(error))
        else resolve()
      }
    }
    window.addEventListener('message', onMessage)
    signal.addEventListener('abort', () => {
      window.removeEventListener('message', onMessage)
      frame.remove()
      reject(signal.reason)
    })
    frame.src = assets('csharp/host.html')
    document.body.append(frame)
  })

export default run
