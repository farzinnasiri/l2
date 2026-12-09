import type { ReactNode, RefObject } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

export type SheetAnchor = {
  x: number; y: number; width: number; height: number;
  align: 'start' | 'center' | 'end';
  placement?: 'above' | 'below';
};

export type SheetProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  onClosed?: () => void;
  children: ReactNode;
  variant?: 'content' | 'workspace' | 'adaptive' | 'dialog';
  /** On a phone, open at full height and stay there, for a list that loads, searches and filters, so the sheet never resizes under the finger. */
  tall?: boolean;
  maxWidth?: number;
  anchor?: SheetAnchor;
  anchorWidth?: number;
  compact?: boolean;
  heading?: ReactNode;
  closeLabel?: string;
  focusClose?: boolean;
  focusTarget?: RefObject<{ focus: () => void } | null>;
  dismissible?: boolean;
  sound?: boolean;
  soundVolume?: number;
  bodyStyle?: StyleProp<ViewStyle>;
  headerStyle?: StyleProp<ViewStyle>;
  footer?: ReactNode;
  footerStyle?: StyleProp<ViewStyle>;
};
