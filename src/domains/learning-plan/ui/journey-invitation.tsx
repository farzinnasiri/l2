"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { ArrowRight, MessageCircle, Route, X } from "lucide-react";
import { toast } from "sonner";
import { createWideEvent } from "@/platform/observability/wide-events";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { EverydayJourneyStartDialog } from "@/domains/vocabulary/ui/everyday-journey-start-dialog";
import { useCatchUpClock } from "../client/use-catch-up-clock";
import styles from "./journey-invitation.module.css";

function reportFailure(profileId: string, kind: string, action: string, error: unknown) {
  createWideEvent("journey_invitation_interaction")
    .set("learning_profile.id", profileId).set("journey.kind", kind).set("invitation.action", action)
    .failure(error instanceof Error ? error : new Error(String(error))).emit();
}

const invitationApi = api.domains.learning_plan.journey_invitations_interface;
export function JourneyInvitation({ learningProfileId }: { learningProfileId: Id<"learningProfiles"> }) {
  const [refreshKey, refresh] = useState(0);
  const [everydayOpen, setEverydayOpen] = useState(false);
  const data = useQuery(invitationApi.get, { learningProfileId, refreshKey });
  const interact = useMutation(invitationApi.interact);
  const element = useRef<HTMLDivElement>(null);
  const kind = data?.recommendation;
  useCatchUpClock(data?.nextRefreshAt, refresh);
  useEffect(() => {
    const node = element.current;
    if (!kind || !node) return;
    let sent = false;
    let inView = false;
    const shown = () => {
      if (sent || !inView || document.visibilityState === "hidden") return;
      sent = true;
      void interact({ learningProfileId, kind, action: "shown" }).catch(error => { sent = false; reportFailure(learningProfileId, kind, "shown", error); });
    };
    const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; shown(); }, { threshold: 0.5 });
    observer.observe(node);
    document.addEventListener("visibilitychange", shown);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", shown); };
  }, [kind, learningProfileId, interact]);
  const act = (action: "opened" | "dismissed") => {
    if (kind) void interact({ learningProfileId, kind, action }).catch(error => { reportFailure(learningProfileId, kind, action, error); toast.error("Couldn’t update this invitation. Try again."); });
  };
  const Icon = kind === "catch_up" ? MessageCircle : Route;
  const content = <><span className={styles.icon}><Icon size={18} aria-hidden="true" /><i /><i /></span><span>{kind === "catch_up" ? "Start a Catch-up Journey" : "Try Everyday 1000"}</span><ArrowRight size={16} aria-hidden="true" /></>;
  return <>
    {kind && <div ref={element} data-journey-invitation className={styles.invitation}>
      {kind === "catch_up" ? <Link className={styles.action} href={`/home?catchUpProfile=${learningProfileId}&catchUp=open`} onClick={() => act("opened")}>{content}</Link>
        : <button className={styles.action} onClick={() => { setEverydayOpen(true); act("opened"); }}>{content}</button>}
      <button className={styles.dismiss} aria-label="Dismiss Journey invitation for seven days" onClick={() => act("dismissed")}><X size={14} /></button>
    </div>}
    <EverydayJourneyStartDialog learningProfileId={learningProfileId} open={everydayOpen} onOpenChange={setEverydayOpen} />
  </>;
}
