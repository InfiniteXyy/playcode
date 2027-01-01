import Github from '~icons/devicon/github'
import Play from '~icons/lucide/play'
import Stop from '~icons/lucide/square'
import Sun from '~icons/lucide/sun'
import Moon from '~icons/lucide/moon'
import Columns from '~icons/lucide/columns-2'
import Rows from '~icons/lucide/rows-2'
import CornerDownLeft from '~icons/lucide/corner-down-left'
import logo from '@/assets/playcode.svg'
import { Button } from '@/components/ui/button'
import { ToolButton } from './tool-button'
import LanguageSelector from './language-selector'
import Settings from './settings'
import { cn } from '@/lib/utils'
import type { Language, LanguageId } from '@/languages'
import { modifier, usePreferences } from '@/module/preferences'

export function GitHubLink({ className }: { className?: string }) {
  return (
    <ToolButton label="PlayCode on GitHub" asChild className={className} size="icon-lg">
      <a href="https://github.com/InfiniteXyy/playcode" target="_blank" rel="noreferrer">
        <Github aria-hidden className="size-[21px] opacity-80 dark:invert" />
      </a>
    </ToolButton>
  )
}

function LayoutControls() {
  const stacked = usePreferences((state) => state.stacked)
  return (
    <div
      role="group"
      aria-label="Panel layout"
      className="mr-2 hidden items-center gap-px rounded-[9px] border bg-card/50 p-0.5 min-[800px]:flex"
    >
      <ToolButton
        label="Side by side"
        aria-pressed={!stacked}
        className="h-7 rounded-md aria-pressed:bg-muted aria-pressed:text-foreground"
        onClick={() => usePreferences.setState({ stacked: false })}
      >
        <Columns />
      </ToolButton>
      <ToolButton
        label="Stacked"
        aria-pressed={stacked}
        className="h-7 rounded-md aria-pressed:bg-muted aria-pressed:text-foreground"
        onClick={() => usePreferences.setState({ stacked: true })}
      >
        <Rows />
      </ToolButton>
    </div>
  )
}

type Props = {
  language: Language
  onRoomLanguageChange?: (id: LanguageId) => void
  ready: boolean
  busy: boolean
  onRun: () => void
  onStop: () => void
}

export default function Header({ language, onRoomLanguageChange, ready, busy, onRun, onStop }: Props) {
  const dark = usePreferences((state) => state.dark)

  return (
    <header className="flex h-15 shrink-0 items-center justify-between gap-1 px-2.5 max-[360px]:px-2 min-[800px]:grid min-[800px]:h-18 min-[800px]:grid-cols-[1fr_auto_1fr] min-[800px]:px-5">
      <div className="flex items-center gap-2 min-[400px]:gap-3 min-[900px]:gap-5">
        <h1 className="shrink-0 text-[21px] leading-none font-bold tracking-[-0.05em]">
          <a href={import.meta.env.BASE_URL} className="flex items-center gap-2">
            <img src={logo} alt="" className="w-7 max-[360px]:w-6 sm:w-8" />
            <span className="max-sm:sr-only">PlayCode</span>
          </a>
          <span className="sr-only">Online {language.name} Editor</span>
        </h1>
        <span className="hidden h-6 w-px bg-border sm:block" />
        <LanguageSelector current={language} onRoomLanguageChange={onRoomLanguageChange} />
      </div>
      <Button
        size="lg"
        className={cn(
          'run gap-2 px-3.5 font-semibold shadow-xs max-[360px]:gap-1.5 max-[360px]:px-2.5 sm:min-w-35 sm:px-4',
          busy && 'bg-destructive text-background hover:bg-destructive/90',
        )}
        aria-keyshortcuts={busy ? undefined : 'Control+Enter Meta+Enter'}
        disabled={!ready}
        onClick={busy ? onStop : onRun}
      >
        {busy ? <Stop className="size-3.5 [&>*]:fill-current" /> : <Play className="size-3.5 [&>*]:fill-current" />}
        {busy ? 'Stop' : 'Run'}
        {!busy && (
          <kbd
            aria-hidden
            className="ml-1 hidden items-center gap-1 rounded border border-current/10 bg-primary-foreground/10 px-1.5 py-0.5 font-sans text-[11px] leading-4 font-medium sm:flex"
          >
            {modifier} <CornerDownLeft className="size-3" />
          </kbd>
        )}
      </Button>
      <div className="flex items-center justify-end sm:gap-0.5">
        <LayoutControls />
        <ToolButton
          label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="max-[360px]:size-8"
          size="icon-lg"
          onClick={() => usePreferences.setState({ dark: !dark })}
        >
          {dark ? <Sun className="size-5" /> : <Moon className="size-[19px]" />}
        </ToolButton>
        <Settings />
        <span className="mx-2 hidden h-5 w-px bg-border sm:block" />
        <GitHubLink className="hidden sm:inline-flex" />
      </div>
    </header>
  )
}
