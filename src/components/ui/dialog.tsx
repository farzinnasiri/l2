"use client"

import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { XIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { useOptionalSensoryUI } from "@/platform/sensory/sensory-ui/config/provider"
import type { SoundRole } from "@/platform/sensory/sensory-ui/config/sound-roles"

function Dialog({
  sound = "overlay.open",
  closeSound = "overlay.close",
  soundVolume,
  onOpenChange,
  open,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root> & {
  sound?: SoundRole | false
  closeSound?: SoundRole | false
  soundVolume?: number
}) {
  const sensoryUI = useOptionalSensoryUI()
  const previousOpen = React.useRef(open)
  const requestedOpen = React.useRef<boolean | null>(null)
  const handleOpenChange = React.useCallback((open: boolean) => {
    requestedOpen.current = open
    const role = open ? sound : closeSound
    if (role) void sensoryUI?.playSound(role, { volume: soundVolume })
    onOpenChange?.(open)
  }, [closeSound, onOpenChange, sensoryUI, sound, soundVolume])

  React.useEffect(() => {
    if (open === undefined || previousOpen.current === open) return
    const wasRequested = requestedOpen.current === open
    previousOpen.current = open
    requestedOpen.current = null
    if (open && !wasRequested && sound) {
      void sensoryUI?.playSound(sound, { volume: soundVolume })
    }
  }, [open, sensoryUI, sound, soundVolume])

  return <DialogPrimitive.Root data-slot="dialog" open={open} onOpenChange={handleOpenChange} {...props} />
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:duration-200 data-[state=closed]:duration-150 ease-[var(--ease-out-quint)] fixed inset-0 z-50 bg-black/50",
        className
      )}
      {...props}
    />
  )
}

/**
 * Phone bottom sheet, desktop centered dialog. The sheet rises with
 * `--ease-drawer` from the bottom edge instead of zooming from the center,
 * reserves the home-indicator safe area and shows a grab handle.
 * Reduced motion keeps only the fade (global CSS collapses the slide).
 */
const SHEET_CLASSES =
  "max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:max-h-[92dvh] max-sm:rounded-b-none max-sm:rounded-t-3xl max-sm:border-x-0 max-sm:border-b-0 max-sm:pb-[max(1.5rem,env(safe-area-inset-bottom))] max-sm:data-[state=open]:zoom-in-100 max-sm:data-[state=closed]:zoom-out-100 max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=closed]:slide-out-to-bottom max-sm:data-[state=open]:duration-[280ms] max-sm:data-[state=closed]:duration-200 max-sm:ease-[var(--ease-drawer)]"

function DialogContent({
  className,
  children,
  showCloseButton = true,
  overlayClassName,
  sheet = false,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean
  overlayClassName?: string
  /** Render as a bottom sheet on phones. */
  sheet?: boolean
}) {
  return (
    <DialogPortal data-slot="dialog-portal">
      <DialogOverlay className={overlayClassName} />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        data-sheet={sheet || undefined}
        className={cn(
          "bg-background data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=open]:duration-200 data-[state=closed]:duration-150 ease-[var(--ease-out-quint)] origin-center fixed top-[50%] left-[50%] z-50 grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4 rounded-lg border p-6 shadow-lg outline-none sm:max-w-lg",
          sheet && SHEET_CLASSES,
          className
        )}
        {...props}
      >
        {sheet && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-2 h-1.5 w-10 -translate-x-1/2 rounded-full bg-muted-foreground/25 sm:hidden"
          />
        )}
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            className="ring-offset-background focus:ring-ring data-[state=open]:bg-accent data-[state=open]:text-muted-foreground absolute top-2.5 right-2.5 grid size-11 place-items-center rounded-full opacity-70 transition-[opacity,background-color,transform] duration-[var(--duration-press)] ease-[var(--ease-out-quint)] hover:bg-muted hover:opacity-100 active:scale-[0.94] motion-reduce:active:scale-100 focus:ring-2 focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-2 text-center sm:text-left", className)}
      {...props}
    />
  )
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    />
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-lg leading-none font-semibold", className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-muted-foreground text-sm", className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
