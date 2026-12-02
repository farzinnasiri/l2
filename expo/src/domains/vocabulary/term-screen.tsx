import { useCallback, useRef, useState } from "react";
import { useConvexAuth, useQuery } from "convex/react";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator } from "react-native";
import { api } from "@backend/_generated/api";
import type { Id } from "@backend/_generated/dataModel";
import { Button, Label, Screen } from "@/components/ui";
import { useL2 } from "@/shell/l2-provider";
import { TermEditor } from "./term-editor";
import { TermView } from "./term-view";
import { goBack, goToTab } from '@/shell/navigation';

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
    goBack("/library");
  }

  if (loading || auth.isLoading) return <Screen><ActivityIndicator accessibilityLabel="Loading" /></Screen>;
  if (!learningProfileId || !auth.isAuthenticated || !id) {
    return (
      <Screen title="Not available">
        <Label>This word isn’t available.</Label>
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
      onRemoved={() => { if (focused.current) goToTab("/library"); }}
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
  const [editing, setEditing] = useState(false);

  if (term === undefined) return <Screen><ActivityIndicator accessibilityLabel="Loading" /></Screen>;
  if (!term || term.isArchived) {
    return (
      <Screen title="Not in your Library">
        <Label variant="muted">This word isn’t in your Library any more.</Label>
        <Button label="Back" onPress={onClose} />
      </Screen>
    );
  }

  return editing
    ? <TermEditor initial={term} learningProfileId={learningProfileId}
      onCancel={() => setEditing(false)} onSave={() => setEditing(false)} onRemoved={onRemoved} />
    : <TermView term={term} learningProfileId={learningProfileId} onBack={onClose} onEdit={() => setEditing(true)} onRemoved={onRemoved} />;
}
