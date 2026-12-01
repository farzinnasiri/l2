import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions, type ViewStyle } from "react-native";
import { useFocusEffect, useIsFocused, useLocalSearchParams, useRouter, type ErrorBoundaryProps } from "expo-router";
import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { Archive, ArchiveRestore, Bookmark, BookmarkCheck, BookOpen, Check, FileText, FlaskConical, Pencil, Plus, Trash2, X } from "lucide-react-native";
import Animated, { FadeIn, FadeOut, FadeOutLeft, LinearTransition, ReduceMotion, useReducedMotion } from "react-native-reanimated";

import { api } from "@backend/_generated/api";
import type { Id } from "@backend/_generated/dataModel";
import { READING_CONFIG } from "@l2/domains/reading/config";
import { readingFromDoc } from "@l2/domains/reading/client/projections";
import { resolveAdaptivePhrase, type AdaptiveCopyId } from "@l2/domains/learning-profile/adaptive-copy";
import { FEATURES } from "@l2/constants/features";

import { Button, Card, Label, Screen, useColors } from "@/components/ui";
import { CollectionAddButton, CollectionPaper, collectionScrollClearance } from "@/components/collection-header";
import { LanguageProfileSwitcher } from "@/domains/learning-profile/language-profile-switcher";
import { useL2 } from "@/shell/l2-provider";
import { useInteractionSound } from "@/platform/audio/interaction-sound";
import { uiLayout } from "@/theme/layout";
import { motionTiming } from "@/theme/motion";
import { feedTabs, readingMinutes } from "./reader-model";
import { ReadingImport } from "./reading-import";
import { ReadingCompanion } from "./reading-coach";
import { ReadingIcon, ReadingTile } from "./reading-tile";

const tabIcons = [BookOpen, FileText, FlaskConical, Archive, Bookmark] as const;
const tabCopy = ["Today", "Imports", "ReadingLab", "Archive", "Bookmarks"] as const;
const fast = motionTiming("fast");
const listExit = FadeOutLeft.withInitialValues({ transform: [{ translateX: 0 }] })
  .duration(fast.duration).easing(fast.easing).reduceMotion(ReduceMotion.System);
const fadeOut = FadeOut.duration(fast.duration).easing(fast.easing);
const fadeIn = FadeIn.duration(fast.duration).easing(fast.easing);
const listLayout = LinearTransition.duration(fast.duration).easing(fast.easing).reduceMotion(ReduceMotion.System);

export function ReadingErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <Screen title={READING_CONFIG.featureName}>
      <Label variant="muted">Could not load this Reading. Please try again.</Label>
      <Button label="Try again" onPress={() => void retry()} />
    </Screen>
  );
}

export function FeedScreen() {
  const { user, learningProfileId, loading } = useL2();
  if (loading) return <Screen title={READING_CONFIG.featureName}><ActivityIndicator /></Screen>;
  if (!user || !learningProfileId) {
    return <Screen title={READING_CONFIG.featureName}><Label variant="muted">Choose a Learning Profile to see your Readings.</Label></Screen>;
  }
  return <Feed key={learningProfileId} learningProfileId={learningProfileId} />;
}

