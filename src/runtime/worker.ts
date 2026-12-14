import type { WorkerMessage } from './types'

type Program = (code: string, write: (text: string) => void) => Promise<void | string>

export function run(program: Program) {
  const send = (message: WorkerMessage) => self.postMessage(message)
  self.onmessage = async ({ data: { code } }) => {
    try {
      const error = await program(code, (text) => send({ type: 'write', text }))
      send({ type: 'done', error: error || undefined })
    } catch (error) {
      send({ type: 'error', text: error instanceof Error ? error.message : String(error) })
    }
  }
}
