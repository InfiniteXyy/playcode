import { loadPHPRuntime, PHP } from '@php-wasm/universal'
import { fetchRuntime } from '../../runtime/files'
import { assets } from '../../runtime/types'
import { run } from '../../runtime/worker'

let compiled: WebAssembly.Module

run(async (code, write) => {
  const variant = 'Suspending' in WebAssembly ? 'jspi' : 'asyncify'
  const loader = await import(/* @vite-ignore */ assets(`php/${variant}/php_8_5.js`))
  // Only the compiled code is shared. Give every run its own memory and filesystem.
  compiled ??= await WebAssembly.compileStreaming(fetchRuntime(loader.dependencyFilename))
  const id = await loadPHPRuntime(loader, {
    instantiateWasm(imports, receive) {
      receive(new WebAssembly.Instance(compiled, imports), compiled)
    },
  })
  const php = new PHP(id)
  try {
    const result = await php.run({ code })
    write(result.text + result.errors)
    if (result.exitCode) return `Exited with code ${result.exitCode}`
  } finally {
    php.exit()
  }
})
