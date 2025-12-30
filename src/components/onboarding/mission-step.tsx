"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface MissionStepProps {
    name: string;
    value: number[];
    onChange: (value: number[]) => void;
    onNext: () => void;
}

const MISSIONS = [
    { id: 1, title: "Social Ninja", desc: "I want to understand memes, tweets, and comments.", icon: "📱" },
    { id: 2, title: "The Professional", desc: "I need to handle meetings and technical articles.", icon: "💼" },
    { id: 3, title: "The Explorer", desc: "I want to navigate a city and talk to locals.", icon: "🗺️" },
    { id: 4, title: "The Intellectual", desc: "I want to read philosophy and complex news.", icon: "📚" },
    { id: 5, title: "The Resident", desc: "I’m moving there soon; I need to survive and thrive.", icon: "🏠" },
];

export function MissionStep({ name, value, onChange, onNext }: MissionStepProps) {
    const toggleMission = (id: number) => {
        if (value.includes(id)) {
            onChange(value.filter((m) => m !== id));
        } else if (value.length < 2) {
            onChange([...value, id]);
        }
    };

    const isCountValid = value.length >= 1 && value.length <= 2;

    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-lg mx-auto px-4">
            <div className="text-center space-y-2">
                <h2 className="text-3xl font-bold">Final one, {name} 😉</h2>
                <p className="text-muted-foreground">What's your primary mission? (Select 1-2)</p>
            </div>

            <div className="flex flex-col gap-4 w-full">
                {MISSIONS.map((mission) => {
                    const isSelected = value.includes(mission.id);
                    return (
                        <motion.button
                            key={mission.id}
                            whileHover={{ x: 10 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => toggleMission(mission.id)}
                            className={cn(
                                "flex items-center gap-6 p-6 rounded-3xl border-2 text-left transition-all duration-300",
                                isSelected
                                    ? "border-primary bg-primary/5 shadow-lg shadow-primary/10"
                                    : "border-muted bg-card hover:border-primary/50"
                            )}
                        >
                            <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center text-3xl shrink-0 group-hover:bg-primary/10 transition-colors">
                                {mission.icon}
                            </div>
                            <div className="flex-1 min-w-0">
                                <h4 className="font-bold text-xl">{mission.title}</h4>
                                <p className="text-muted-foreground leading-snug">{mission.desc}</p>
                            </div>
                            {isSelected && (
                                <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center">
                                    <motion.div
                                        initial={{ scale: 0 }}
                                        animate={{ scale: 1 }}
                                        className="w-2 h-2 rounded-full bg-background"
                                    />
                                </div>
                            )}

                            {isSelected && (
                                <motion.div
                                    layoutId="mission-glow"
                                    className="absolute -inset-0.5 border border-primary/40 rounded-[1.8rem] pointer-events-none blur-[1px]"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                />
                            )}
                        </motion.button>
                    );
                })}
            </div>

        </div>
    );
}
