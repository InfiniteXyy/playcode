import { useCallback, useEffect, useRef, useState } from 'react'
import type { LanguageSupport } from '../languages'
import { languages, type LanguageId } from '../languages/metadata'
import type { Runner } from '../runtime/types'
import { useRunner } from './runner'

const initial = { id: 0, text: '', status: '', duration: 0 }
const outputLimit = 100_000

export function useExecution(id: LanguageId, support?: LanguageSupport) {
  const [result, setResult] = useState(initial)
  const active = useRef<AbortController | null>(null)
  const runner = useRef<Runner | null>(null)
  const started = useRef(0)
  const stop = useCallback((status = 'Stopped') => {
    const job = active.current
    if (!job) return
    active.current = null
    job.abort()
    const duration = Math.round(performance.now() - started.current)
    setResult((previous) => ({ ...previous, status, duration }))
  }, [])

  useEffect(
    () => () => {
      active.current?.abort()
      active.current = null
      runner.current?.dispose?.()
      runner.current = null
    },
    [],
  )

  const start = useCallback(async () => {
    if (active.current || !support) return
    const code = useRunner.getState().codeMap[id] ?? languages[id].example
    const job = new AbortController()
    const { signal } = job
    active.current = job
    started.current = performance.now()
    setResult((previous) => ({ ...initial, id: previous.id + 1, status: 'Running' }))
    const timeout = window.setTimeout(() => stop('Timed out'), 120_000)
    signal.addEventListener('abort', () => clearTimeout(timeout))
    let size = 0
    const write = (text: string) => {
      if (signal.aborted || !text) return
      const part = text.slice(0, outputLimit - size)
      size += part.length
      setResult((previous) => ({ ...previous, text: previous.text + part }))
      if (size === outputLimit) stop('Output limit reached')
    }
    try {
      const run = runner.current ?? (await support.loadRunner())
      signal.throwIfAborted()
      runner.current = run
      await run({ code, signal, write })
      if (!signal.aborted) stop('Done')
    } catch (error) {
      if (signal.aborted) return
      write(`\n\x1b[91m${error instanceof Error ? error.message : String(error)}\x1b[0m\n`)
      if (!signal.aborted) stop('Error')
    }
  }, [id, support, stop])

  function clear() {
    if (!active.current) setResult(initial)
  }

  return { ...result, busy: result.status === 'Running', start, stop: () => stop(), clear }
}
