"use client";

import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { LEARNING_GOALS } from "@/domains/learning-profile/profile-options";

interface LearningGoalStepProps {
    name: string;
    value: number[];
    onChange: (value: number[]) => void;
    onNext: () => void;
}


export function LearningGoalStep({ name, value, onChange }: LearningGoalStepProps) {
    const toggleLearningGoal = (id: number) => {
        if (value.includes(id)) {
            onChange(value.filter((m) => m !== id));
        } else if (value.length < 2) {
            onChange([...value, id]);
        }
    };

    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-lg mx-auto px-4">
            <div className="text-center space-y-2">
                <h2 className="text-3xl font-bold">Final one, {name} 😉</h2>
                <p className="text-muted-foreground">What do you want this language to help you do? (Select 1-2)</p>
            </div>

            <div className="flex flex-col gap-4 w-full">
                {LEARNING_GOALS.map((learningGoal) => {
                    const isSelected = value.includes(learningGoal.id);
                    return (
                        <motion.button
                            key={learningGoal.id}
                            whileHover={{ x: 10 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => toggleLearningGoal(learningGoal.id)}
                            className={cn(
                                "relative w-full rounded-3xl text-left transition-colors duration-[var(--duration-ui)] group bg-card border-2",
                                isSelected ? "border-transparent" : "border-muted"
                            )}
                        >
                            {/* Clipping Container for Background */}
                            <div className={cn(
                                "absolute inset-0 overflow-hidden rounded-3xl z-0 transition-opacity duration-[var(--duration-ui)] bg-primary/5",
                                isSelected ? "opacity-100" : "opacity-0"
                            )} />


                            {/* Content Layer */}
                            <div className="relative z-10 flex items-center gap-6 p-6 w-full">
                                <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center text-3xl shrink-0 group-hover:bg-primary/10 transition-colors">
                                    {learningGoal.icon}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h4 className="font-bold text-xl">{learningGoal.title}</h4>
                                    <p className="text-muted-foreground leading-snug">{learningGoal.desc}</p>
                                </div>

                                {/* Stable Selection Indicator Container */}
                                <div className="w-6 h-6 flex items-center justify-center shrink-0">
                                    <AnimatePresence>
                                        {isSelected && (
                                            <motion.div
                                                initial={{ scale: 0.94, opacity: 0 }}
                                                animate={{ scale: 1, opacity: 1 }}
                                                exit={{ scale: 0.94, opacity: 0 }}
                                                className="w-6 h-6 rounded-full bg-primary flex items-center justify-center"
                                            >
                                                <div className="w-2 h-2 rounded-full bg-background" />
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            </div>
                        </motion.button>


                    );
                })}
            </div>

        </div>
    );
}
