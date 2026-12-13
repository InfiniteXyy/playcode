self.onmessage = async ({ data: { code, script, library, args } }) => {
  try {
    importScripts(script)
    const engine = await self[library].createCompiler(...args)
    const result = await engine.run(code)
    if (result.output) self.postMessage({ type: 'write', text: result.output })
    if (result.errors.length || result.exitCode !== 0) {
      const details = result.errors.join('\n')
      throw new Error(details && !result.output.includes(details) ? details : `Exited with code ${result.exitCode}`)
    }
    self.postMessage({ type: 'done' })
  } catch (error) {
    self.postMessage({ type: 'error', text: error.message ?? String(error) })
  }
}
