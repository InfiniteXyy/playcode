import { editor } from 'monaco-editor/editor'
import { codeFont, usePreferences } from './preferences'

const dark: editor.IStandaloneThemeData = {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'comment', foreground: '8792a4', fontStyle: 'italic' },
    { token: 'keyword', foreground: 'c6a0ff' },
    { token: 'keyword.int', foreground: '83c5ff' },
    { token: 'keyword.directive', foreground: 'd3a4ff' },
    { token: 'string', foreground: 'a7df9b' },
    { token: 'string.escape', foreground: 'f6c58e' },
    { token: 'string.include', foreground: 'f6be88' },
    { token: 'keyword.directive.include.begin', foreground: 'f6be88' },
    { token: 'keyword.directive.include.end', foreground: 'f6be88' },
    { token: 'number', foreground: 'ffa987' },
    { token: 'identifier', foreground: 'c1dcff' },
    { token: 'type.identifier', foreground: '7ddbc2' },
    { token: 'delimiter', foreground: 'd7dce6' },
  ],
  colors: {
    focusBorder: '#68e5b0',
    'editor.background': '#15181d',
    'editor.foreground': '#e1e5ed',
    'editorBracketHighlight.foreground1': '#e0e4ed',
    'editorBracketHighlight.foreground2': '#8ddbc8',
    'editorBracketHighlight.foreground3': '#deb1f9',
    'editor.lineHighlightBackground': '#1e2229',
    'editorLineNumber.foreground': '#747e8f',
    'editorLineNumber.activeForeground': '#c7ced9',
    'editorCursor.foreground': '#68e5b0',
    'editor.selectionBackground': '#345470',
    'editorIndentGuide.background1': '#2b313a',
    'editorIndentGuide.activeBackground1': '#495264',
    'editorWidget.background': '#1c1f25',
    'editorWidget.border': '#353a43',
    'editorSuggestWidget.selectedBackground': '#2c4140',
    'editorSuggestWidget.highlightForeground': '#68e5b0',
  },
}

const light: editor.IStandaloneThemeData = {
  base: 'vs',
  inherit: true,
  rules: [
    { token: 'comment', foreground: '687485', fontStyle: 'italic' },
    { token: 'keyword', foreground: '844bc7' },
    { token: 'keyword.int', foreground: '166ac4' },
    { token: 'string', foreground: '09764e' },
    { token: 'string.include', foreground: '9b480a' },
    { token: 'number', foreground: 'bf480e' },
    { token: 'identifier', foreground: '194e87' },
    { token: 'delimiter', foreground: '30394b' },
  ],
  colors: {
    focusBorder: '#087c58',
    'editor.background': '#ffffff',
    'editor.foreground': '#212735',
    'editorBracketHighlight.foreground1': '#394963',
    'editorBracketHighlight.foreground2': '#087c58',
    'editor.lineHighlightBackground': '#f4f6fa',
    'editorLineNumber.foreground': '#798495',
    'editorLineNumber.activeForeground': '#344359',
    'editorCursor.foreground': '#087c58',
    'editorIndentGuide.background1': '#e7eaf0',
    'editorWidget.background': '#ffffff',
    'editorWidget.border': '#dbdfe6',
    'editorSuggestWidget.selectedBackground': '#d7f4e8',
    'editorSuggestWidget.selectedForeground': '#173b32',
    'editorSuggestWidget.highlightForeground': '#087c58',
  },
}

editor.defineTheme('playcode-dark', dark)
editor.defineTheme('playcode-light', light)

export function editorOptions(
  { dark, fontSize, wrap, lineNumbers } = usePreferences.getState(),
): editor.IStandaloneEditorConstructionOptions {
  return {
    theme: dark ? 'playcode-dark' : 'playcode-light',
    fontFamily: codeFont,
    fontSize,
    lineHeight: Math.round(fontSize * 1.65),
    wordWrap: wrap ? 'on' : 'off',
    lineNumbers: lineNumbers ? 'on' : 'off',
  }
}
