'use client'

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

export function BottomSheet({
  open,
  onClose,
  title,
  description,
  children,
  className,
  bodyClassName,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: React.ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="bottom"
        className={cn('mx-auto max-h-[92dvh] max-w-lg gap-0 overflow-y-auto rounded-t-xl', className)}
      >
        <SheetHeader className="pb-2">
          <SheetTitle className="text-lg font-extrabold">{title}</SheetTitle>
          {description && <SheetDescription>{description}</SheetDescription>}
        </SheetHeader>
        <div className={cn('flex flex-col gap-4 px-4 pt-2 pb-6', bodyClassName)}>{children}</div>
      </SheetContent>
    </Sheet>
  )
}
