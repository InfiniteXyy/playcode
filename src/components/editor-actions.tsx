import Download from '~icons/lucide/download'
import Reset from '~icons/lucide/rotate-ccw'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { ToolButton, CopyButton } from './tool-button'
import type { CodeEditor } from './editor'

type Props = {
  editor?: CodeEditor
  live: boolean
  filename: string
  example: string
  onReset: () => void
  busy: boolean
}

export default function EditorActions({ editor, live, filename, example, onReset, busy }: Props) {
  function download() {
    if (!editor) return
    const url = URL.createObjectURL(new Blob([editor.getValue()], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function reset() {
    const model = editor?.getModel()
    if (!editor || !model) return
    editor.pushUndoStop()
    editor.executeEdits('reset', [{ range: model.getFullModelRange(), text: example }])
    editor.pushUndoStop()
    editor.setPosition({ lineNumber: 1, column: 1 })
    editor.setScrollTop(0)
    onReset()
  }

  return (
    <>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <ToolButton label="Reset code" disabled={!editor || busy}>
            <Reset />
          </ToolButton>
        </AlertDialogTrigger>
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            editor?.focus()
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Reset {filename}?</AlertDialogTitle>
            <AlertDialogDescription>
              {live
                ? 'This replaces the code for everyone in the room with the original example and clears your terminal.'
                : 'This replaces your current code with the original example and clears the terminal.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={reset}>Reset code</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <CopyButton label="Copy code" disabled={!editor} getText={() => editor?.getValue() ?? ''} />
      <ToolButton label="Download code" disabled={!editor} onClick={download}>
        <Download />
      </ToolButton>
    </>
  )
}
