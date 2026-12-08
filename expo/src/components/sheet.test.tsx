// @vitest-environment jsdom

import { act, cleanup, render, screen } from '@testing-library/react';
import { useImperativeHandle, type ReactNode, type Ref } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { Sheet } from './sheet';

const native = vi.hoisted(() => ({ close: vi.fn() }));

vi.mock('@expo/ui/community/bottom-sheet', () => ({
  BottomSheet: ({ ref, onDismiss, children }: {
    ref: Ref<{ close: () => void }>; onDismiss: () => void; children: ReactNode;
  }) => {
    useImperativeHandle(ref, () => ({ close: native.close }), []);
    return <div onClick={onDismiss}>{children}</div>;
  },
}));
vi.mock('react-native', () => ({
  View: ({ children }: { children: ReactNode }) => children,
  ScrollView: ({ children }: { children: ReactNode }) => children,
  useWindowDimensions: () => ({ height: 844 }),
}));
vi.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
vi.mock('@/theme/appearance', () => ({ useColors: () => ({ background: '#fff' }) }));
vi.mock('@/platform/audio/interaction-sound', () => ({ useInteractionSound: () => () => {} }));
vi.mock('./popover', () => ({ Popover: () => null }));
vi.mock('./sheet-chrome', () => ({
  SheetHeader: () => null,
  SheetFooter: () => null,
  sheetBody: {},
}));

afterEach(() => {
  cleanup();
  native.close.mockClear();
});

it('waits for native dismissal before continuing after a controlled close', () => {
  const onClose = vi.fn();
  const onClosed = vi.fn(() => expect(screen.queryByText('Sheet content')).toBeNull());
  const sheet = (open: boolean) => <Sheet open={open} title="Example" onClose={onClose} onClosed={onClosed}>Sheet content</Sheet>;
  const view = render(sheet(true));

  view.rerender(sheet(false));
  expect(native.close).toHaveBeenCalledOnce();
  expect(onClosed).not.toHaveBeenCalled();

  act(() => screen.getByText('Sheet content').click());
  expect(onClose).not.toHaveBeenCalled();
  expect(onClosed).toHaveBeenCalledOnce();
});

it('keeps a reopened sheet available when the previous dismissal finishes', () => {
  const onClose = vi.fn();
  const onClosed = vi.fn();
  const sheet = (open: boolean) => <Sheet open={open} title="Example" onClose={onClose} onClosed={onClosed}>Sheet content</Sheet>;
  const view = render(sheet(true));

  view.rerender(sheet(false));
  view.rerender(sheet(true));
  act(() => screen.getByText('Sheet content').click());

  expect(screen.queryByText('Sheet content')).not.toBeNull();
  expect(onClose).not.toHaveBeenCalled();
  expect(onClosed).not.toHaveBeenCalled();
});
