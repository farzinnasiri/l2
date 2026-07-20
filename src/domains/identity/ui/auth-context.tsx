"use client";

import React, { createContext, useContext } from "react";
import { useClerk, useUser } from "@clerk/nextjs";

export interface UserIdentity {
    uid: string;
    id: string;
    displayName: string | null;
    email: string | null;
    emailVerified: boolean;
    imageUrl?: string;
}

interface AuthContextType {
    user: UserIdentity | null;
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
    const { user: clerkUser, isLoaded } = useUser();
    const clerk = useClerk();

    const primaryEmail = clerkUser?.primaryEmailAddress;
    const user: UserIdentity | null = clerkUser ? {
        uid: clerkUser.id,
        id: clerkUser.id,
        displayName: clerkUser.fullName || clerkUser.username || primaryEmail?.emailAddress || null,
        email: primaryEmail?.emailAddress || null,
        emailVerified: primaryEmail?.verification?.status === "verified",
        imageUrl: clerkUser.imageUrl,
    } : null;

    const redirectToSignIn = async () => {
        await clerk.redirectToSignIn({ redirectUrl: "/" });
    };

    const redirectToSignUp = async () => {
        await clerk.redirectToSignUp({ redirectUrl: "/" });
    };

    const logout = async () => {
        await clerk.signOut({ redirectUrl: "/sign-in" });
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                loading: !isLoaded,
                signInWithGoogle: redirectToSignIn,
                signUpWithEmail: redirectToSignUp,
                signInWithEmail: redirectToSignIn,
                sendPasswordReset: redirectToSignIn,
                resendVerificationEmail: redirectToSignIn,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};
