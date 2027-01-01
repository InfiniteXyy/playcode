import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { useDefaultLayout } from 'react-resizable-panels'
import FileCode from '~icons/lucide/file-code-2'
import Loader from '~icons/lucide/loader-circle'
import Header from './components/header'
import type { CodeEditor } from './components/editor'
import EditorActions from './components/editor-actions'
import { Share, SharedFilePlaceholder } from './components/share'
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
import { updatePageInfo, useSharedPage } from './module/navigation'
import { useSharedFile } from './module/shared-file'
import type { SharedPage } from './module/share-links'

const Editor = lazy(() => import('./components/editor'))
const narrowScreen = matchMedia('(max-width: 799px)')

export function App() {
  const page = useSharedPage()
  const dark = usePreferences((state) => state.dark)
  const fileKey = page && 'token' in page ? page.language + '/' + page.token : page?.kind

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  return (
    <TooltipProvider delayDuration={400}>
      <Session key={fileKey} page={page} />
    </TooltipProvider>
  )
}

function Session({ page }: { page: SharedPage | null }) {
  const shared = useSharedFile(page)
  const language = useRunner((state) => getLanguage(shared.file?.language ?? page?.language ?? state.language))
  useLayoutEffect(() => {
    if (page?.kind === 'room') updatePageInfo(language.id)
  }, [page, language])

  // Reset the editor and execution on a switch, keeping the room and its document alive.
  return <Workspace key={language.id} language={language} page={page} {...shared} />
}

type WorkspaceProps = { language: Language; page: SharedPage | null } & ReturnType<typeof useSharedFile>

function Workspace({ language, page, file, connection, issue, reconnect }: WorkspaceProps) {
  const waitingForRoom = page?.kind === 'room' && !file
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
  const execution = useExecution(support)
  const { start } = execution
  const run = useCallback(
    (code: string) => {
      setExpanded((panel) => (panel === 'editor' ? null : panel))
      start(code)
    },
    [start],
  )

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
        run(editor.getValue())
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [editor, run])

  useEffect(() => {
    // An invitation can point to a different language than the room is using now.
    if (waitingForRoom) return
    language.load().then(
      ({ default: support }) => setSupport(support),
      (error) => setError(String(error)),
    )
  }, [language, waitingForRoom])

  const filename = support ? `main.${support.extension}` : ''
  const loading = <Loader aria-label="Loading editor" className="m-auto size-5 animate-spin text-muted-foreground" />

  return (
    <>
      <Header
        language={language}
        onRoomLanguageChange={file?.selectLanguage}
        ready={!!editor}
        busy={execution.busy}
        onRun={() => editor && run(editor.getValue())}
        onStop={execution.stop}
      />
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
              <div className="panel-header @container">
                <h2 className="panel-title">
                  <FileCode aria-hidden />
                  <span className="truncate">{filename}</span>
                </h2>
                <Share
                  language={language}
                  editor={editor}
                  page={page}
                  defaultOpen={waitingForRoom && page.seed !== undefined}
                  connection={connection}
                  issue={issue}
                  reconnect={reconnect}
                />
                <EditorActions
                  editor={editor}
                  live={page?.kind === 'room'}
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
              ) : page && !file ? (
                <SharedFilePlaceholder page={page} issue={issue} reconnect={reconnect} />
              ) : (
                <Suspense fallback={loading}>
                  {support ? (
                    <Editor language={language} support={support} shared={file} onRun={run} onReady={setEditor} />
                  ) : (
                    loading
                  )}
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
      <StatusBar editor={editor} error={error} page={page} connection={connection} issue={issue} />
    </>
  )
}
