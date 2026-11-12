"use client";

import { useState } from "react";
import type { Meaning } from "@/domains/vocabulary/model";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, X, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { TTSPlayButton } from "@/platform/audio/tts-play-button";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";

interface MeaningsEditorProps {
    meanings: Meaning[];
    onChange: (meanings: Meaning[]) => void;
    compact?: boolean;
}

export function MeaningsEditor({ meanings, onChange, compact = false }: MeaningsEditorProps) {
    const { language } = useLanguage();
    const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
    const [isAdding, setIsAdding] = useState(false);
    const [newMeaning, setNewMeaning] = useState<Meaning>({
        translation: "",
        grammaticalContext: "",
        examples: [],
    });

    const handleRemove = (index: number) => {
        onChange(meanings.filter((_, i) => i !== index));
    };

    const handleAdd = () => {
        if (!newMeaning.translation.trim()) return;
        onChange([...meanings, newMeaning]);
        setNewMeaning({
            translation: "",
            grammaticalContext: "",
            examples: [],
        });
        setIsAdding(false);
    };

    const handleUpdate = (index: number, updated: Meaning) => {
        const newMeanings = [...meanings];
        newMeanings[index] = updated;
        onChange(newMeanings);
    };

    const updateExample = (meaningIndex: number, exampleIndex: number, field: "text" | "translation", value: string) => {
        const meaning = meanings[meaningIndex];
        const examples = [...meaning.examples];
        examples[exampleIndex] = { ...examples[exampleIndex], [field]: value };
        handleUpdate(meaningIndex, { ...meaning, examples });
    };

    const addExample = (meaningIndex: number) => {
        const meaning = meanings[meaningIndex];
        if (meaning.examples.length >= 3) return;
        handleUpdate(meaningIndex, {
            ...meaning,
            examples: [...meaning.examples, { text: "", translation: "" }],
        });
    };

    const removeExample = (meaningIndex: number, exampleIndex: number) => {
        const meaning = meanings[meaningIndex];
        handleUpdate(meaningIndex, {
            ...meaning,
            examples: meaning.examples.filter((_, index) => index !== exampleIndex),
        });
    };

    const toggleExpand = (index: number) => {
        setExpandedIndex(expandedIndex === index ? null : index);
    };

    if (compact && meanings.length === 0 && !isAdding) {
        return (
            <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsAdding(true)}
                className="w-full"
            >
                <Plus className="h-4 w-4 mr-2" />
                Add Translation Manually
            </Button>
        );
    }

    return (
        <div className="space-y-3">
            {meanings.length > 0 && (
                <div className="space-y-2">
                    {meanings.map((meaning, index) => (
                        <div
                            key={index}
                            className={cn(
                                "rounded-lg border bg-card p-3 transition-[box-shadow,border-color] duration-[var(--duration-fast)]",
                                expandedIndex === index && "ring-1 ring-primary"
                            )}
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 text-left">
                                    <div
                                        onClick={() => toggleExpand(index)}
                                        className="flex flex-wrap items-center gap-2 cursor-pointer"
                                    >
                                        <span className="font-medium">{meaning.translation}</span>
                                        {meaning.grammaticalContext && (
                                            <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                                                {meaning.grammaticalContext}
                                            </span>
                                        )}
                                        {index === 0 && (
                                            <span className="text-xs text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                                                Primary
                                            </span>
                                        )}
                                    </div>
                                    {meaning.examples[0]?.text && (
                                        <div className="flex items-center gap-1 mt-1">
                                            <TTSPlayButton text={meaning.examples[0].text} className="h-5 w-5" speedControls />
                                            <p
                                                lang={language}
                                                className="text-xs text-muted-foreground line-clamp-1 cursor-pointer"
                                                onClick={() => toggleExpand(index)}
                                            >
                                                &quot;{meaning.examples[0].text}&quot;
                                            </p>
                                        </div>
                                    )}
                                </div>
                                <div className="flex items-center gap-1">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="size-9 rounded-full"
                                        onClick={() => toggleExpand(index)}
                                        aria-expanded={expandedIndex === index}
                                        aria-label={`${expandedIndex === index ? "Collapse" : "Edit"} meaning “${meaning.translation}”`}
                                    >
                                        {expandedIndex === index ? (
                                            <ChevronUp className="h-4 w-4" />
                                        ) : (
                                            <ChevronDown className="h-4 w-4" />
                                        )}
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="size-9 rounded-full text-destructive hover:text-destructive"
                                        onClick={() => handleRemove(index)}
                                        aria-label={`Remove meaning “${meaning.translation}”`}
                                    >
                                        <X className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>

                            {/* Expanded edit form */}
                            {expandedIndex === index && (
                                <div className="mt-3 pt-3 border-t space-y-3">
                                    <div className="grid gap-2">
                                        <Label className="text-xs">Translation</Label>
                                        <Input
                                            aria-label="Translation"
                                            value={meaning.translation}
                                            onChange={(e) =>
                                                handleUpdate(index, { ...meaning, translation: e.target.value })
                                            }
                                            className="h-8 text-sm"
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label className="text-xs">Grammatical Context</Label>
                                        <Input
                                            aria-label="Grammatical context"
                                            value={meaning.grammaticalContext || ""}
                                            onChange={(e) =>
                                                handleUpdate(index, { ...meaning, grammaticalContext: e.target.value })
                                            }
                                            placeholder="e.g., Verb (Past Participle)"
                                            className="h-8 text-sm"
                                        />
                                    </div>
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between">
                                            <Label className="text-xs">Examples</Label>
                                            {meaning.examples.length < 3 && (
                                                <Button type="button" variant="ghost" size="sm" onClick={() => addExample(index)}>
                                                    <Plus className="h-3.5 w-3.5" /> Add example
                                                </Button>
                                            )}
                                        </div>
                                        {meaning.examples.map((example, exampleIndex) => (
                                            <div key={exampleIndex} className="space-y-2 border-l-2 border-border pl-3">
                                                <div className="flex items-center gap-2">
                                                    <Input
                                                        aria-label={`Example ${exampleIndex + 1}`}
                                                        lang={language}
                                                        value={example.text}
                                                        onChange={(event) => updateExample(index, exampleIndex, "text", event.target.value)}
                                                        placeholder="Example sentence"
                                                        className="h-8 text-sm"
                                                    />
                                                    <Button type="button" variant="ghost" size="icon" className="size-9 rounded-full text-destructive" onClick={() => removeExample(index, exampleIndex)} aria-label={`Remove example ${exampleIndex + 1}`}>
                                                        <X className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>
                                                <Input
                                                    aria-label={`Example ${exampleIndex + 1} translation`}
                                                    value={example.translation}
                                                    onChange={(event) => updateExample(index, exampleIndex, "translation", event.target.value)}
                                                    placeholder="English translation"
                                                    className="h-8 text-sm"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Add new meaning form */}
            {isAdding ? (
                <div className="rounded-lg border-2 border-dashed border-primary/50 bg-primary/5 p-3 space-y-3">
                    <div className="grid gap-2">
                        <Label className="text-xs">Translation *</Label>
                        <Input
                            aria-label="Translation (required)"
                            value={newMeaning.translation}
                            onChange={(e) => setNewMeaning({ ...newMeaning, translation: e.target.value })}
                            placeholder="English translation"
                            className="h-8 text-sm"
                            autoFocus
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label className="text-xs">Grammatical Context</Label>
                        <Input
                            aria-label="Grammatical context"
                            value={newMeaning.grammaticalContext || ""}
                            onChange={(e) => setNewMeaning({ ...newMeaning, grammaticalContext: e.target.value })}
                            placeholder="e.g., Noun (Masculine)"
                            className="h-8 text-sm"
                        />
                    </div>
                    <div className="flex gap-2">
                        <Button type="button" size="sm" onClick={handleAdd} disabled={!newMeaning.translation.trim()}>
                            Add
                        </Button>
                        <Button type="button" variant="ghost" size="sm" onClick={() => setIsAdding(false)}>
                            Cancel
                        </Button>
                    </div>
                </div>
            ) : (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsAdding(true)}
                    className="w-full"
                >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Manually
                </Button>
            )}
        </div>
    );
}
