import { useQuery } from 'convex/react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import { Label, useColors } from '@/components/ui';
import { space, type } from '@/theme/tokens';
import { SettingsGroup, SettingsRow } from './settings-list';
import { formatTokens, formatUsd } from './usd';

const day = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const dayAndTime = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** What the AI behind L2 has cost you: the total, each conversation, and the work that belongs to no conversation. */
export function UsageCosts() {
  const p = useColors();
  const summary = useQuery(api.domains.identity.usage_costs_interface.summary, {});
  if (!summary) return <ActivityIndicator style={styles.loading} color={p.muted} />;

  const tokens = formatTokens(summary.inputTokens + summary.outputTokens);
  const counted = summary.since === null ? 'Nothing yet.'
    : `Since ${day.format(summary.since)} · ${summary.calls.toLocaleString()} AI calls · ${tokens} tokens`;
  const unpriced = summary.unpricedCalls
    ? ` ${summary.unpricedCalls.toLocaleString()} ${summary.unpricedCalls === 1 ? 'call came' : 'calls came'} back without a price and count as $0.` : '';

  return <View style={styles.page}>
    <View style={styles.total} accessible accessibilityLabel={`Total ${formatUsd(summary.totalUsd)}. ${counted}`}>
      <Label variant="caption">Total</Label>
      <Label style={[styles.amount, { color: p.text }]}>{formatUsd(summary.totalUsd)}</Label>
      <Label variant="muted">{counted}</Label>
    </View>

    {summary.appTotalUsd !== null && <SettingsGroup footer="Every learner on L2, you included.">
      <SettingsRow label="All of L2" value={formatUsd(summary.appTotalUsd)} />
    </SettingsGroup>}

    {summary.conversations.length > 0 && <SettingsGroup title="Conversations">
      {summary.conversations.map(item => <SettingsRow key={item.bucket}
        label={item.preview ?? (item.kind === 'speaking' ? 'Speaking session' : 'Conversation')}
        detail={[dayAndTime.format(item.lastAt), ...item.features.slice(0, 3).map(line => `${line.label} ${formatUsd(line.costUsd)}`)].join(' · ')}
        value={formatUsd(item.costUsd)} />)}
    </SettingsGroup>}

    {summary.other.length > 0 && <SettingsGroup title="Outside conversations">
      {summary.other.map(item => <SettingsRow key={item.label} label={item.label}
        detail={`${item.calls.toLocaleString()} ${item.calls === 1 ? 'call' : 'calls'}`} value={formatUsd(item.costUsd)} />)}
    </SettingsGroup>}

    <Label variant="caption" style={styles.note}>
      {`Prices are what OpenRouter charged for each call. Live speaking is an estimate from OpenAI's list prices. Read-aloud audio isn't counted yet.${unpriced}`}
    </Label>
  </View>;
}

const styles = StyleSheet.create({
  page: { gap: space.xl },
  loading: { marginTop: space.xxl },
  total: { gap: space.xs, paddingHorizontal: space.lg },
  amount: { ...type.display, fontSize: 44, lineHeight: 52, letterSpacing: -1 },
  note: { paddingHorizontal: space.lg },
});
