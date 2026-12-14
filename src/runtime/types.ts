export interface RunContext {
  code: string
  signal: AbortSignal
  write: (text: string) => void
}

export interface Runner {
  (context: RunContext): void | Promise<void>
  dispose?(): void
}

export type WorkerMessage =
  { type: 'write'; text: string } | { type: 'done'; error?: string } | { type: 'error'; text: string }

export function assets(path: string) {
  return new URL(`${import.meta.env.BASE_URL}runtimes/${path}`, location.origin).href
}
