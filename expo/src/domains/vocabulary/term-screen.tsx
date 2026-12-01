import { useCallback, useRef } from "react";
import { useConvexAuth, useQuery } from "convex/react";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator } from "react-native";
import { api } from "@backend/_generated/api";
import type { Id } from "@backend/_generated/dataModel";
import { Button, Label, Screen } from "@/components/ui";
import { useL2 } from "@/shell/l2-provider";
import { TermEditor } from "./term-editor";

export function TermScreen() {
  const { id, activity } = useLocalSearchParams<{ id: string; activity?: string }>();
  const { learningProfileId, loading } = useL2();
  const auth = useConvexAuth();
  const router = useRouter();
  const focused = useRef(false);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; };
  }, []));

  function close() {
    if (!focused.current) return;
    if (router.canGoBack()) router.back();
    else router.replace("/library");
  }

  if (loading || auth.isLoading) return <Screen title="Term"><ActivityIndicator accessibilityLabel="Loading term" /></Screen>;
  if (!learningProfileId || !auth.isAuthenticated || !id) {
    return (
      <Screen title="Term">
        <Label>This term is unavailable.</Label>
        <Button label="Library" onPress={close} />
      </Screen>
    );
  }
  if (id === "new") {
    return (
      <TermEditor
        key={`${learningProfileId}:new:${activity ?? ""}`}
        learningProfileId={learningProfileId}
        activityId={activity as Id<"masteryMissions"> | undefined}
        onCancel={close}
        onSave={(term) => {
          if (focused.current) router.replace({ pathname: "/term/[id]", params: { id: term._id } });
        }}
      />
    );
  }
  return (
    <TermDetail
      key={`${learningProfileId}:${id}`}
      id={id as Id<"terms">}
      learningProfileId={learningProfileId}
      onClose={close}
      onRemoved={() => { if (focused.current) router.replace("/library"); }}
    />
  );
}

function TermDetail({ id, learningProfileId, onClose, onRemoved }: {
  id: Id<"terms">;
  learningProfileId: Id<"learningProfiles">;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const term = useQuery(api.domains.vocabulary.interface.get, { id, learningProfileId });

  if (term === undefined) return <Screen title="Term"><ActivityIndicator accessibilityLabel="Loading term" /></Screen>;
  if (!term || term.isArchived) {
    return (
      <Screen title="Term unavailable">
        <Label variant="muted">This term isn’t in your active Library.</Label>
        <Button label="Back" onPress={onClose} />
      </Screen>
    );
  }

  return <TermEditor initial={term} learningProfileId={learningProfileId}
    onCancel={onClose} onRemoved={onRemoved} />;
}
