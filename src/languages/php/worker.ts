import { loadPHPRuntime, PHP } from '@php-wasm/universal'
import { assets } from '../../runtime/types'
import { run } from '../../runtime/worker'

run(async (code, write) => {
  const variant = 'Suspending' in WebAssembly ? 'jspi' : 'asyncify'
  const loader = await import(/* @vite-ignore */ assets(`php/${variant}/php_8_5.js`))
  const php = new PHP(await loadPHPRuntime(loader))
  const result = await php.run({ code })
  write(result.text + result.errors)
  if (result.exitCode) throw new Error(`Exited with code ${result.exitCode}`)
})
