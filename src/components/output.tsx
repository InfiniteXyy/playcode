import { lazy, Suspense } from 'react'
import Prompt from '~icons/lucide/terminal'
import Trash from '~icons/lucide/trash'
import Loader from '~icons/lucide/loader-circle'
import Check from '~icons/lucide/circle-check'
import CircleX from '~icons/lucide/circle-x'
import { CopyButton, ExpandButton, ToolButton } from './tool-button'
import { cn } from '@/lib/utils'
import type { useExecution } from '@/module/execution'

const Terminal = lazy(() => import('./terminal'))
type Execution = ReturnType<typeof useExecution>

function EmptyOutput() {
  return (
    <div className="empty-output flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden text-muted-foreground">
      <div aria-hidden className="terminal-art relative mb-3 h-32 w-64 shrink-0 place-items-center">
        <div className="absolute h-17 w-25 -translate-x-1 -translate-y-1 -rotate-12 rounded-[10px] border border-foreground/10 bg-muted/60" />
        <div className="relative h-18 w-26 translate-x-1 translate-y-1 rotate-[5deg] overflow-hidden rounded-[10px] border border-foreground/15 bg-card shadow-lg">
          <div className="flex h-4 items-center gap-1 border-b border-foreground/10 bg-foreground/5 pl-2">
            <span className="size-1 rounded-full bg-muted-foreground/60" />
            <span className="size-1 rounded-full bg-muted-foreground/40" />
            <span className="size-1 rounded-full bg-muted-foreground/25" />
          </div>
          <Prompt className="mt-3 ml-3 size-6 text-primary" />
        </div>
      </div>
      <p className="px-2 text-center text-[13px] sm:text-sm">Run your code to see the output</p>
    </div>
  )
}

function RunStatus({ execution }: { execution: Execution }) {
  const { status, busy, duration } = execution
  const failed = status && !busy && status !== 'Done' && status !== 'Stopped'
  const Icon = busy ? Loader : failed ? CircleX : Check
  return (
    <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
      <span
        role="status"
        className={cn(
          'flex min-w-0 items-center gap-1.5',
          failed && 'text-destructive',
          status === 'Done' && 'text-primary',
        )}
      >
        {status && status !== 'Stopped' && <Icon className={cn('size-3.5 shrink-0', busy && 'animate-spin')} />}
        <span className="truncate">{status}</span>
      </span>
      {status && !busy && (
        <span className="duration tabular-nums">
          {duration < 1000 ? `${duration} ms` : `${(duration / 1000).toFixed(2)} s`}
        </span>
      )}
    </div>
  )
}

type Props = { execution: Execution; expanded: boolean; onToggle: () => void }

export default function Output({ execution, expanded, onToggle }: Props) {
  const { id, text, status, busy, clear } = execution

  return (
    <section className="output panel bg-terminal" aria-label="Output">
      <div className="panel-header">
        <h2 className="panel-title mr-2 shrink-0">
          <Prompt aria-hidden />
          Terminal
        </h2>
        <RunStatus execution={execution} />
        <div className="ml-auto flex items-center sm:gap-1">
          <CopyButton
            key={id}
            label="Copy output"
            disabled={!text}
            getText={() => text.replace(/\x1b\[[\d;]*m/g, '')}
          />
          <ToolButton label="Clear terminal" disabled={!status || busy} onClick={clear}>
            <Trash />
          </ToolButton>
          <span className="mx-1 h-4 w-px bg-input sm:mx-2" />
          <ExpandButton panel="terminal" expanded={expanded} onToggle={onToggle} />
        </div>
      </div>
      {text ? (
        <Suspense fallback={<p className="p-4 text-muted-foreground">Loading terminal…</p>}>
          <Terminal key={id} text={text} />
        </Suspense>
      ) : !status ? (
        <EmptyOutput />
      ) : busy ? (
        <span aria-hidden className="m-5 h-5 w-2 animate-pulse bg-primary/75" />
      ) : status === 'Done' ? (
        <p className="m-auto px-4 text-center text-sm text-muted-foreground">Program finished without output</p>
      ) : null}
    </section>
  )
}
