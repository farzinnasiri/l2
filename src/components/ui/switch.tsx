"use client"

import * as React from "react"
import * as SwitchPrimitive from "@radix-ui/react-switch"

import { cn } from "@/lib/utils"
import { useOptionalSensoryUI } from "@/platform/sensory/sensory-ui/config/provider"
import type { SoundRole } from "@/platform/sensory/sensory-ui/config/sound-roles"

function Switch({
  className,
  sound = "interaction.toggle",
  soundVolume,
  onCheckedChange,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root> & {
  sound?: SoundRole | false
  soundVolume?: number
}) {
  const sensoryUI = useOptionalSensoryUI()
  const handleCheckedChange = React.useCallback((checked: boolean) => {
    if (sound) void sensoryUI?.playSound(sound, { volume: soundVolume })
    onCheckedChange?.(checked)
  }, [onCheckedChange, sensoryUI, sound, soundVolume])

  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer data-[state=checked]:bg-primary data-[state=unchecked]:bg-input focus-visible:border-ring focus-visible:ring-ring/50 dark:data-[state=unchecked]:bg-input/80 inline-flex h-[1.15rem] w-8 shrink-0 items-center rounded-full border border-transparent shadow-xs transition-[background-color,border-color,box-shadow,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] active:scale-[0.96] motion-reduce:active:scale-100 outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      onCheckedChange={handleCheckedChange}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          "bg-background dark:data-[state=unchecked]:bg-foreground dark:data-[state=checked]:bg-primary-foreground pointer-events-none block size-4 rounded-full ring-0 transition-transform duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] data-[state=checked]:translate-x-[calc(100%-2px)] data-[state=unchecked]:translate-x-0"
        )}
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
