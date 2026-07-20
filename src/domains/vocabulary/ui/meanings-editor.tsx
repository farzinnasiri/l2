"use client";

import { useState } from "react";
import type { Meaning } from "@/domains/vocabulary/model";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, X, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { TTSPlayButton } from "@/platform/audio/tts-play-button";

interface MeaningsEditorProps {
    meanings: Meaning[];
    onChange: (meanings: Meaning[]) => void;
    compact?: boolean;
}

export function MeaningsEditor({ meanings, onChange, compact = false }: MeaningsEditorProps) {
    const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
    const [isAdding, setIsAdding] = useState(false);
    const [newMeaning, setNewMeaning] = useState<Meaning>({
        translation: "",
        grammaticalContext: "",
        contextPhrase: "",
        contextTranslation: ""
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
            contextPhrase: "",
            contextTranslation: ""
        });
        setIsAdding(false);
    };

    const handleUpdate = (index: number, updated: Meaning) => {
        const newMeanings = [...meanings];
        newMeanings[index] = updated;
        onChange(newMeanings);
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
                                "rounded-lg border bg-card p-3 transition-all",
                                expandedIndex === index && "ring-1 ring-primary"
                            )}
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 text-left">
                                    <div
                                        onClick={() => toggleExpand(index)}
                                        className="flex items-center gap-2 cursor-pointer"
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
                                    {meaning.contextPhrase && (
                                        <div className="flex items-center gap-1 mt-1">
                                            <TTSPlayButton text={meaning.contextPhrase} className="h-5 w-5" speedControls />
                                            <p
                                                className="text-xs text-muted-foreground line-clamp-1 cursor-pointer"
                                                onClick={() => toggleExpand(index)}
                                            >
                                                &quot;{meaning.contextPhrase}&quot;
                                            </p>
                                        </div>
                                    )}
                                </div>
                                <div className="flex items-center gap-1">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7"
                                        onClick={() => toggleExpand(index)}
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
                                        className="h-7 w-7 text-destructive hover:text-destructive"
                                        onClick={() => handleRemove(index)}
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
                                            value={meaning.grammaticalContext || ""}
                                            onChange={(e) =>
                                                handleUpdate(index, { ...meaning, grammaticalContext: e.target.value })
                                            }
                                            placeholder="e.g., Verb (Past Participle)"
                                            className="h-8 text-sm"
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label className="text-xs">Context Phrase</Label>
                                        <Input
                                            value={meaning.contextPhrase || ""}
                                            onChange={(e) =>
                                                handleUpdate(index, { ...meaning, contextPhrase: e.target.value })
                                            }
                                            placeholder="Example sentence..."
                                            className="h-8 text-sm"
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label className="text-xs">Context Translation</Label>
                                        <Input
                                            value={meaning.contextTranslation || ""}
                                            onChange={(e) =>
                                                handleUpdate(index, { ...meaning, contextTranslation: e.target.value })
                                            }
                                            placeholder="English translation..."
                                            className="h-8 text-sm"
                                        />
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
                            value={newMeaning.grammaticalContext || ""}
                            onChange={(e) => setNewMeaning({ ...newMeaning, grammaticalContext: e.target.value })}
                            placeholder="e.g., Noun (Masculine)"
                            className="h-8 text-sm"
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label className="text-xs">Context Phrase</Label>
                        <Input
                            value={newMeaning.contextPhrase || ""}
                            onChange={(e) => setNewMeaning({ ...newMeaning, contextPhrase: e.target.value })}
                            placeholder="Example sentence"
                            className="h-8 text-sm"
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label className="text-xs">Context Translation</Label>
                        <Input
                            value={newMeaning.contextTranslation || ""}
                            onChange={(e) => setNewMeaning({ ...newMeaning, contextTranslation: e.target.value })}
                            placeholder="English translation of context"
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
