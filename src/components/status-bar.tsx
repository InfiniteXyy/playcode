import { useEffect, useState } from 'react'
import Keyboard from '~icons/lucide/keyboard'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { useRunner } from '@/module/runner'
import { modifier } from '@/module/preferences'
import { GitHubLink } from './header'
import type { CodeEditor } from './editor'

const shortcuts = [
  ['Run code', modifier, 'Enter'],
  ['Suggestions', 'Ctrl', 'Space'],
  ['Accept suggestion', 'Tab'],
  ['Find', modifier, 'F'],
  ['Undo', modifier, 'Z'],
  ['Restore panels', 'Esc'],
]

function Shortcuts() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" aria-label="Keyboard shortcuts" size="sm" className="gap-2 text-xs">
          <Keyboard className="size-[17px]" />
          <span className="hidden sm:inline">Shortcuts</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={10}
        aria-label="Keyboard shortcuts"
        className="gap-3 rounded-xl p-4 shadow-xl"
      >
        <h2 className="border-b pb-3 font-semibold">Keyboard shortcuts</h2>
        {shortcuts.map(([label, ...keys]) => (
          <div key={label} className="flex items-center gap-1.5">
            <span className="mr-auto">{label}</span>
            {keys.map((key) => (
              <kbd className="rounded border bg-muted/60 px-1.5 py-0.5 font-sans text-xs font-medium" key={key}>
                {key}
              </kbd>
            ))}
          </div>
        ))}
      </PopoverContent>
    </Popover>
  )
}

export default function StatusBar({ editor, error }: { editor?: CodeEditor; error: string }) {
  const [cursor, setCursor] = useState({ lineNumber: 1, column: 1 })
  const saved = useRunner((state) => state.codeMap[state.language] !== undefined)
  useEffect(() => {
    if (!editor) return
    const listener = editor.onDidChangeCursorPosition(({ position }) => setCursor(position))
    return () => listener.dispose()
  }, [editor])
  const options = editor?.getModel()?.getOptions()
  return (
    <footer className="flex h-10 shrink-0 items-center gap-3 pr-2 pl-4 text-xs font-medium text-muted-foreground sm:gap-5 sm:pr-3 sm:pl-6">
      <span className="mr-auto flex items-center gap-2">
        <span
          className={`size-1.5 rounded-full ${error ? 'bg-destructive' : editor ? 'bg-primary' : 'bg-muted-foreground'}`}
        />
        {error ? 'Unavailable' : !editor ? 'Loading' : saved ? 'Saved locally' : 'Ready'}
      </span>
      {options && (
        <>
          <span className="tabular-nums">
            Ln {cursor.lineNumber}, Col {cursor.column}
          </span>
          <span className="hidden sm:inline">
            {options.insertSpaces ? 'Spaces' : 'Tab size'}: {options.tabSize}
          </span>
          <span className="hidden sm:inline">UTF-8</span>
        </>
      )}
      <span className="h-3.5 w-px bg-border sm:-mr-3" />
      <Shortcuts />
      <GitHubLink className="size-7 sm:hidden [&_svg]:size-4" />
    </footer>
  )
}
