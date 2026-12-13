import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { useDefaultLayout } from 'react-resizable-panels'
import FileCode from '~icons/lucide/file-code-2'
import Loader from '~icons/lucide/loader-circle'
import Header from './components/header'
import type { CodeEditor } from './components/editor'
import EditorActions from './components/editor-actions'
import { ExpandButton } from './components/tool-button'
import Output from './components/output'
import StatusBar from './components/status-bar'
import { Button } from './components/ui/button'
import { TooltipProvider } from './components/ui/tooltip'
import { ResizablePanelGroup, ResizableHandle, ResizablePanel } from './components/ui/resizable'
import { getLanguage, type Language, type LanguageSupport } from './languages'
import { useRunner } from './module/runner'
import { useExecution } from './module/execution'
import { usePreferences } from './module/preferences'

const Editor = lazy(() => import('./components/editor'))
const narrowScreen = matchMedia('(max-width: 799px)')

export function App() {
  const language = useRunner((state) => getLanguage(state.language))
  const dark = usePreferences((state) => state.dark)

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  return (
    <TooltipProvider delayDuration={400}>
      <Workspace key={language.id} language={language} />
    </TooltipProvider>
  )
}

function Workspace({ language }: { language: Language }) {
  const [support, setSupport] = useState<LanguageSupport>()
  const [editor, setEditor] = useState<CodeEditor>()
  const [error, setError] = useState('')
  const [narrow, setNarrow] = useState(narrowScreen.matches)
  const [expanded, setExpanded] = useState<'editor' | 'terminal' | null>(null)
  const stacked = usePreferences((state) => state.stacked)
  const vertical = narrow || stacked
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({
    id: vertical ? 'playcode-stacked' : 'playcode-columns',
    onlySaveAfterUserInteractions: true,
  })
  const execution = useExecution(language.id, support)
  const { start } = execution
  const run = useCallback(() => {
    setExpanded((panel) => (panel === 'editor' ? null : panel))
    start()
  }, [start])

  useEffect(() => {
    const update = () => setNarrow(narrowScreen.matches)
    narrowScreen.addEventListener('change', update)
    return () => narrowScreen.removeEventListener('change', update)
  }, [])

  useEffect(() => setExpanded(null), [vertical])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.repeat || !editor) return
      if (event.target instanceof Element && event.target.closest('[role="dialog"], [role="alertdialog"]')) return
      if (event.key === 'Escape') setExpanded(null)
      // Monaco owns the binding while editing. Keep the shortcut available from the toolbar too.
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !editor.hasTextFocus()) {
        event.preventDefault()
        run()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [editor, run])

  useEffect(() => {
    language.load().then(
      ({ default: support }) => setSupport(support),
      (error) => setError(String(error)),
    )
  }, [language])

  const filename = support ? `main.${support.extension}` : ''
  const loading = <Loader aria-label="Loading editor" className="m-auto size-5 animate-spin text-muted-foreground" />

  return (
    <>
      <Header language={language} ready={!!editor} busy={execution.busy} onRun={run} onStop={execution.stop} />
      <main className="min-h-0 flex-1 px-2.5 sm:px-4">
        <ResizablePanelGroup
          orientation={vertical ? 'vertical' : 'horizontal'}
          defaultLayout={defaultLayout}
          onLayoutChanged={onLayoutChanged}
          disabled={!!expanded}
          className={expanded ? '[&>[data-panel]]:grow!' : undefined}
        >
          <ResizablePanel
            id="editor"
            minSize={vertical ? '24%' : '320px'}
            defaultSize="57%"
            hidden={expanded === 'terminal'}
          >
            <section className="editor panel bg-editor" aria-label="Editor">
              <div className="panel-header">
                <h2 className="panel-title">
                  <FileCode aria-hidden />
                  <span className="truncate">{filename}</span>
                </h2>
                <EditorActions
                  editor={editor}
                  filename={filename}
                  example={language.example}
                  busy={execution.busy}
                  onReset={execution.clear}
                />
                <span className="mx-1 h-4 w-px bg-input sm:mx-2" />
                <ExpandButton
                  panel="editor"
                  expanded={expanded === 'editor'}
                  onToggle={() => setExpanded(expanded ? null : 'editor')}
                />
              </div>
              {error ? (
                <div role="alert" className="m-auto space-y-3 p-5 text-center">
                  <p>
                    Unable to load {language.name}. {error}
                  </p>
                  <Button variant="outline" onClick={() => location.reload()}>
                    Reload
                  </Button>
                </div>
              ) : (
                <Suspense fallback={loading}>
                  {support ? <Editor language={language} support={support} onRun={run} onReady={setEditor} /> : loading}
                </Suspense>
              )}
            </section>
          </ResizablePanel>
          <ResizableHandle className="divider" withHandle hidden={!!expanded} aria-label="Resize panels" />
          <ResizablePanel id="terminal" minSize={vertical ? '22%' : '286px'} hidden={expanded === 'editor'}>
            <Output
              execution={execution}
              expanded={expanded === 'terminal'}
              onToggle={() => setExpanded(expanded ? null : 'terminal')}
            />
          </ResizablePanel>
        </ResizablePanelGroup>
      </main>
      <StatusBar editor={editor} error={error} />
    </>
  )
}
