import { useEffect, useState } from 'react'
import Check from '~icons/lucide/check'
import Copy from '~icons/lucide/copy'
import Link from '~icons/lucide/link'
import Loader from '~icons/lucide/loader-circle'
import LogOut from '~icons/lucide/log-out'
import Plus from '~icons/lucide/plus'
import Refresh from '~icons/lucide/refresh-cw'
import ShareIcon from '~icons/lucide/share-2'
import Snapshot from '~icons/lucide/file-code-2'
import Users from '~icons/lucide/users-round'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import type { Language } from '@/languages'
import { cn } from '@/lib/utils'
import { closeShare, createRoom } from '@/module/navigation'
import type { Connection } from '@/module/shared-file'
import { roomRequirements, roomsAvailable, roomUrl, snapshotUrl, type SharedPage } from '@/module/share-links'
import type { CodeEditor } from './editor'

type Props = {
  language: Language
  editor?: CodeEditor
  page: SharedPage | null
  defaultOpen: boolean
  connection: Connection
  reconnect: () => void
  issue: string
}

function ShareLink({ link }: { link: string | (() => Promise<string | null>) }) {
  const room = typeof link === 'string' ? link : ''
  const [copied, setCopied] = useState(false)
  const [pending, setPending] = useState(false)
  const [manual, setManual] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2200)
    return () => window.clearTimeout(timer)
  }, [copied])

  async function copy() {
    setCopied(false)
    setError('')
    setManual('')
    setPending(true)
    try {
      const url = typeof link === 'string' ? link : await link()
      if (!url) {
        setError('Too much code for a link. Try a live room or download the file.')
        return
      }
      try {
        await navigator.clipboard.writeText(url)
        setCopied(true)
      } catch {
        setManual(url)
      }
    } catch {
      setError('Could not create a snapshot in this browser. Try downloading the file.')
    } finally {
      setPending(false)
    }
  }

  const label = room ? 'Copy room link' : 'Copy snapshot link'
  return (
    <>
      <div className={cn('flex gap-2', !room && 'flex-col')}>
        {(room || manual) && (
          <input
            aria-label={room ? 'Room link' : 'Snapshot link'}
            readOnly
            value={room || manual}
            onFocus={(event) => event.currentTarget.select()}
            onClick={(event) => event.currentTarget.select()}
            className="h-8 min-w-0 grow rounded-lg border bg-background px-2.5 text-xs text-muted-foreground focus:ring-2 focus:ring-ring focus:outline-none"
          />
        )}
        <Button
          variant={room ? 'default' : 'outline'}
          aria-label={copied ? 'Link copied' : label}
          disabled={pending}
          onClick={copy}
          className={room ? 'min-w-20' : 'w-full'}
        >
          {copied ? <Check /> : room ? <Copy /> : <Link />}
          <span aria-live="polite">{copied ? 'Copied' : room ? 'Copy' : label}</span>
        </Button>
      </div>
      {manual && (
        <p role="status" className="text-xs text-muted-foreground">
          Select the link above and copy it manually.
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </>
  )
}

export function Share({
  language,
  editor,
  page,
  defaultOpen,
  connection: { peers, network },
  issue,
  reconnect,
}: Props) {
  const room = page?.kind === 'room' ? page : null
  const [open, setOpen] = useState(defaultOpen)
  const [leaving, setLeaving] = useState(false)
  const exitLabel = room ? 'Leave room' : 'Close snapshot'
  return (
    <>
      <Popover open={open && !!editor} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            aria-label="Share"
            title="Share code"
            disabled={!editor}
            className={cn(
              'mr-1 gap-1.5 px-2 @max-[380px]:size-8 @max-[380px]:px-0',
              room && 'border-primary/30 bg-primary/10 text-primary dark:border-primary/30 dark:bg-primary/10',
            )}
          >
            {room ? <Users /> : <ShareIcon />}
            <span className="@max-[380px]:sr-only">Share</span>
            {room && peers > 0 && (
              <span className="rounded bg-primary/15 px-1 text-xs tabular-nums @max-[400px]:hidden">{peers + 1}</span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          sideOffset={9}
          collisionPadding={10}
          aria-label="Share code"
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus()
          }}
          className="max-h-(--radix-popover-content-available-height) w-84 max-w-[calc(100vw-20px)] gap-4 overflow-auto rounded-xl p-4 shadow-xl"
        >
          <section className="grid gap-2.5">
            <h2 className="flex items-center gap-2 font-semibold">
              <Users aria-hidden className="size-4 text-primary" />
              Live room
              {room && (
                <span className="ml-auto text-xs font-medium text-primary">
                  {peers ? `${peers + 1} online` : 'Just you'}
                </span>
              )}
            </h2>
            <p className="text-[13px] leading-5 text-muted-foreground">
              {roomsAvailable
                ? 'Anyone with the link can edit. Keep this tab open. Edits sync via WebRTC or encrypted WebSocket relays.'
                : roomRequirements}
            </p>
            {room ? (
              <>
                <ShareLink link={roomUrl(room.language, room.token)} />
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span role="status">{network}</span>
                  <Button variant="ghost" size="sm" className="-mr-2 text-xs" onClick={reconnect}>
                    <Refresh /> Reconnect
                  </Button>
                </div>
                {(network === 'Offline' || network === 'Reconnecting…') && (
                  <p className="text-xs text-muted-foreground">
                    Keep editing in this tab. Changes sync when you reconnect.
                  </p>
                )}
              </>
            ) : (
              <Button disabled={!roomsAvailable} onClick={() => editor && createRoom(language.id, editor.getValue())}>
                <Plus /> Create room
              </Button>
            )}
            {issue && (
              <p role="alert" className="text-xs text-destructive">
                {issue}
              </p>
            )}
          </section>
          <section className="grid gap-2.5 border-t pt-4">
            <h2 className="flex items-center gap-2 font-semibold">
              <Snapshot aria-hidden className="size-4 text-primary" />
              Code snapshot
            </h2>
            <p className="text-[13px] leading-5 text-muted-foreground">
              The link contains a copy of your code. Later edits stay separate.
            </p>
            {editor && <ShareLink link={() => snapshotUrl(language.id, editor.getValue())} />}
          </section>
          {page && (
            <div className="border-t pt-3">
              <Button
                variant="ghost"
                className="w-full text-muted-foreground"
                onClick={() => {
                  setOpen(false)
                  setLeaving(true)
                }}
              >
                <LogOut /> {exitLabel}
              </Button>
            </div>
          )}
        </PopoverContent>
      </Popover>
      <AlertDialog open={leaving} onOpenChange={setLeaving}>
        <AlertDialogContent className="w-[calc(100vw-20px)]">
          <AlertDialogHeader>
            <AlertDialogTitle>{exitLabel}?</AlertDialogTitle>
            <AlertDialogDescription>
              Return to your {language.name} draft or replace it with the code in this tab.
              {room && ' Anyone still in the room can keep editing.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="outline" onClick={() => closeShare(language.id)}>
              Keep my draft
            </AlertDialogAction>
            <AlertDialogAction onClick={() => closeShare(language.id, editor?.getValue())}>
              Replace draft
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

export function SharedFilePlaceholder({
  page,
  issue,
  reconnect,
}: {
  page: SharedPage
  issue: string
  reconnect: () => void
}) {
  const live = page.kind === 'room'
  const waiting = live && page.seed === undefined
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (!waiting) return
    const timer = window.setTimeout(() => setSlow(true), 15000)
    return () => window.clearTimeout(timer)
  }, [waiting])
  const progress = waiting ? 'Waiting for room code…' : live ? 'Creating room…' : 'Opening snapshot…'
  return (
    <div className="m-auto max-w-sm space-y-3 overflow-auto p-5 text-center">
      {live && !issue && !slow && <Loader aria-hidden className="mx-auto size-5 animate-spin text-primary" />}
      <p role={issue ? 'alert' : 'status'} className="font-medium">
        {issue || (slow ? 'Still waiting for a connection' : progress)}
      </p>
      {waiting && (
        <p className="text-[13px] leading-5 text-muted-foreground">
          {slow || issue
            ? 'Reconnecting automatically. Check that a collaborator still has this room open or ask for a snapshot link.'
            : 'Someone with the file must be online. Your local draft stays private.'}
        </p>
      )}
      <div className="flex justify-center gap-2">
        <Button variant="outline" onClick={() => closeShare(page.language)}>
          Back to draft
        </Button>
        {live && roomsAvailable && (slow || issue) && <Button onClick={reconnect}>Retry</Button>}
      </div>
    </div>
  )
}
