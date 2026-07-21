"use client";

import { usePathname } from "next/navigation";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { FEATURES } from "@/constants/features";
import { DraggableL2Companion } from "@/platform/sensory/l2-face/draggable-l2-companion";
import { L2Face } from "@/platform/sensory/l2-face/l2-face";
import { useL2ExpressionSequence } from "@/platform/sensory/l2-face/use-l2-expression-sequence";
import type { L2Expression } from "@/platform/sensory/model";
import { shouldShowFloatingDock } from "@/shell/navigation-visibility";

function restingExpression(pathname: string): L2Expression {
  if (pathname.startsWith("/practice")) return "thinking";
  if (pathname.startsWith("/feed")) return "wideEyed";
  if (pathname.startsWith("/term/")) return "thinking";
  return "happy";
}

export function PersistentL2Companion() {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const visible = FEATURES.COACH_FACE_ENABLED && pathname !== "/chat" && pathname !== "/home" && shouldShowFloatingDock({
    pathname,
    authLoading: loading,
    signedIn: Boolean(user),
  });
  const expression = useL2ExpressionSequence({
    target: "global-companion",
    settleExpression: restingExpression(pathname),
  });

  if (!visible) return null;

  return (
    <DraggableL2Companion>
      <L2Face expression={expression} size="guide" />
    </DraggableL2Companion>
  );
}
