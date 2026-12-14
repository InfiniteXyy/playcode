// Kotlin starts the compiler in a nested data: worker without Cache Storage.
// Only that compiler can request its static files, never the program worker.
function shareKotlinAssets(baseUrl) {
  const root = new URL('js/', baseUrl).href
  self.Worker = class extends Worker {
    constructor(url, options) {
      super(url, options)
      if (options?.name !== 'kotlin-compiler') return
      this.addEventListener('message', async (event) => {
        if (event.data?.type !== 'asset') return
        event.stopImmediatePropagation()
        const port = event.ports[0]
        try {
          const url = new URL(event.data.url).href
          if (!url.startsWith(root)) throw new Error('Invalid Kotlin asset')
          const response = await fetch(url)
          port.postMessage(await response.blob())
        } catch {
          port.postMessage(null)
        } finally {
          port.close()
        }
      })
    }
  }
}

let engine
self.onmessage = async ({ data: { code, script, library, args } }) => {
  try {
    if (!engine) {
      if (library === 'kotlinWasm') shareKotlinAssets(args[0].baseUrl)
      importScripts(script)
      engine = await self[library].createCompiler(...args)
    }
    const result = await engine.run(code)
    if (result.output) self.postMessage({ type: 'write', text: result.output })
    let error
    if (result.errors.length || result.exitCode !== 0) {
      const details = result.errors.join('\n')
      error = details && !result.output.includes(details) ? details : `Exited with code ${result.exitCode}`
    }
    self.postMessage({ type: 'done', error })
  } catch (error) {
    self.postMessage({ type: 'error', text: error.message ?? String(error) })
  }
}
