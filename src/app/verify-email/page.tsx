"use client";

import { useAuth } from "@/components/auth-context";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Mail, RefreshCw, CheckCircle2 } from "lucide-react";
import { FEATURES } from "@/constants/features";

export default function VerifyEmailPage() {
    const { user, loading, resendVerificationEmail, logout } = useAuth();
    const router = useRouter();
    const [isResending, setIsResending] = useState(false);
    const [resendSuccess, setResendSuccess] = useState(false);
    const [resendError, setResendError] = useState("");
    const [checkingVerification, setCheckingVerification] = useState(false);

    useEffect(() => {
        // If feature is disabled, redirect to home
        if (!FEATURES.EMAIL_VERIFICATION_REQUIRED) {
            router.push("/");
            return;
        }

        // If not logged in, redirect to login
        if (!loading && !user) {
            router.push("/login");
            return;
        }

        // If email is already verified, redirect to home
        if (user?.emailVerified) {
            router.push("/");
        }
    }, [user, loading, router]);

    const handleResendEmail = async () => {
        setIsResending(true);
        setResendError("");
        setResendSuccess(false);

        try {
            await resendVerificationEmail();
            setResendSuccess(true);
        } catch (error: any) {
            setResendError("Failed to resend email. Please try again.");
        } finally {
            setIsResending(false);
        }
    };

    const handleCheckVerification = async () => {
        setCheckingVerification(true);
        try {
            // Reload user to get latest emailVerified status
            await user?.reload();

            // Check if verified now
            if (user?.emailVerified) {
                router.push("/");
            } else {
                setResendError("Email not verified yet. Please check your inbox.");
            }
        } catch (error) {
            setResendError("Failed to check verification status.");
        } finally {
            setCheckingVerification(false);
        }
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center">
                <div className="animate-pulse text-muted-foreground">Loading...</div>
            </div>
        );
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-background p-4">
            <div className="w-full max-w-md space-y-6">
                <div className="flex flex-col items-center space-y-4 text-center">
                    <div className="rounded-full bg-primary/10 p-4">
                        <Mail className="h-12 w-12 text-primary" />
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight">Verify Your Email</h1>
                    <p className="text-sm text-muted-foreground">
                        We've sent a verification link to <span className="font-medium text-foreground">{user?.email}</span>
                    </p>
                </div>

                <div className="space-y-4 rounded-lg border bg-card p-6">
                    <div className="space-y-2">
                        <h3 className="font-medium">What's next?</h3>
                        <ol className="space-y-2 text-sm text-muted-foreground">
                            <li className="flex items-start">
                                <span className="mr-2">1.</span>
                                <span>Check your email inbox (and spam folder)</span>
                            </li>
                            <li className="flex items-start">
                                <span className="mr-2">2.</span>
                                <span>Click the verification link in the email</span>
                            </li>
                            <li className="flex items-start">
                                <span className="mr-2">3.</span>
                                <span>Return here and click "I've Verified My Email"</span>
                            </li>
                        </ol>
                    </div>
                </div>

                {resendSuccess && (
                    <div className="rounded-lg border border-green-500/20 bg-green-500/10 p-3 text-center">
                        <div className="flex items-center justify-center gap-2 text-sm text-green-600 dark:text-green-400">
                            <CheckCircle2 className="h-4 w-4" />
                            <span>Verification email sent!</span>
                        </div>
                    </div>
                )}

                {resendError && (
                    <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive text-center">
                        {resendError}
                    </div>
                )}

                <div className="space-y-3">
                    <Button
                        onClick={handleCheckVerification}
                        className="w-full"
                        disabled={checkingVerification}
                    >
                        {checkingVerification ? "Checking..." : "I've Verified My Email"}
                    </Button>

                    <Button
                        onClick={handleResendEmail}
                        variant="outline"
                        className="w-full"
                        disabled={isResending}
                    >
                        <RefreshCw className={`mr-2 h-4 w-4 ${isResending ? "animate-spin" : ""}`} />
                        {isResending ? "Sending..." : "Resend Verification Email"}
                    </Button>

                    <Button
                        onClick={logout}
                        variant="ghost"
                        className="w-full text-muted-foreground hover:text-foreground"
                    >
                        Sign Out
                    </Button>
                </div>

                <p className="text-center text-xs text-muted-foreground">
                    Didn't receive the email? Check your spam folder or try resending.
                </p>
            </div>
        </div>
    );
}
