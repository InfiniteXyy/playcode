import * as ResizablePrimitive from 'react-resizable-panels'
import { cn } from '@/lib/utils'

function ResizablePanelGroup({ className, ...props }: ResizablePrimitive.GroupProps) {
  return (
    <ResizablePrimitive.Group
      data-slot="resizable-panel-group"
      className={cn('flex size-full aria-[orientation=vertical]:flex-col', className)}
      {...props}
    />
  )
}

function ResizablePanel(props: ResizablePrimitive.PanelProps) {
  return <ResizablePrimitive.Panel data-slot="resizable-panel" {...props} />
}

function ResizableHandle({
  withHandle,
  className,
  ...props
}: ResizablePrimitive.SeparatorProps & { withHandle?: boolean }) {
  return (
    <ResizablePrimitive.Separator
      data-slot="resizable-handle"
      className={cn(
        'group flex w-3.5 shrink-0 items-center justify-center outline-none aria-[orientation=horizontal]:h-3.5 aria-[orientation=horizontal]:w-full',
        className,
      )}
      {...props}
    >
      {withHandle && (
        <div className="h-8 w-1 shrink-0 rounded-full bg-input transition-colors group-hover:bg-primary group-focus-visible:bg-primary group-aria-[orientation=horizontal]:rotate-90 group-data-[separator=active]:bg-primary" />
      )}
    </ResizablePrimitive.Separator>
  )
}

export { ResizableHandle, ResizablePanel, ResizablePanelGroup }
