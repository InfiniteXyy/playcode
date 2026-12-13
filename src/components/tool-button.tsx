import { useEffect, useState, type ComponentProps } from 'react'
import Copy from '~icons/lucide/copy'
import Check from '~icons/lucide/check'
import CircleX from '~icons/lucide/circle-x'
import Maximize from '~icons/lucide/maximize-2'
import Minimize from '~icons/lucide/minimize-2'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

export function ToolButton({ label, className, ...props }: ComponentProps<typeof Button> & { label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={label}
          className={cn('text-muted-foreground hover:bg-muted dark:hover:bg-muted', className)}
          {...props}
        />
      </TooltipTrigger>
      <TooltipContent sideOffset={5}>{label}</TooltipContent>
    </Tooltip>
  )
}

export function CopyButton({ label, getText, disabled }: { label: string; getText: () => string; disabled?: boolean }) {
  const [message, setMessage] = useState('')
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(''), 1800)
    return () => window.clearTimeout(timer)
  }, [message])

  async function copy() {
    try {
      await navigator.clipboard.writeText(getText())
      setMessage('Copied')
    } catch {
      setMessage('Copy failed')
    }
  }

  return (
    <ToolButton label={message || label} onClick={copy} disabled={disabled}>
      {message === 'Copied' ? (
        <Check className="text-primary" />
      ) : message ? (
        <CircleX className="text-destructive" />
      ) : (
        <Copy />
      )}
      <span className="sr-only" aria-live="polite">
        {message}
      </span>
    </ToolButton>
  )
}

export function ExpandButton({
  panel,
  expanded,
  onToggle,
}: {
  panel: string
  expanded: boolean
  onToggle: () => void
}) {
  return (
    <ToolButton label={expanded ? 'Restore panels' : `Maximize ${panel}`} onClick={onToggle}>
      {expanded ? <Minimize /> : <Maximize />}
    </ToolButton>
  )
}
