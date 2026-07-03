"use client";

import { useAuth } from "@/components/auth-context";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { TermList } from "@/components/term-list";
import { AddTermModal } from "@/components/add-term-modal";
import { SettingsDialog } from "@/components/settings-dialog";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Term } from "@/types";
import ProtectedRoute from "@/components/protected-route";

function getInitials(name?: string | null, email?: string | null) {
  const source = name || email || "L2";
  const words = source.split(/[\s@._-]+/).filter(Boolean);
  return words.slice(0, 2).map((word) => word[0]?.toUpperCase()).join("") || "L2";
}

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [latestTerm, setLatestTerm] = useState<Term | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return <div className="flex h-screen items-center justify-center">Loading...</div>;
  }

  return (
    <ProtectedRoute>
      <main className="container mx-auto p-4 max-w-2xl min-h-screen pb-24">
        <header className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold">L2</h1>
          <div className="flex gap-2 items-center">
            <Avatar className="size-9 border border-border shadow-sm">
              <AvatarImage src={user.imageUrl} alt={user.displayName || user.email || "User avatar"} />
              <AvatarFallback className="text-xs font-semibold">
                {getInitials(user.displayName, user.email)}
              </AvatarFallback>
            </Avatar>
            <SettingsDialog />
            <Button variant="outline" size="sm" onClick={() => router.push("/practice")}>
              Practice
            </Button>
          </div>
        </header>

        <TermList uid={user.uid} latestTerm={latestTerm} />

        <div className="fixed bottom-6 right-6 flex flex-col gap-4 z-50">
          <AddTermModal uid={user.uid} onTermAdded={setLatestTerm} />
        </div>


      </main>
    </ProtectedRoute>
  );
}
