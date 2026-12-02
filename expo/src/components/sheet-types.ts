import type { ReactNode, RefObject } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

export type SheetAnchor = {
  x: number; y: number; width: number; height: number;
  align: 'start' | 'center' | 'end';
  placement?: 'above' | 'below';
};

/**
 * One overlay API for the whole app.
 *
 * - No `anchor`: a sheet. iOS and Android present the platform sheet; browsers
 *   show a bottom sheet at phone widths and a centered dialog when wider
 *   (`adaptive`, `dialog`) or a tall sheet (`workspace`).
 * - With `anchor`: a small popover next to the control that opened it.
 */
export type SheetProps = {
  open: boolean;
  title: string;
  /** The learner asked to close: swipe, scrim, close button, Escape or back. */
  onClose: () => void;
  /** The overlay finished leaving. Start follow-up navigation here. */
  onClosed?: () => void;
  children: ReactNode;
  /**
   * `content` sizes to its content. `adaptive` is a centered dialog on wide
   * browsers. `dialog` is centered on every browser width. `workspace` is a
   * full-height sheet for a task.
   */
  variant?: 'content' | 'workspace' | 'adaptive' | 'dialog';
  maxWidth?: number;
  anchor?: SheetAnchor;
  anchorWidth?: number;
  /** Anchored popovers without a title row. */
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
