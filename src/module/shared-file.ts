import { useEffect, useRef, useState } from 'react'
import type { CodeEditor } from '../components/editor'
import type { LanguageId } from '../languages'
import { readSnapshot, roomRequirements, roomsAvailable, type SharedPage } from './share-links'

export type SharedFile = {
  language: LanguageId
  code: string
  selectLanguage?: (id: LanguageId) => void
  bind?: (editor: CodeEditor) => void
}

export type Connection = {
  peers: number
  network: 'Connecting…' | 'Reconnecting…' | 'Offline' | 'WebRTC' | 'WebSocket' | 'WebRTC + WebSocket'
}

export function useSharedFile(page: SharedPage | null) {
  const [file, setFile] = useState<SharedFile>()
  const [connection, setConnection] = useState<Connection>({ peers: 0, network: 'Connecting…' })
  const [issue, setIssue] = useState('')
  const room = useRef<ReturnType<typeof import('./room').join> | undefined>(undefined)
  const [attempt, setAttempt] = useState(0)

  function reconnect() {
    if (room.current) room.current.reconnect()
    else {
      setIssue('')
      setAttempt((value) => value + 1)
    }
  }

  useEffect(() => {
    if (!page) return
    let closed = false
    async function open() {
      if (page?.kind === 'snapshot') {
        const code = await readSnapshot(page.token)
        if (!closed) setFile({ language: page.language, code })
      } else if (page?.kind === 'room') {
        if (!roomsAvailable) {
          setIssue(roomRequirements)
          return
        }
        const { join } = await import('./room')
        if (!closed) room.current = join(page, setFile, setConnection, setIssue)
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
      room.current?.close()
      room.current = undefined
    }
  }, [page, attempt])

  return { file, connection, issue, reconnect }
}
