import { useEffect, useEffectEvent } from 'react';
import { Platform } from 'react-native';

const listeners = new Set<(range: Range, text: string) => void>();
const activePointers = new Set<number>();
let timer: ReturnType<typeof setTimeout> | undefined;

export function readableSelection(value: string) {
  const text = value.trim().replace(/\s+/g, ' ');
  return text && text.length <= 300 && text.split(' ').length <= 24 ? text : '';
}

function deliver() {
  const selection = window.getSelection();
  if (activePointers.size || !selection || selection.isCollapsed || !selection.rangeCount) return;
  const text = readableSelection(selection.toString());
  if (!text) return;
  const range = selection.getRangeAt(0);
  for (const listener of listeners) {
    listener(range, text);
    if (selection.isCollapsed) break;
  }
}

function schedule(delay: number) {
  clearTimeout(timer);
  if (!activePointers.size) timer = setTimeout(deliver, delay);
}

function pointerDown(event: PointerEvent) {
  activePointers.add(event.pointerId);
  clearTimeout(timer);
}

function pointerUp(event: PointerEvent) {
  activePointers.delete(event.pointerId);
  schedule(0);
}

function selectionChanged() {
  // Let keyboard and touch selection adjustments settle before opening actions.
  schedule(180);
}

function resetPointers() {
  activePointers.clear();
  clearTimeout(timer);
}

export function useSettledWebSelection(enabled: boolean, callback: (range: Range, text: string) => void) {
  const onSelection = useEffectEvent(callback);
  useEffect(() => {
    if (Platform.OS !== 'web' || !enabled) return;
    if (!listeners.size) {
      document.addEventListener('pointerdown', pointerDown, true);
      window.addEventListener('pointerup', pointerUp, true);
      window.addEventListener('pointercancel', pointerUp, true);
      window.addEventListener('blur', resetPointers);
      document.addEventListener('selectionchange', selectionChanged);
    }
    listeners.add(onSelection);
    return () => {
      listeners.delete(onSelection);
      if (listeners.size) return;
      document.removeEventListener('pointerdown', pointerDown, true);
      window.removeEventListener('pointerup', pointerUp, true);
      window.removeEventListener('pointercancel', pointerUp, true);
      window.removeEventListener('blur', resetPointers);
      document.removeEventListener('selectionchange', selectionChanged);
      resetPointers();
    };
  }, [enabled]);
}
