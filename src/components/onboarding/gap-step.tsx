"use client";

import { motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

interface GapStepProps {
    name: string;
    onNext: () => void;
}

export function GapStep({ name, onNext }: GapStepProps) {
    return (
        <div className="flex flex-col items-center text-center gap-8 w-full max-w-md mx-auto">
            <motion.div
                initial={{ scale: 0.94, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-4"
            >
                <ShieldCheck className="w-10 h-10" />
            </motion.div>

            <div className="space-y-4">
                <h2 className="text-3xl font-bold">Great to have you here, {name}.</h2>
                <p className="text-lg text-muted-foreground leading-relaxed">
                    To make your learning journey truly personal, we need a few more details about your goals and domains. You can change them anytime from the settings.
                </p>
            </div>

            <div className="w-full pt-8">
                <Button
                    onClick={onNext}
                    size="lg"
                    className="w-full rounded-full h-14 text-lg font-bold shadow-lg shadow-primary/20 bg-primary text-primary-foreground hover:scale-105 transition-transform"
                >
                    Let&apos;s Personalize
                </Button>
                <p className="text-[10px] text-muted-foreground mt-4 italic opacity-50 px-8 leading-tight">
                    By continuing, you agree to our data processing for personalization.
                </p>
            </div>
        </div>
    );
}
