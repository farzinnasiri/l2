import type { CityTheme } from "../world";

export type ItemId = "tomatoes" | "basil" | "parcel" | "lunch";
export function ItemIcon({ item, className, colors }: { item: ItemId; className?: string; colors: CityTheme["colors"] }) {
  return <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    {item === "tomatoes" && <>
      <circle cx="19" cy="28" r="11" fill={colors.produce} /><circle cx="31" cy="26" r="10" fill={colors.produce} />
      <path d="M31 16l2 4 4-1-3 3 3 3-4-1-2 4-1-4-4 1 3-3-3-3 4 1Z" fill={colors.foliage} />
      <path d="M19 18l2 3 3-1-2 3 3 2-4 0-2 3-1-3-4 0 3-2-2-3 3 1Z" fill={colors.foliage} />
      <ellipse cx="15" cy="25" rx="3" ry="2" fill="#fff" opacity=".35" />
    </>}
    {item === "basil" && <>
      <path d="M24 42V20" stroke={colors.foliage} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M24 24c-10-2-15-9-14-16 8 0 14 6 14 16Z" fill={colors.foliage} /><path d="M24 22c9-3 14-10 13-16-8 1-13 7-13 16Z" fill={colors.foliage} />
      <path d="M24 34c-8 0-13-4-14-10 7-1 12 3 14 10Z" fill={colors.foliage} /><path d="M24 33c7-1 12-5 13-11-7 0-12 4-13 11Z" fill={colors.foliage} />
    </>}
    {item === "parcel" && <>
      <path d="M8 17l16-8 16 8v18l-16 8-16-8Z" fill={colors.wood} /><path d="M8 17l16 8 16-8M24 25v18" fill="none" stroke={colors.wood} strokeWidth="1.5" />
      <path d="M16 13l16 8v7" fill="none" stroke={colors.paper} strokeWidth="4" /><path d="M24 25l16-8v18l-16 8Z" fill={colors.wood} />
    </>}
    {item === "lunch" && <>
      <ellipse cx="24" cy="30" rx="18" ry="9" fill={colors.paper} stroke={colors.stone} strokeWidth="1.5" />
      <ellipse cx="24" cy="27" rx="11" ry="6" fill={colors.yellow} /><path d="M16 26q4-4 8 0t8 0M17 29q4-3 7 0t7 0" stroke={colors.yellow} strokeWidth="1.5" fill="none" />
      <circle cx="21" cy="25" r="2.5" fill={colors.produce} /><circle cx="27" cy="27" r="2.5" fill={colors.produce} /><path d="M24 22l2 2" stroke={colors.foliage} strokeWidth="2" strokeLinecap="round" />
    </>}
  </svg>;
}

export function Stamp({ className, label, colors }: { className?: string; label: string; colors: CityTheme["colors"] }) {
  return <svg viewBox="0 0 80 96" className={className} aria-hidden="true">
    <path d="M4 4h72v88H4Z" fill={colors.paper} stroke={colors.stone} strokeDasharray="3 3" strokeWidth="2" />
    <rect x="11" y="11" width="58" height="62" fill={colors.water} />
    <circle cx="52" cy="28" r="8" fill={colors.yellow} />
    <path d="M11 73V52l14-8 12 8 14-12 18 14v19Z" fill={colors.terracotta} /><path d="M11 73V60l20-6 18 8 20-6v17Z" fill={colors.foliage} />
    <path d="M30 44c0-6 4-9 7-9s7 3 7 9" fill={colors.foliage} /><circle cx="34" cy="40" r="1.6" fill={colors.yellow} /><circle cx="40" cy="38" r="1.6" fill={colors.yellow} />
    <text x="40" y="86" textAnchor="middle" fontSize="8" fontWeight="700" fill={colors.wood} fontFamily="serif">{label}</text>
  </svg>;
}
