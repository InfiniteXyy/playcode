import Minus from '~icons/lucide/minus'
import Plus from '~icons/lucide/plus'
import SettingsIcon from '~icons/lucide/settings'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { ToolButton } from './tool-button'
import { usePreferences } from '@/module/preferences'

export default function Settings() {
  const { fontSize, wrap, lineNumbers } = usePreferences()
  return (
    <Popover>
      <PopoverTrigger asChild>
        <ToolButton label="Editor settings" size="icon-lg">
          <SettingsIcon className="size-[19px]" />
        </ToolButton>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={10}
        aria-label="Editor settings"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus()
        }}
        className="gap-4 rounded-xl p-4 shadow-xl"
      >
        <h2 className="border-b pb-3 font-semibold">Editor settings</h2>
        <div className="flex items-center justify-between">
          Font size
          <div className="flex items-center rounded-lg border bg-background">
            <ToolButton
              label="Decrease font size"
              disabled={fontSize <= 12}
              onClick={() => usePreferences.setState({ fontSize: fontSize - 1 })}
            >
              <Minus />
            </ToolButton>
            <span className="w-12 text-center text-[13px] tabular-nums">{fontSize} px</span>
            <ToolButton
              label="Increase font size"
              disabled={fontSize >= 24}
              onClick={() => usePreferences.setState({ fontSize: fontSize + 1 })}
            >
              <Plus />
            </ToolButton>
          </div>
        </div>
        <label className="flex cursor-pointer items-center justify-between py-1">
          Word wrap
          <Switch checked={wrap} onCheckedChange={(wrap) => usePreferences.setState({ wrap })} />
        </label>
        <label className="flex cursor-pointer items-center justify-between py-1">
          Line numbers
          <Switch checked={lineNumbers} onCheckedChange={(lineNumbers) => usePreferences.setState({ lineNumbers })} />
        </label>
      </PopoverContent>
    </Popover>
  )
}
