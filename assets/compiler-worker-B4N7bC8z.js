let engine
self.onmessage = async ({ data: { code, script, library, args } }) => {
  try {
    if (!engine) {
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
