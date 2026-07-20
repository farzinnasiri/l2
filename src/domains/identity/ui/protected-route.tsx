"use client";

import { useAuth } from "@/domains/identity/ui/auth-context";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { FEATURES } from "@/constants/features";

interface ProtectedRouteProps {
    children: React.ReactNode;
}

/**
 * Wrapper component that enforces authentication and email verification
 * Redirects to /login if not authenticated
 * Redirects to /verify-email if email not verified (when feature is enabled)
 */
export default function ProtectedRoute({ children }: ProtectedRouteProps) {
    const { user, loading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!loading) {
            // Not authenticated - go to login
            if (!user) {
                router.push("/login");
                return;
            }

            // If email verification is required and user hasn't verified
            if (FEATURES.EMAIL_VERIFICATION_REQUIRED && !user.emailVerified) {
                router.push("/verify-email");
                return;
            }
        }
    }, [user, loading, router]);

    // Show loading state while checking auth
    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center">
                <div className="animate-pulse text-muted-foreground">Loading...</div>
            </div>
        );
    }

    // If not authenticated or email not verified, don't render children
    if (!user || (FEATURES.EMAIL_VERIFICATION_REQUIRED && !user.emailVerified)) {
        return null;
    }

    return <>{children}</>;
}
