"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface InterestStepProps {
    name: string;
    value: string[];
    onChange: (value: string[]) => void;
    onNext: () => void;
}

const INTEREST_GROUPS = [
    {
        name: "Technology & Future",
        items: [
            { id: "ai_coding", label: "AI & Coding", icon: "🤖" },
            { id: "motorsports", label: "Motorsports & Racing", icon: "🏎️" },
            { id: "cyberpunk", label: "Cyberpunk", icon: "🌆" },
            { id: "space", label: "Space Exploration", icon: "🚀" },
            { id: "gadgets", label: "Future Tech", icon: "📱" },
        ],
    },
    {
        name: "Lifestyle & Food",
        items: [
            { id: "street_food", label: "Street Food", icon: "🍜" },
            { id: "coffee", label: "Coffee Culture", icon: "☕" },
            { id: "minimalism", label: "Minimalism", icon: "🌿" },
            { id: "digital_nomad", label: "Digital Nomad", icon: "💻" },
            { id: "fitness", label: "Active Life", icon: "🏃" },
            { id: "travel", label: "World Travel", icon: "✈️" },
        ],
    },
    {
        name: "Arts & Media",
        items: [
            { id: "anime", label: "Anime", icon: "⛩️" },
            { id: "indie_music", label: "Indie Music", icon: "🎸" },
            { id: "modern_art", label: "Modern Art", icon: "🎨" },
            { id: "true_crime", label: "True Crime", icon: "🔍" },
            { id: "cinema", label: "Film & Cinema", icon: "🎬" },
            { id: "photography", label: "Photography", icon: "📸" },
        ],
    },
    {
        name: "Philosophy & Growth",
        items: [
            { id: "stoicism", label: "Stoicism", icon: "🏛️" },
            { id: "psychology", label: "Psychology", icon: "🧠" },
            { id: "biohacking", label: "Biohacking", icon: "🧪" },
            { id: "entrepreneurship", label: "Entrepreneurship", icon: "📈" },
            { id: "history", label: "Ancient History", icon: "🏺" },
        ],
    },
];

export function InterestStep({ name, value, onChange, onNext }: InterestStepProps) {
    const toggleInterest = (id: string) => {
        if (value.includes(id)) {
            onChange(value.filter((i) => i !== id));
        } else if (value.length < 20) {
            onChange([...value, id]);
        }
    };

    const isCountValid = value.length >= 3 && value.length <= 20;

    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-2xl mx-auto px-4 pb-24">
            <div className="text-center space-y-2">
                <h2 className="text-3xl font-bold">What fuels your curiosity, {name}?</h2>
                <p className="text-muted-foreground leading-relaxed">
                    Pick 3 to 20 interests to personalize your feed. {value.length > 0 && `(${value.length} selected)`}
                </p>
            </div>

            <div className="flex flex-col gap-8 w-full">
                {INTEREST_GROUPS.map((group) => (
                    <div key={group.name} className="space-y-3">
                        <h4 className="text-sm font-bold uppercase tracking-wider text-muted-foreground ml-1">
                            {group.name}
                        </h4>
                        <div className="flex flex-wrap gap-2">
                            {group.items.map((item) => {
                                const isSelected = value.includes(item.id);
                                return (
                                    <Button
                                        key={item.id}
                                        variant={isSelected ? "default" : "outline"}
                                        className={cn(
                                            "rounded-full h-11 px-6 transition-all duration-300",
                                            isSelected ? "ring-2 ring-primary/20 scale-105" : "hover:border-primary/50"
                                        )}
                                        onClick={() => toggleInterest(item.id)}
                                    >
                                        <span className="mr-2">{item.icon}</span>
                                        {item.label}
                                    </Button>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>

        </div>
    );
}
