import { useEffect, useState } from 'react'
import type { CodeEditor } from '../components/editor'
import { readSnapshot, roomRequirements, roomsAvailable, type SharedPage } from './share-links'

export type SharedFile = {
  code: string
  bind?: (editor: CodeEditor) => void
}

export function useSharedFile(page: SharedPage | null) {
  const [file, setFile] = useState<SharedFile>()
  const [peers, setPeers] = useState(0)
  const [issue, setIssue] = useState('')

  useEffect(() => {
    if (!page) return
    let closed = false
    let disconnect: (() => void) | undefined
    async function open() {
      if (page?.kind === 'snapshot') {
        const code = await readSnapshot(page.token)
        if (!closed) setFile({ code })
      } else if (page?.kind === 'room') {
        if (!roomsAvailable) {
          setIssue(roomRequirements)
          return
        }
        const { join } = await import('./room')
        if (!closed) disconnect = join(page, setFile, setPeers, setIssue)
      } else {
        setIssue('This link is invalid. Ask for a new link.')
      }
    }
    open().catch(() => {
      if (!closed) {
        setIssue(
          page.kind === 'room'
            ? 'Could not open the room. Check your connection and try again.'
            : 'Could not read this snapshot. Ask for the complete link.',
        )
      }
    })
    return () => {
      closed = true
      disconnect?.()
    }
  }, [page])

  return { file, peers, issue }
}
