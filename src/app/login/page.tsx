"use client";

import { useAuth } from "@/components/auth-context";
import { Button } from "@/components/ui/button";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
    const { signInWithGoogle, user, loading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (user && !loading) {
            router.push("/");
        }
    }, [user, loading, router]);

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center">
                Loading...
            </div>
        );
    }

    return (
        <div className="flex h-screen items-center justify-center bg-background">
            <div className="mx-auto flex w-full flex-col justify-center space-y-6 sm:w-[350px] p-4">
                <div className="flex flex-col space-y-2 text-center">
                    <h1 className="text-2xl font-semibold tracking-tight">L2 Library</h1>
                    <p className="text-sm text-muted-foreground">
                        Sign in to start learning
                    </p>
                </div>
                <Button onClick={signInWithGoogle} variant="outline" className="w-full">
                    Sign In with Google
                </Button>
            </div>
        </div>
    );
}
