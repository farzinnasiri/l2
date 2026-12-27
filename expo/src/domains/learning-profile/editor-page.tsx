import { Save, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Label, useColors } from '@/components/ui';
import { KeyboardAvoidingView } from '@/platform/keyboard/keyboard';
import { uiLayout } from '@/theme/layout';

export function EditorPage({ title, saving, disabled, error, onCancel, onSave, children }: {
  title: string; saving: boolean; disabled: boolean; error: string; onCancel: () => void; onSave: () => void; children: ReactNode;
}) {
  const p = useColors();
  const idle = disabled || saving;
  return <KeyboardAvoidingView style={[styles.fill, { backgroundColor: p.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View style={[styles.bar, { borderBottomColor: p.border }]}>
      <View style={styles.barInner}>
        <Pressable accessibilityRole="button" disabled={saving} accessibilityState={{ disabled: saving }} style={styles.action} onPress={onCancel}>
          <X color={p.muted} size={16} /><Label variant="caption">Cancel</Label>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={idle} accessibilityState={{ disabled: idle }} onPress={onSave}
          style={[styles.action, styles.save, { backgroundColor: p.accent, opacity: idle ? 0.45 : 1 }]}>
          <Save size={16} color={p.onAccent} /><Label variant="caption" color={p.onAccent}>{saving ? 'Saving…' : 'Save'}</Label>
        </Pressable>
      </View>
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" pointerEvents={saving ? 'none' : 'auto'}
      style={styles.fill} contentContainerStyle={styles.content}>
      <Label variant="title" style={styles.title}>{title}</Label>
      {children}
      {error ? <Label color={p.danger} variant="caption" accessibilityLiveRegion="assertive">{error}</Label> : null}
    </ScrollView>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  fill: { flex: 1, minHeight: 0 },
  bar: { borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 9, paddingHorizontal: uiLayout.mobileGutter },
  barInner: { alignSelf: 'center', width: '100%', maxWidth: uiLayout.collectionWidth, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  action: { minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 6 },
  save: { borderRadius: 12, paddingHorizontal: 12 },
  content: { width: '100%', maxWidth: uiLayout.collectionWidth, alignSelf: 'center', padding: uiLayout.mobileGutter, paddingTop: 28, paddingBottom: 32, gap: 12 },
  title: { marginBottom: 12 },
});
