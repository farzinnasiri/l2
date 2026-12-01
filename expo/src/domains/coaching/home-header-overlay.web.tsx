import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react-native';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { TriggerMorph } from '@l2/components/ui/trigger-morph';
import today from '@l2/domains/coaching/ui/activity-island.module.css';
import consistency from '@l2/domains/coaching/ui/chat-consistency-island.module.css';
import profile from '@l2/domains/coaching/ui/chat-profile-level-island.module.css';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useColors } from '@/theme/appearance';
import type { HomeHeaderOverlayProps } from './home-header-overlay';
import styles from './home-header-overlay.module.css';

export function HomeHeaderOverlay({ kind, open, onClose, onClosed, title, heading, children, closeLabel, trigger, avatar, dismissible = true }: HomeHeaderOverlayProps) {
  const colors = useColors();
  const play = useInteractionSound();
  const reduced = useReducedMotion();
  const origin = useRef<HTMLElement | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const previous = useRef(false);
  const theme = {
    colorScheme: colors.dark ? 'dark' : 'light',
    '--card': colors.card,
    '--foreground': colors.text,
    '--border': colors.border,
    '--muted': colors.mutedSurface,
    '--muted-foreground': colors.muted,
  } as const;
  const isUtility = kind === 'profile' || kind === 'schedule' || kind === 'inbox' || kind === 'history';

  useLayoutEffect(() => {
    if (trigger.current instanceof HTMLElement) origin.current = trigger.current;
  }, [open, trigger]);

  useEffect(() => {
    if (previous.current === open) return;
    previous.current = open;
    play(open ? 'overlay.open' : 'overlay.close');
  }, [open, play]);

  const surface = kind === 'today' ? today : consistency;
  const content = <>
    {kind === 'today' && <div className={today.sheetHandle} aria-hidden="true" />}
    <div className={`${styles.heading} ${kind === 'today' ? today.panelHeader : ''}`}>
      <Dialog.Title className={heading ? styles.srOnly : styles.title}>{title}</Dialog.Title>
      {heading}
      {dismissible && <Dialog.Close ref={closeButton} className={styles.close} aria-label={closeLabel ?? `Close ${title}`}>
        <X size={18} color={colors.text} />
      </Dialog.Close>}
    </div>
    <div className={`${isUtility ? styles.utilityBody : surface.body} ${styles.body}`}>{children}</div>
  </>;
  return <Dialog.Root open={open} onOpenChange={next => { if (!next && dismissible) onClose(); }}>
    <AnimatePresence onExitComplete={onClosed}>
      {open && <Dialog.Portal forceMount>
        <Dialog.Overlay asChild forceMount>
          <motion.div data-l2-header-overlay="" className={`${isUtility ? styles.utilityOverlay : surface.overlay} ${styles.layer} ${kind === 'exposure' ? styles.exposureScrim : ''}`} initial={{ opacity: 0 }}
            animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .16 }} />
        </Dialog.Overlay>
        <Dialog.Content asChild forceMount aria-describedby={undefined} onOpenAutoFocus={event => {
          event.preventDefault();
          requestAnimationFrame(() => closeButton.current?.focus({ preventScroll: true }));
        }} onCloseAutoFocus={event => {
          event.preventDefault();
          const node = origin.current;
          requestAnimationFrame(() => node?.isConnected && node.focus({ preventScroll: true }));
        }}>
          {kind === 'exposure'
            ? <motion.div data-l2-header-overlay="" className={styles.exposure} style={theme} initial={{ opacity: 0, scale: reduced ? 1 : .96 }}
                animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: reduced ? 1 : .96 }} transition={{ duration: .18 }}>
                {content}
              </motion.div>
            : kind === 'profile'
              ? <TriggerMorph anchor={origin} narrow className={`${profile.panel} ${styles.layer}`} style={theme}
                  persistentContent={<>
                    <Dialog.Title className={styles.srOnly}>{title}</Dialog.Title>
                    {dismissible && <Dialog.Close ref={closeButton} className={profile.avatarClose} aria-label={closeLabel ?? `Close ${title}`}>
                      {avatar}
                    </Dialog.Close>}
                  </>}><div className={profile.railSurface}>{children}</div></TriggerMorph>
            : <TriggerMorph anchor={origin} responsiveSheet
                anchorPosition={kind === 'schedule' ? 'start' : isUtility ? 'end' : undefined}
                className={`${isUtility ? styles.utilityPanel : surface.panel} ${styles.layer} ${styles.panel}`}
                style={theme} fadeContent={!reduced}>{content}</TriggerMorph>}
        </Dialog.Content>
      </Dialog.Portal>}
    </AnimatePresence>
  </Dialog.Root>;
}
