import { LuaFactory } from 'wasmoon'
import wasm from 'wasmoon/dist/glue.wasm?url'
import { run } from '../../runtime/worker'

run(async (code, write) => {
  const lua = await new LuaFactory(wasm).createEngine()
  try {
    lua.global.set('print', (...args: unknown[]) => write(args.join('\t') + '\n'))
    await lua.doString(code)
  } finally {
    lua.global.close()
  }
})
