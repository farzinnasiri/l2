import { useMutation } from 'convex/react';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import { Button, Label } from '@/components/ui';
import { enablePush, pushPermission, type PushPermission } from '@/platform/notifications/push';
import { space } from '@/theme/tokens';

export function NotificationOffer() {
  const register = useMutation(api.domains.notifications.interface.registerDevice);
  const [permission, setPermission] = useState<PushPermission>('unavailable');
  useEffect(() => {
    let active = true;
    void pushPermission().then(next => { if (active) setPermission(next); });
    return () => { active = false; };
  }, []);
  if (permission !== 'undetermined') return null;
  return <View style={styles.offer}>
    <Label variant="caption" style={styles.copy}>Want a message from L2 if you miss a day? You can reply right from it.</Label>
    <Button label="Notify me" variant="secondary" onPress={() => void enablePush(register).then(setPermission)} />
  </View>;
}

const styles = StyleSheet.create({
  offer: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  copy: { flex: 1 },
});
