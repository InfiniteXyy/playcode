import { languages, type editor } from 'monaco-editor/editor'
import type { LanguageSupport } from '../languages'

const { Keyword, Snippet, Method, Text } = languages.CompletionItemKind

// Monaco skips its word fallback when another provider returns suggestions.
// Bound lookup to nearby lines so large pasted programs stay responsive.
function nearbyWords(model: editor.ITextModel, line: number, word: string, reserved: Set<string>) {
  const found = new Set<string>()
  for (let i = Math.max(1, line - 150); i <= Math.min(model.getLineCount(), line + 150); i++) {
    const text = model.getLineContent(i)
    if (text.length > 4000) continue
    for (const label of text.match(/[\p{L}_$][\p{L}\p{N}_$]*/gu) ?? []) {
      if (label !== word && !reserved.has(label) && label.startsWith(word)) found.add(label)
    }
  }
  return [...found]
}

export function completions(model: editor.ITextModel, support: LanguageSupport) {
  const snippets = Object.entries(support.snippets ?? {})
  const keywords = support.keywords?.split(/\s+/).filter((word) => !Object.hasOwn(support.snippets ?? {}, word)) ?? []
  const reserved = new Set([...keywords, ...Object.keys(support.snippets ?? {})])
  const members = support.members ?? {}

  return languages.registerCompletionItemProvider(model.getLanguageId(), {
    triggerCharacters: [...new Set(Object.keys(members).map((key) => key.slice(-1)))],
    provideCompletionItems(document, position) {
      if (model !== document) return
      const { startColumn, word } = document.getWordUntilPosition(position)
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn,
        endColumn: position.column,
      }
      const before = document.getLineContent(position.lineNumber).slice(Math.max(0, startColumn - 80), startColumn - 1)
      const prefix = before.match(/[\w.]+(?:\.|::)$/)?.[0]
      if (prefix) {
        if (!members[prefix]) return
        return {
          suggestions: members[prefix].split(' ').map((label) => ({
            label,
            range,
            insertText: label,
            kind: Method,
          })),
        }
      }
      const words = support.keywords && word ? nearbyWords(model, position.lineNumber, word, reserved) : []
      return {
        suggestions: [
          ...snippets.map(([label, insertText]) => ({
            label,
            insertText,
            range,
            kind: Snippet,
            insertTextRules: languages.CompletionItemInsertTextRule.InsertAsSnippet,
          })),
          ...keywords.map((label) => ({ label, insertText: label, range, kind: Keyword })),
          ...words.map((label) => ({ label, insertText: label, range, kind: Text })),
        ],
      }
    },
  })
}