function Feed({ learningProfileId }: { learningProfileId: Id<"learningProfiles"> }) {
  const colors = useColors();
  const { profile } = useL2();
  const wide = useWindowDimensions().width >= 640;
  const focused = useIsFocused();
  const feedSurface = useRef<ComponentRef<typeof View>>(null);
  useLayoutEffect(() => {
    const node = feedSurface.current;
    if (Platform.OS === "web" && node instanceof HTMLElement) node.toggleAttribute("inert", !focused);
  }, [focused]);
  const reduceMotion = useReducedMotion();
  const play = useInteractionSound();
  const router = useRouter();
  const params = useLocalSearchParams<{ reading?: string; activity?: string }>();
  const [tab, setTab] = useState<(typeof feedTabs)[number]>(feedTabs[0]);
  const [importOpen, setImportOpen] = useState(false);
  const [deleted, setDeleted] = useState<RemovedReading[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState<{ id: Id<"digestItems">; text: string }>();
  const pending = useRef(false);
  const opened = useRef("");
  const content = useRef<ComponentRef<typeof ScrollView>>(null);
  const rail = useRef<ComponentRef<typeof ScrollView>>(null);
  const tabOffsets = useRef<Record<string, number>>({});
  const previousFocus = useRef<HTMLElement | null>(null);
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== "web" || !previousFocus.current) return;
    const target = previousFocus.current;
    previousFocus.current = null;
    const frame = requestAnimationFrame(() => {
      if (target.isConnected) target.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, []));
  const filter = tab.filter;
  const readings = useQuery(api.domains.reading.interface.list,
    filter !== "lab" ? { learningProfileId, filter } : "skip");
  const lab = usePaginatedQuery(api.domains.reading.lab_interface.listReadySessions,
    filter === "lab" ? { learningProfileId } : "skip", { initialNumItems: 20 });
  const restore = useMutation(api.domains.reading.interface.restoreFromArchive);
  const remove = useMutation(api.domains.reading.interface.softDelete);
  const undo = useMutation(api.domains.reading.interface.undoDelete);
  const rename = useMutation(api.domains.reading.interface.updateTitle);
  const toggleBookmark = useMutation(api.domains.reading.interface.toggleBookmark);
  const openActivity = useMutation(api.domains.learning_plan.interface.openActivity);

  const resolve = (id: AdaptiveCopyId) => resolveAdaptivePhrase(id, profile?.learningLanguage ?? "it", profile?.proficiencyLevel ?? 1).text;
  const emptyCopy = tabCopy[feedTabs.indexOf(tab)];

  const clearDeleted = useCallback((id: Id<"digestItems">) => {
    setDeleted((removed) => removed.filter((reading) => reading.id !== id));
  }, []);

  useEffect(() => {
    content.current?.scrollTo({ y: 0, animated: false });
  }, [filter]);

  const rememberReaderFocus = useCallback(() => {
    if (Platform.OS !== "web") return;
    const active = document.activeElement;
    const surface = feedSurface.current;
    if (surface instanceof HTMLElement) {
      previousFocus.current = active instanceof HTMLElement && active !== document.body ? active : surface;
    }
  }, []);

  const openReading = useCallback((id: string, kind?: "lab", activity?: string) => {
    if (!previousFocus.current) rememberReaderFocus();
    router.push({ pathname: "/reading/[id]", params: { id, kind, activity } });
  }, [rememberReaderFocus, router]);

  useEffect(() => {
    const target = params.activity ? `activity:${params.activity}` : params.reading;
    if (!target || target === opened.current) return;
    opened.current = target;
    if (params.activity) {
      const activity = params.activity;
      void openActivity({ learningProfileId, activityId: activity as Id<"masteryMissions"> })
        .then((launch) => {
          if (launch.kind !== "reading") throw new Error("Invalid Reading activity");
          openReading(launch.readingId, undefined, activity);
        })
        .catch(() => setError("Could not open this Reading activity."));
    } else if (params.reading) {
      setTab(feedTabs[1]);
      openReading(params.reading);
    }
  }, [learningProfileId, openActivity, openReading, params.activity, params.reading]);

  async function act(key: string, message: string, operation: () => Promise<unknown>, cue: Parameters<typeof play>[0] = "interaction.confirm") {
    if (pending.current) return;
    pending.current = true;
    setBusy(key);
    setError("");
    try {
      await operation();
      play(cue);
    } catch {
      play("notification.error");
      setError(message);
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }

  function openImport() {
    rememberReaderFocus();
    setImportOpen(true);
  }

  const isLoading = filter === "lab" ? lab.status === "LoadingFirstPage" : readings === undefined;
  const isEmpty = filter === "lab" ? lab.results.length === 0 : readings?.length === 0;
  const companion = filter === "lab"
    ? { kind: "reading_lab_list" as const, readingLabSessionIds: lab.results.slice(0, 5).map((s) => s._id) }
    : { kind: "reading_list" as const, filter, readingIds: (readings ?? []).slice(0, 5).map((d) => d._id) };

  return (
    <View ref={feedSurface} tabIndex={-1} style={styles.screen} pointerEvents={focused ? "auto" : "none"}
      accessibilityElementsHidden={!focused} importantForAccessibility={focused ? "auto" : "no-hide-descendants"}>
      <CollectionPaper />
      <View style={[styles.header, webHeaderBlur, { backgroundColor: colors.background + "e6", borderColor: colors.border }]}>
        <View style={styles.headerContent}>
          <View style={styles.headerRow}>
            <View style={styles.heading}>
              <Label variant="title" style={styles.title}>{READING_CONFIG.featureName}</Label>
              <Label variant="caption" style={styles.subtitle}>{resolve("feed.subtitle")}</Label>
            </View>
            <View style={styles.headerActions}>
              <LanguageProfileSwitcher style={styles.languageSwitcher} />
              {wide && FEATURES.READING_IMPORT_ENABLED && <Pressable accessibilityRole="button" onPress={openImport}
                style={({ pressed }) => [styles.wideAdd, { backgroundColor: colors.accent, opacity: pressed ? 0.8 : 1 }]}>
                <Plus size={16} color={colors.onAccent} />
                <Label color={colors.onAccent} style={styles.tabLabel}>Add reading</Label>
              </Pressable>}
            </View>
          </View>
          <ScrollView ref={rail} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.tabs, wide && styles.tabsWide]}>
          {feedTabs.map((item, index) => {
            const Icon = tabIcons[index];
            const selected = filter === item.filter;
            const tint = selected ? colors.onAccent : colors.muted;
            return (
              <Pressable
                key={item.filter} accessibilityRole="button" accessibilityState={{ selected }}
                onLayout={({ nativeEvent }) => { tabOffsets.current[item.filter] = nativeEvent.layout.x; }}
                onPress={() => {
                  setTab(item);
                  setTitleDraft(undefined);
                  setError("");
                }}
                onFocus={() => {
                  if (Platform.OS === "web") return;
                  const offset = tabOffsets.current[item.filter];
                  if (offset !== undefined) rail.current?.scrollTo({ x: Math.max(0, offset - 16), animated: !reduceMotion });
                }}
                style={({ pressed }) => [styles.tab, {
                  backgroundColor: selected ? colors.accent : pressed ? colors.mutedSurface : colors.background,
                  borderColor: selected ? colors.accent : colors.border,
                  opacity: pressed ? 0.8 : 1,
                }]}>
                <Icon size={16} color={tint} />
                <Label color={tint} style={styles.tabLabel}>{item.label}</Label>
              </Pressable>
            );
          })}
          </ScrollView>
        </View>
      </View>
      <ScrollView ref={content} keyboardShouldPersistTaps="handled" style={styles.screen} contentContainerStyle={styles.content}>
        {isLoading && <ActivityIndicator color={colors.muted} size="large" style={styles.empty} />}
        {!isLoading && isEmpty && (
          <Animated.View entering={fadeIn} style={styles.empty}>
            <Card variant="raised" style={styles.emptyIcon}><BookOpen size={40} color={colors.muted} /></Card>
            <Label variant="heading" style={styles.emptyTitle}>{resolve(`feed.empty${emptyCopy}Title`)}</Label>
            <Label variant="muted" style={styles.emptyText}>{resolve(`feed.empty${emptyCopy}Body`)}</Label>
          </Animated.View>
        )}
        {filter === "lab" ? lab.results.map((session) => (
          <ReadingTile key={session._id} title={session.title ?? session.topic ?? "Untitled reading"} hook={session.hook}
            medium={session.request.format.replace(/_/g, " ")} minutes={readingMinutes(session.estimatedReadTime ?? 60)}
            progress={session.consumedAt ? 100 : session.readProgress ?? 0} complete={!!session.consumedAt}
            inProgress={!!session.readProgress}
            onOpen={() => openReading(session._id, "lab")}
            sideAction={<View pointerEvents="none" style={[styles.labIcon, { backgroundColor: colors.accentSoft }]}><FlaskConical size={16} color={colors.accent} /></View>} />
        )) : readings?.map((doc) => {
          const reading = readingFromDoc(doc);
          const medium = reading.medium?.startsWith("story_")
            ? `story ${reading.medium.slice(6)}`
            : reading.origin === "imported"
              ? reading.importKind === "images" ? "photos" : reading.importKind ?? "imported"
              : reading.medium?.replace(/_/g, " ");
          const source = reading.sources?.[0];
          const isEditing = titleDraft?.id === doc._id;
          const saving = busy === `rename:${doc._id}`;
          const save = () => {
            if (!isEditing) return;
            const title = titleDraft.text.trim();
            if (!title) return;
            if (title === reading.title) { setTitleDraft(undefined); return; }
            void act(`rename:${doc._id}`, "Couldn’t rename this reading.", async () => {
              await rename({ id: doc._id, title });
              setTitleDraft(undefined);
            });
          };
          return (
            <Animated.View key={doc._id} layout={listLayout} exiting={reduceMotion ? fadeOut : listExit}>
              <ReadingTile title={reading.title} hook={reading.hook} medium={medium} minutes={readingMinutes(reading.estimatedReadTime)}
                complete={reading.status === "complete"} progress={reading.readProgress}
                inProgress={reading.status === "in_progress" || reading.readProgress > 0}
                source={source && (source.publisher || "source")}
                pending={busy === `remove:${doc._id}`}
                onOpen={() => openReading(doc._id)}
                titleEditor={isEditing && <>
                  <TextInput autoFocus accessibilityLabel="Reading title" value={titleDraft.text} maxLength={160}
                    returnKeyType="done" onSubmitEditing={save} editable={!saving}
                    onKeyPress={({ nativeEvent }) => { if (!saving && nativeEvent.key === "Escape") setTitleDraft(undefined); }}
                    onChangeText={(value) => setTitleDraft({ id: doc._id, text: value })}
                    style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]} />
                  <ReadingIcon targetSize={40} label="Save title" Icon={Check} disabled={saving || !titleDraft.text.trim()} onPress={save} />
                  <ReadingIcon targetSize={40} label="Cancel title editing" Icon={X} disabled={saving} onPress={() => setTitleDraft(undefined)} />
                </>}
                editAction={<ReadingIcon targetSize={40} label={`Rename ${reading.title}`} Icon={Pencil} size={14} disabled={!!busy}
                  onPress={() => setTitleDraft({ id: doc._id, text: reading.title })} />}
                sideAction={<ReadingIcon targetSize={40} label={`Bookmark ${reading.title}`} Icon={reading.isBookmarked ? BookmarkCheck : Bookmark}
                  selected={reading.isBookmarked} size={20} tone="warning" disabled={!!busy}
                  onPress={() => void act(`bookmark:${doc._id}`, "Couldn’t update this bookmark.", () => toggleBookmark({ id: doc._id }), "interaction.toggle")} />}
                footerActions={<>
                  {filter === "archived" && <ReadingIcon targetSize={40} label={`Restore ${reading.title} and reset reading progress`} Icon={ArchiveRestore} disabled={!!busy}
                    onPress={() => void act(`restore:${doc._id}`, "Couldn’t restore this reading.", () => restore({ id: doc._id }))} />}
                  <ReadingIcon targetSize={40} label={`Remove ${reading.title}`} Icon={Trash2} tone="danger" disabled={!!busy}
                    onPress={() => void act(`remove:${doc._id}`, "Couldn’t remove this reading.", async () => {
                      await remove({ id: doc._id });
                      setDeleted((removed) => [...removed, { id: doc._id, title: reading.title }]);
                    }, "interaction.subtle")} />
                </>} />
            </Animated.View>
          );
        })}
        {filter === "lab" && (lab.status === "CanLoadMore" || lab.status === "LoadingMore") && (
          <View style={{ alignSelf: "center" }}>
            <Button label={lab.status === "LoadingMore" ? "Loading…" : "Load more"} disabled={lab.status === "LoadingMore"}
              variant="secondary" onPress={() => lab.loadMore(20)} />
          </View>
        )}
      </ScrollView>
      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.companionLayer, !wide && styles.mobileCompanion]}>
        <ReadingCompanion learningProfileId={learningProfileId} surface={companion} suspended={importOpen || !focused} docked />
      </View>
      {!wide && FEATURES.READING_IMPORT_ENABLED && <CollectionAddButton label="Add reading" onPress={openImport} />}
      {(deleted.length > 0 || error) && <View pointerEvents="box-none" style={styles.toastLane}>
        {deleted.map((reading) => (
          <RemovalToast key={reading.id} reading={reading} disabled={!!busy} onExpire={clearDeleted}
            onUndo={() => void act("undo", "Couldn’t restore this reading.", async () => {
              await undo({ id: reading.id });
              clearDeleted(reading.id);
            })} />
        ))}
        {!!error && <Animated.View entering={fadeIn} exiting={fadeOut}>
          <Card variant="raised" style={styles.toast}>
            <View accessibilityLiveRegion="polite" style={styles.toastText}><Label color={colors.danger}>{error}</Label></View>
            <ReadingIcon targetSize={40} label="Dismiss error" Icon={X} onPress={() => setError("")} />
          </Card>
        </Animated.View>}
      </View>}
      {FEATURES.READING_IMPORT_ENABLED && <ReadingImport
        open={importOpen}
        learningProfileId={learningProfileId}
        onClose={() => setImportOpen(false)}
        onDismissDraft={() => { previousFocus.current = null; }}
        onImported={(id) => {
          setImportOpen(false);
          setTab(feedTabs[1]);
          openReading(id);
        }}
      />}
    </View>
  );
}

