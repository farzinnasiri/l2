"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

// Mount with the Roleplay Session as its key so request state belongs to that session.
export function RoleplayCompletedResult({ messages, hasReview, generateReview, onRetry, children }: {
  messages: readonly { role: string; content: string }[] | undefined;
  hasReview: boolean;
  generateReview: () => Promise<unknown>;
  onRetry: () => void;
  children: ReactNode;
}) {
  const requested = useRef(false);
  const hasReplies = messages?.some(message => message.role === "user" && Boolean(message.content.trim())) === true;
  useEffect(() => {
    if (!hasReplies || hasReview || requested.current) return;
    requested.current = true;
    void generateReview().catch(error => {
      console.error("Failed to generate roleplay review:", error);
      requested.current = false;
    });
  }, [generateReview, hasReplies, hasReview]);

  if (messages === undefined || hasReplies) return children;
  return <section className="mx-auto w-full max-w-2xl rounded-2xl bg-muted/35 p-5">
    <h3 className="text-sm font-bold">No replies recorded yet</h3>
    <p className="mt-1 text-sm text-muted-foreground">
      This session ended before a reply was confirmed. There isn’t enough evidence for a review, and your language skills haven’t been graded.
    </p>
    <Button className="mt-3" onClick={onRetry}>Try another roleplay</Button>
  </section>;
}
