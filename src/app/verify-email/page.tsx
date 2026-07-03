"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function VerifyEmailPage() {
    const router = useRouter();

    useEffect(() => {
        router.replace("/");
    }, [router]);

    return (
        <div className="flex h-screen items-center justify-center">
            <div className="animate-pulse text-muted-foreground">Redirecting...</div>
        </div>
    );
}
