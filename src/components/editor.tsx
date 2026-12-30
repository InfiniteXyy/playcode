import { useEffect, useRef } from 'react'
import * as monaco from 'monaco-editor/editor'
import 'monaco-editor/features/register.all'
import 'monaco-editor/editor/browser/coreCommands'
import 'monaco-editor/editor/contrib/find/browser/findController'
import 'monaco-editor/editor/contrib/suggest/browser/suggestController'
import 'monaco-editor/editor/contrib/gotoSymbol/browser/goToCommands'
import 'monaco-editor/editor/contrib/dropOrPasteInto/browser/copyPasteContribution'
import type { Language, LanguageSupport } from '../languages'
import { useRunner } from '../module/runner'
import { completions } from '../module/completions'
import { editorOptions } from '../module/editor-theme'
import { usePreferences } from '../module/preferences'
import type { SharedFile } from '../module/shared-file'

const environment: monaco.Environment = {
  async getWorker(_, label) {
    const { default: Worker } =
      label === 'javascript' || label === 'typescript'
        ? await import('monaco-editor/languages/features/typescript/ts.worker?worker')
        : await import('monaco-editor/editor/editor.worker?worker')
    return new Worker()
  },
}
Object.assign(globalThis, { MonacoEnvironment: environment })

export type CodeEditor = monaco.editor.IStandaloneCodeEditor

type Props = {
  language: Language
  support: LanguageSupport
  shared?: SharedFile
  onRun: (code: string) => void
  onReady: (editor: CodeEditor) => void
}

export default function Editor({ language, support, shared, onRun, onReady }: Props) {
  const container = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const { id } = language
    const initial = shared?.code ?? useRunner.getState().codeMap[id] ?? language.example
    const model = monaco.editor.createModel(initial, id, monaco.Uri.file(`/${id}/main.${support.extension}`))
    if (shared?.bind) model.setEOL(monaco.editor.EndOfLineSequence.LF)
    const editor = monaco.editor.create(container.current!, {
      model,
      automaticLayout: true,
      ariaLabel: `${language.name} editor`,
      ...editorOptions(),
      padding: { top: 18, bottom: 16 },
      minimap: { enabled: false },
      scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10, useShadows: false },
      renderLineHighlight: 'all',
      renderWhitespace: 'selection',
      overviewRulerBorder: false,
      hideCursorInOverviewRuler: true,
      lineDecorationsWidth: matchMedia('(max-width: 639px)').matches ? 10 : 18,
      scrollBeyondLastLine: false,
      lineNumbersMinChars: 3,
      fixedOverflowWidgets: true,
      tabSize: 2,
      quickSuggestions: { other: true, strings: false, comments: false },
      suggestOnTriggerCharacters: true,
      parameterHints: { enabled: true },
      wordBasedSuggestions: 'currentDocument',
      snippetSuggestions: 'top',
      suggest: { showSnippets: true, preview: true },
    })
    const change = shared
      ? undefined
      : model.onDidChangeContent(() => useRunner.getState().setCode(id, model.getValue()))
    shared?.bind?.(editor)
    const provider = completions(model, support)
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => onRun(editor.getValue()))
    const unsubscribe = usePreferences.subscribe((settings) => editor.updateOptions(editorOptions(settings)))
    document.fonts.ready.then(() => monaco.editor.remeasureFonts())
    onReady(editor)
    return () => {
      unsubscribe()
      change?.dispose()
      provider.dispose()
      editor.dispose()
      model.dispose()
    }
  }, [language, support, shared, onRun, onReady])
  return <div className="source min-h-0 flex-1 overflow-hidden" ref={container} />
}
