import type { ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';

// Browsers resize the visual viewport themselves.
export { KeyboardAvoidingView } from 'react-native';
export function KeyboardProvider({ children }: { children: ReactNode }) {
  return children;
}
export function KeyboardStickyView({ offset: _offset, ...props }: ViewProps & { offset?: { closed?: number; opened?: number } }) {
  return <View {...props} />;
}
