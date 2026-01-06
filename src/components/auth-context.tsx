"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
    User,
    onAuthStateChanged,
    signInWithPopup,
    signOut,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    sendPasswordResetEmail,
    sendEmailVerification,
    updateProfile
} from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";
import { useRouter } from "next/navigation";
import { FEATURES } from "@/constants/features";

interface AuthContextType {
    user: User | null;
    loading: boolean;
    signInWithGoogle: () => Promise<void>;
    signUpWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
    signInWithEmail: (email: string, password: string) => Promise<void>;
    sendPasswordReset: (email: string) => Promise<void>;
    resendVerificationEmail: () => Promise<void>;
    logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    loading: true,
    signInWithGoogle: async () => { },
    signUpWithEmail: async () => { },
    signInWithEmail: async () => { },
    sendPasswordReset: async () => { },
    resendVerificationEmail: async () => { },
    logout: async () => { },
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const router = useRouter();

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            setUser(user);
            setLoading(false);
            // Optional: Redirect if on auth page and logged in, or protected page and not logged in.
            // But we'll handle that in components or middleware.
        });
        return () => unsubscribe();
    }, []);

    const signInWithGoogle = async () => {
        try {
            await signInWithPopup(auth, googleProvider);
            router.push("/");
        } catch (error) {
            console.error("Error signing in with Google", error);
        }
    };

    const signUpWithEmail = async (email: string, password: string, displayName: string) => {
        try {
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            // Set display name after account creation
            if (userCredential.user) {
                await updateProfile(userCredential.user, { displayName });

                // Send verification email if feature is enabled
                if (FEATURES.EMAIL_VERIFICATION_REQUIRED) {
                    await sendEmailVerification(userCredential.user);
                    // Don't redirect - let user see verification message
                } else {
                    // If verification not required, redirect immediately
                    router.push("/");
                }
            }
        } catch (error: any) {
            console.error("Error signing up with email", error);
            throw error; // Re-throw to let UI handle specific error messages
        }
    };

    const signInWithEmail = async (email: string, password: string) => {
        try {
            await signInWithEmailAndPassword(auth, email, password);
            router.push("/");
        } catch (error: any) {
            console.error("Error signing in with email", error);
            throw error; // Re-throw to let UI handle specific error messages
        }
    };

    const sendPasswordReset = async (email: string) => {
        try {
            await sendPasswordResetEmail(auth, email);
        } catch (error: any) {
            console.error("Error sending password reset", error);
            throw error; // Re-throw to let UI handle specific error messages
        }
    };

    const resendVerificationEmail = async () => {
        try {
            if (auth.currentUser && !auth.currentUser.emailVerified) {
                await sendEmailVerification(auth.currentUser);
            } else {
                throw new Error("No user logged in or email already verified");
            }
        } catch (error: any) {
            console.error("Error resending verification email", error);
            throw error;
        }
    };

    const logout = async () => {
        try {
            await signOut(auth);
            router.push("/login");
        } catch (error) {
            console.error("Error signing out", error);
        }
    };

    return (
        <AuthContext.Provider value={{ user, loading, signInWithGoogle, signUpWithEmail, signInWithEmail, sendPasswordReset, resendVerificationEmail, logout }}>
            {children}
        </AuthContext.Provider>
    );
};
