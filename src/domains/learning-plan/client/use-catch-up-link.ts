"use client";
import { useCallback, useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { toast } from "sonner";

export function useCatchUpLink() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { learningProfileId, profiles, loading, activateLearningProfile } =
    useLanguage();
  const switching = useRef<string | null>(null);
  const requestedProfile = params.get("catchUpProfile");
  const intent = params.get("catchUp");
  const close = useCallback(() => {
    const next = new URLSearchParams(params.toString());
    next.delete("catchUp");
    next.delete("catchUpProfile");
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, {
      scroll: false,
    });
  }, [params, pathname, router]);
  useEffect(() => {
    if (
      !intent ||
      !requestedProfile ||
      loading ||
      !learningProfileId ||
      learningProfileId === requestedProfile ||
      switching.current === requestedProfile
    )
      return;
    const owned = profiles.find(
      (profile) => profile.learningProfileId === requestedProfile,
    );
    if (!owned) {
      toast.error("This Journey isn't available in your account.");
      close();
      return;
    }
    switching.current = requestedProfile;
    void activateLearningProfile(owned.learningProfileId)
      .catch(() => {
        toast.error("Couldn't open that learning profile.");
        close();
      })
      .finally(() => {
        switching.current = null;
      });
  }, [
    intent,
    requestedProfile,
    loading,
    learningProfileId,
    profiles,
    activateLearningProfile,
    close,
  ]);
  return {
    mode:
      intent &&
      learningProfileId &&
      (!requestedProfile || learningProfileId === requestedProfile)
        ? intent === "settings"
          ? ("settings" as const)
          : ("open" as const)
        : null,
    close,
  };
}
