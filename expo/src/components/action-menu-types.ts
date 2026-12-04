import type { ReactNode } from 'react';
import type { MenuAction } from '@expo/ui/community/menu';

type SFSymbol = Extract<MenuAction['image'], string>;

export type ActionMenuItem = {
  id: string;
  title: string;
  /** SF Symbol shown in the iOS menu. */
  sf?: SFSymbol;
  checked?: boolean;
  destructive?: boolean;
  disabled?: boolean;
};

export type ActionMenuProps = {
  title?: string;
  /** Accessible name of the trigger. */
  label: string;
  items: ActionMenuItem[];
  onSelect: (id: string) => void;
  /** The visible trigger. It must not handle presses itself. */
  children: ReactNode;
  disabled?: boolean;
  /** Browsers: open upward from a trigger near the bottom edge, such as the sidebar foot. */
  opensUp?: boolean;
};
