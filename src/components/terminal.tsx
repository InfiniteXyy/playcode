import { useEffect, useRef } from 'react'
import { Terminal as Xterm } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import { codeFont, usePreferences } from '@/module/preferences'

function options({ dark, fontSize } = usePreferences.getState()) {
  return {
    theme: dark
      ? { background: '#13161a', foreground: '#e1e5ed', brightRed: '#ff848c' }
      : { background: '#ffffff', foreground: '#212735', brightRed: '#b31737' },
    fontFamily: codeFont,
    fontSize: Math.max(12, fontSize - 1),
  }
}

export default function Terminal({ text }: { text: string }) {
  const container = useRef<HTMLDivElement>(null)
  const term = useRef<Xterm | null>(null)
  const written = useRef(0)
  useEffect(() => {
    const terminal = new Xterm({
      ...options(),
      lineHeight: 1.45,
      convertEol: true,
      disableStdin: true,
    })
    const fit = new FitAddon()
    terminal.loadAddon(fit)
    terminal.open(container.current!)
    fit.fit()
    term.current = terminal
    written.current = 0
    const observer = new ResizeObserver(() => fit.fit())
    observer.observe(container.current!)
    const unsubscribe = usePreferences.subscribe((settings) => {
      terminal.options = options(settings)
      fit.fit()
    })
    return () => {
      unsubscribe()
      observer.disconnect()
      terminal.dispose()
      term.current = null
    }
  }, [])

  useEffect(() => {
    term.current?.write(text.slice(written.current))
    written.current = text.length
  }, [text])

  return <div className="terminal-pane m-4 min-h-0 flex-1 overflow-hidden sm:mx-5" ref={container} />
}
