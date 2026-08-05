"use client";

import { usePathname } from "next/navigation";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { FEATURES } from "@/constants/features";
import { useActiveL2Surface } from "@/domains/l2-presence/client/presence-context";
import { OmnipresentCoach } from "@/domains/l2-presence/ui/omnipresent-coach";
import { shouldShowFloatingDock } from "@/shell/navigation-visibility";
import { coachSurfaceScopeKey } from "@/domains/l2-presence/model";

export function PersistentL2Companion() {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const { experience, surface, activation } = useActiveL2Surface();
  const visible = FEATURES.COACH_FACE_ENABLED
    && FEATURES.OMNIPRESENT_COACH_AI_ENABLED
    && pathname !== "/chat"
    && Boolean(experience && surface)
    && shouldShowFloatingDock({
      pathname,
      authLoading: loading,
      signedIn: Boolean(user),
    });

  if (!visible || !experience || !surface) return null;
  const scopeKey = coachSurfaceScopeKey(surface);

  return (
    <OmnipresentCoach
      key={experience.scopeKey}
      experience={experience}
      surface={surface}
      scopeKey={scopeKey}
      activation={activation}
    />
  );
}
