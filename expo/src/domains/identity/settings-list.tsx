import { ChevronRight } from 'lucide-react-native';
import { Children, Fragment, isValidElement, type ComponentType, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Switch, View } from 'react-native';
import { Label, useColors } from '@/components/ui';
import { radius, space } from '@/theme/tokens';

/**
 * The grouped list Settings is built from, on every platform: a quiet title, rows on one rounded surface
 * with hairlines between them, and an optional line of help under the group.
 */
export function SettingsGroup({ title, footer, children }: { title?: string; footer?: string; children: ReactNode }) {
  const p = useColors();
  const rows = Children.toArray(children).filter(isValidElement);
  return <View style={styles.group}>
    {title && <Label variant="caption" style={styles.title}>{title}</Label>}
    <View style={[styles.surface, { backgroundColor: p.text + (p.dark ? '0f' : '08') }]}>
      {rows.map((row, index) => <Fragment key={row.key ?? index}>
        {index > 0 && <View style={[styles.separator, { backgroundColor: p.border }]} />}
        {row}
      </Fragment>)}
    </View>
    {footer && <Label variant="caption" style={styles.footer}>{footer}</Label>}
  </View>;
}

type RowIcon = ComponentType<{ size: number; color: string }>;

export function SettingsRow({ icon: Icon, label, value, detail, onPress, disabled, tone = 'default', toggle, children }: {
  icon?: RowIcon;
  label: string;
  value?: string;
  detail?: string;
  onPress?: () => void;
  disabled?: boolean;
  tone?: 'default' | 'danger';
  toggle?: { value: boolean; onChange: (next: boolean) => void };
  children?: ReactNode;
}) {
  const p = useColors();
  const ink = tone === 'danger' ? p.danger : p.text;
  const line = <View style={styles.line}>
    {Icon && <View style={[styles.icon, { backgroundColor: tone === 'danger' ? p.danger + '18' : p.accentSoft }]}>
      <Icon size={17} color={tone === 'danger' ? p.danger : p.accent} />
    </View>}
    <View style={styles.copy}>
      <Label style={styles.label} color={ink} numberOfLines={1}>{label}</Label>
      {!!detail && <Label variant="caption" numberOfLines={2}>{detail}</Label>}
    </View>
    {!!value && <Label variant="muted" style={styles.value} numberOfLines={1}>{value}</Label>}
    {toggle && <Switch value={toggle.value} disabled={disabled} onValueChange={toggle.onChange} accessibilityLabel={label}
      trackColor={{ true: p.accent, false: p.border }} thumbColor={Platform.OS === 'ios' ? undefined : '#ffffff'} />}
    {onPress && <ChevronRight size={17} color={p.muted} />}
  </View>;
  const body = children ? <View style={styles.stack}>{line}{children}</View> : line;
  if (!onPress) return <View style={styles.row}>{body}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={value ? `${label}, ${value}` : label}
    accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.row, { backgroundColor: pressed ? p.text + '0d' : 'transparent', opacity: disabled ? .5 : 1 }]}>
    {body}
  </Pressable>;
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  title: { fontFamily: 'Inter-SemiBold', fontSize: 12, lineHeight: 16, letterSpacing: .4, textTransform: 'uppercase', paddingHorizontal: space.lg },
  surface: { borderRadius: radius.xl, overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: space.lg },
  footer: { paddingHorizontal: space.lg },
  row: { minHeight: 52, justifyContent: 'center', paddingHorizontal: space.lg, paddingVertical: space.sm },
  stack: { gap: space.md, paddingVertical: space.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  icon: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0, gap: 1 },
  label: { fontFamily: 'Inter-Medium', fontSize: 16, lineHeight: 21 },
  value: { maxWidth: '45%', fontSize: 15, textAlign: 'right' },
});