type RemovedReading = { id: Id<"digestItems">; title: string };

function RemovalToast({ reading, disabled, onExpire, onUndo }: {
  reading: RemovedReading; disabled: boolean; onExpire: (id: Id<"digestItems">) => void; onUndo: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(() => onExpire(reading.id), 8000);
    return () => clearTimeout(timer);
  }, [onExpire, reading.id]);
  return (
    <Animated.View entering={fadeIn} exiting={fadeOut}>
      <Card variant="raised" style={styles.toast}>
        <View accessibilityLiveRegion="polite" style={styles.toastText}>
          <Label>Reading removed</Label>
          <Label variant="caption">{reading.title}</Label>
        </View>
        <Button label="Undo" variant="secondary" disabled={disabled} onPress={onUndo} />
      </Card>
    </Animated.View>
  );
}

const webHeaderBlur = Platform.OS === "web" ? { backdropFilter: "blur(24px)" } as ViewStyle : undefined;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: "100%", maxWidth: uiLayout.collectionWidth, alignSelf: "center", paddingTop: 24, paddingHorizontal: uiLayout.mobileGutter, paddingBottom: collectionScrollClearance, gap: 12 },
  header: { borderBottomWidth: StyleSheet.hairlineWidth, zIndex: 1 },
  headerContent: { width: "100%", maxWidth: uiLayout.collectionWidth, alignSelf: "center", padding: uiLayout.mobileGutter, gap: 16 },
  headerRow: { flexDirection: "row", alignItems: "flex-start", gap: 16 },
  heading: { flex: 1, minWidth: 0 },
  title: { fontFamily: "Inter-Bold", fontSize: 24, lineHeight: 32, letterSpacing: -0.5 },
  subtitle: { fontFamily: "Inter-SemiBold", fontSize: 12, lineHeight: 16 },
  companionLayer: { zIndex: 54 },
  mobileCompanion: { top: -58 },
  languageSwitcher: { minWidth: 36, minHeight: 36, borderRadius: 18 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  tabs: { gap: 8, paddingBottom: 4, paddingRight: 4 },
  tabsWide: { paddingRight: 8 },
  tab: { minHeight: 40, flexDirection: "row", flexShrink: 0, alignItems: "center", gap: 8, paddingHorizontal: 12, borderRadius: 22, borderWidth: 1 },
  tabLabel: { fontFamily: "Inter-SemiBold", fontSize: 14, lineHeight: 20 },
  wideAdd: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: 8 },
  input: { flex: 1, minWidth: 0, minHeight: 36, borderRadius: 8, borderWidth: 1, paddingHorizontal: 8, fontFamily: "Inter-SemiBold", fontSize: 16 },
  empty: { paddingTop: 80, alignItems: "center", gap: 8 },
  emptyIcon: { width: 80, height: 80, alignItems: "center", justifyContent: "center", marginBottom: 16 },
  emptyTitle: { textAlign: "center" },
  emptyText: { maxWidth: 360, fontSize: 16, lineHeight: 24, textAlign: "center" },
  labIcon: { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 18 },
  toastLane: { position: "absolute", bottom: collectionScrollClearance, width: "100%", maxWidth: 420, paddingHorizontal: 16, alignSelf: "center", zIndex: 12, gap: 8 },
  toast: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 10 },
  toastText: { flex: 1, gap: 2 },
});
