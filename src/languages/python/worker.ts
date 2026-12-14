import { run } from '../../runtime/worker'
import { fetchRuntime } from '../../runtime/files'
import { assets } from '../../runtime/types'
import { version } from 'pyodide/package.json'

run(async (code, write) => {
  const indexURL = assets('python/')
  const { loadPyodide }: typeof import('pyodide') = await import(/* @vite-ignore */ indexURL + 'pyodide.mjs')
  const originalFetch = self.fetch
  self.fetch = fetchRuntime
  const py = await loadPyodide({
    indexURL,
    packageBaseUrl: `https://cdn.jsdelivr.net/pyodide/v${version}/full/`,
    stdout: (text) => write(text + '\n'),
    stderr: (text) => write(text + '\n'),
  }).finally(() => {
    self.fetch = originalFetch
  })
  await py.loadPackagesFromImports(code)
  await py.runPythonAsync(code)
})
