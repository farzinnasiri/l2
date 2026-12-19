import type { ReactNode } from 'react';
import type { MenuAction } from '@expo/ui/community/menu';

type SFSymbol = Extract<MenuAction['image'], string>;

export type ActionMenuItem = {
  id: string;
  title: string;
  sf?: SFSymbol;
  checked?: boolean;
  destructive?: boolean;
  disabled?: boolean;
};

export type ActionMenuProps = {
  title?: string;
  label: string;
  items: ActionMenuItem[];
  onSelect: (id: string) => void;
  children: ReactNode;
  disabled?: boolean;
  opensUp?: boolean;
  fill?: boolean;
};
