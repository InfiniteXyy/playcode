import { Suspense, useState } from 'react'
import ChevronDown from '~icons/lucide/chevron-down'
import Check from '~icons/lucide/check'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { catalog, type Language, type LanguageId } from '@/languages'
import { languageHref, selectLanguage, useSharedPage } from '@/module/navigation'
import { cn } from '@/lib/utils'

function searchLanguages(query: string) {
  const term = query.trim().toLowerCase()
  if (!term) return catalog
  const matches = catalog.filter(({ name, id }) =>
    [id, name.toLowerCase(), name.replace(/[^A-Z]/g, '').toLowerCase()].some((value) => value.includes(term)),
  )
  // Rank C before C++ and Java before JavaScript even after an empty search.
  const exact = matches.find(({ name, id }) => id === term || name.toLowerCase() === term)
  return exact ? [exact, ...matches.filter((language) => language !== exact)] : matches
}

function Label({ language }: { language: Language }) {
  return (
    <>
      <Suspense fallback={<span className="size-5" />}>
        <language.Icon
          className={cn(
            'language-icon size-5 shrink-0 max-[360px]:size-4',
            language.id === 'rust' && 'dark:invert',
            language.id === 'lua' && 'dark:brightness-200',
          )}
          aria-hidden
        />
      </Suspense>
      {language.name}
    </>
  )
}

type Props = {
  current: Language
  onRoomLanguageChange?: (id: LanguageId) => void
}

export default function LanguageSelector({ current, onRoomLanguageChange }: Props) {
  const shared = useSharedPage()
  const select = shared ? onRoomLanguageChange : selectLanguage
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  return (
    <Popover
      open={open}
      onOpenChange={(open) => {
        if (open) setQuery('')
        setOpen(open)
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="lg"
          className="choice w-33 gap-2 bg-card px-2.5 text-[13px] shadow-xs max-[360px]:w-30 max-[360px]:gap-1.5 max-[360px]:px-1.5 sm:w-35 sm:px-3 sm:text-sm min-[900px]:w-38 min-[900px]:gap-2.5"
          aria-label={`Language, ${current.name}`}
          disabled={!select}
          title={shared && shared.kind !== 'room' ? 'Return to your draft to change languages' : undefined}
        >
          <Label language={current} />
          <ChevronDown className="ml-auto text-muted-foreground" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        collisionPadding={10}
        aria-label="Choose language"
        className="menu max-h-(--radix-popover-content-available-height) w-60 overflow-hidden rounded-xl p-0 shadow-xl"
      >
        <Command label="Languages" loop defaultValue={current.id} shouldFilter={false}>
          <CommandInput placeholder="Search languages…" aria-label="Search languages" onValueChange={setQuery} />
          {onRoomLanguageChange && (
            <p className="px-3.5 pt-2.5 text-xs text-muted-foreground">Your choice applies to everyone in this room.</p>
          )}
          <CommandList>
            <CommandEmpty>No languages found</CommandEmpty>
            {searchLanguages(query).map((language) => (
              <CommandItem
                asChild
                key={language.id}
                value={language.id}
                onSelect={() => {
                  setOpen(false)
                  select?.(language.id)
                }}
              >
                <a
                  href={shared ? undefined : languageHref(language.id)}
                  onClickCapture={(event) => {
                    if (shared) return
                    // Let modified clicks open the link without also switching the current editor.
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) event.stopPropagation()
                    else event.preventDefault()
                  }}
                >
                  <Label language={language} />
                  {language === current && <Check className="ml-auto size-4 text-primary" aria-hidden />}
                </a>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
