import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { useOptionalSensoryUI } from "@/platform/sensory/sensory-ui/config/provider"
import type { SoundRole } from "@/platform/sensory/sensory-ui/config/sound-roles"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-[color,background-color,border-color,box-shadow,opacity,transform] duration-[var(--duration-press)] ease-[var(--ease-out-quint)] active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive:
          "bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 dark:bg-destructive/60",
        outline:
          "border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost:
          "hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        xs: "h-7 rounded-md gap-1 px-2.5 text-xs has-[>svg]:px-2",
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        sm: "h-8 rounded-md gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-10 rounded-md px-6 has-[>svg]:px-4",
        // Icon buttons keep their visual size but reach a 44px effective
        // target on touch screens through an invisible pseudo-element.
        "icon-xs": "relative size-7 after:absolute after:content-[''] pointer-coarse:after:-inset-2",
        icon: "relative size-9 after:absolute after:content-[''] pointer-coarse:after:-inset-1",
        "icon-sm": "relative size-8 after:absolute after:content-[''] pointer-coarse:after:-inset-1.5",
        "icon-lg": "relative size-10 after:absolute after:content-[''] pointer-coarse:after:-inset-0.5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  sound = false,
  soundVolume,
  onClick,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    sound?: SoundRole | false
    soundVolume?: number
  }) {
  const Comp = asChild ? Slot : "button"
  const sensoryUI = useOptionalSensoryUI()

  const handleClick = React.useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
    if (sound) void sensoryUI?.playSound(sound, { volume: soundVolume })
    onClick?.(event)
  }, [onClick, sensoryUI, sound, soundVolume])

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      onClick={handleClick}
      {...props}
    />
  )
}

export { Button, buttonVariants }
