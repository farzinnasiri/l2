import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** "1 photo", "3 photos". Pass `many` for irregular plurals. */
export function formatCount(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`
}
