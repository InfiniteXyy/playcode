import { assets, type Runner } from '../../runtime/types'

const run: Runner = ({ code, write, signal }) =>
  new Promise((resolve, reject) => {
    // Blazor needs a document and patches fetch. Give it its own disposable origin.
    const frame = document.createElement('iframe')
    frame.hidden = true
    frame.sandbox.add('allow-scripts')
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow) return
      const { type, output, error } = event.data
      if (type === 'ready') frame.contentWindow?.postMessage(code, '*')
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
