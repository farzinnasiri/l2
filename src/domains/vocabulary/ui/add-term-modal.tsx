"use client";

import { type ReactNode, useEffect, useState } from "react";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Loader2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { LevelSlider } from "@/domains/vocabulary/ui/level-slider";
import { MagicWandPicker } from "@/domains/vocabulary/ui/magic-wand-picker";
import { MeaningsEditor } from "@/domains/vocabulary/ui/meanings-editor";
import type { Meaning, Term } from "@/domains/vocabulary/model";
import type { MeaningSuggestion } from "@/domains/vocabulary/model";
import type { Id } from "../../../../convex/_generated/dataModel";
import { useAction, useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { termFromDoc } from "@/domains/vocabulary/client/projections";
import { useSoundEffects } from "@/platform/sensory/sound-effects";

const TERM_PLACEHOLDER_EXAMPLES: Partial<Record<string, string>> = {
    it: "in bocca al lupo",
    de: "Feierabend",
    es: "¿qué tal?",
    fr: "bonjour",
};

type SrsLevel = 0 | 1 | 2 | 3 | 4;

function parseSrsLevel(value: string): SrsLevel {
    const parsed = Number(value);
    return parsed >= 0 && parsed <= 4 ? parsed as SrsLevel : 0;
}

// Add props interface
interface AddTermModalProps {
    onTermAdded?: (term: Term) => void;
    learningActivityId?: Id<"masteryMissions">;
    defaultOpen?: boolean;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    trigger?: ReactNode | null;
}

export function AddTermModal({ onTermAdded, learningActivityId, defaultOpen = false, open: controlledOpen, onOpenChange, trigger }: AddTermModalProps) {
    const [internalOpen, setInternalOpen] = useState(defaultOpen);
    const [loading, setLoading] = useState(false);
    const [term, setTerm] = useState("");
    const [notes, setNotes] = useState("");
    const [labels, setLabels] = useState("");
    const [status, setStatus] = useState("0");

    // Magic wand states
    const [suggestions, setSuggestions] = useState<MeaningSuggestion[]>([]);
    const [selectedSuggestions, setSelectedSuggestions] = useState<MeaningSuggestion[]>([]);
    const [meanings, setMeanings] = useState<Meaning[]>([]);
    const [loadingSuggestions, setLoadingSuggestions] = useState(false);
    const [showPicker, setShowPicker] = useState(false);

    const { learningProfileId, language } = useLanguage();
    const createTerm = useMutation(api.domains.vocabulary.interface.create);
    const translate = useAction(api.platform.ai.interface.translate);
    const generateMeanings = useAction(api.platform.ai.interface.generateMeanings);
    const { playSound } = useSoundEffects();
    const open = controlledOpen ?? internalOpen;

    const setOpen = (next: boolean) => {
        if (controlledOpen === undefined) setInternalOpen(next);
        onOpenChange?.(next);
    };

    useEffect(() => {
        if (defaultOpen && controlledOpen === undefined) setInternalOpen(true);
    }, [controlledOpen, defaultOpen]);

    const handleGenerateMeanings = async () => {
        if (!term.trim()) {
            toast.error("Enter a term first");
            return;
        }

        setLoadingSuggestions(true);
        setShowPicker(true);
        try {
            const result = await generateMeanings({ term });
            setSuggestions(result);
        } catch (error) {
            console.error(error);
            toast.error("Failed to generate meanings");
            setShowPicker(false);
        } finally {
            setLoadingSuggestions(false);
        }
    };

    const handleApplySuggestions = () => {
        const newMeanings: Meaning[] = selectedSuggestions;

        // Merge with any manually added meanings
        setMeanings([...meanings, ...newMeanings]);
        setSelectedSuggestions([]);
        setShowPicker(false);
        setSuggestions([]);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!term) return;

        setLoading(true);
        try {
            let finalMeanings = meanings;

            // If no meanings selected/added, fall back to single translation
            if (finalMeanings.length === 0) {
                const translation = await translate({ term });
                finalMeanings = [{
                    translation: translation.termTranslation,
                    examples: [],
                }];
            }

            if (!learningProfileId) throw new Error("No active learning profile");
            const saved = await createTerm({
                learningProfileId,
                term,
                meanings: finalMeanings,
                notes,
                labels: labels.split(",").map((item) => item.trim()).filter(Boolean),
                status: parseSrsLevel(status),
                learningActivityId: learningActivityId,
            });
            if (!saved) {
                throw new Error("Term was not saved");
            }

            if (onTermAdded) {
                onTermAdded(termFromDoc(saved));
            }

            playSound("interaction.confirm");
            toast.success("Term added!");
            handleClose();
        } catch (error) {
            console.error(error);
            const message = error instanceof Error ? error.message : "Failed to add term. Check API Key or try again.";
            toast.error(message);
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        setOpen(false);
        setTerm("");
        setNotes("");
        setLabels("");
        setStatus("0");
        setSuggestions([]);
        setSelectedSuggestions([]);
        setMeanings([]);
        setShowPicker(false);
    };

    return (
        <Dialog open={open} onOpenChange={(v) => {
            if (v) {
                setOpen(true);
            } else {
                handleClose();
            }
        }}>
            {trigger !== null && (
                <DialogTrigger asChild>
                    {trigger ?? (
                        <Button size="icon" className="h-14 w-14 rounded-full shadow-lg" aria-label="Add term">
                            <Plus className="h-6 w-6" />
                        </Button>
                    )}
                </DialogTrigger>
            )}
            <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto overflow-x-hidden">
                <DialogHeader>
                    <DialogTitle>Add New Term</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-6 overflow-hidden min-w-0">
                    {/* Term input with magic wand */}
                    <div className="space-y-2">
                        <Label htmlFor="term">Term</Label>
                        <div className="flex gap-2">
                            <Input
                                id="term"
                                lang={language}
                                value={term}
                                onChange={e => setTerm(e.target.value)}
                                placeholder={`e.g. ${TERM_PLACEHOLDER_EXAMPLES[language] ?? "a word or phrase"}`}
                                required
                                className="flex-1"
                            />
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                onClick={handleGenerateMeanings}
                                disabled={loadingSuggestions || !term.trim()}
                                aria-label="Suggest meanings"
                            >
                                {loadingSuggestions ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Wand2 className="h-4 w-4" />
                                )}
                            </Button>
                        </div>
                    </div>

                    {/* Magic wand picker */}
                    {showPicker && (
                        <div className="space-y-3 overflow-hidden min-w-0">
                            <MagicWandPicker
                                suggestions={suggestions}
                                selected={selectedSuggestions}
                                onSelectionChange={setSelectedSuggestions}
                                loading={loadingSuggestions}
                                onClose={() => setShowPicker(false)}
                            />
                            {selectedSuggestions.length > 0 && (
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={handleApplySuggestions}
                                    className="w-full"
                                >
                                    Add {selectedSuggestions.length} Selected Meaning{selectedSuggestions.length !== 1 ? "s" : ""}
                                </Button>
                            )}
                        </div>
                    )}

                    {/* Selected/Manual meanings */}
                    {meanings.length > 0 && (
                        <div className="space-y-2">
                            <Label>Meanings</Label>
                            <MeaningsEditor
                                meanings={meanings}
                                onChange={setMeanings}
                                compact
                            />
                        </div>
                    )}

                    {/* Manual meaning entry (when no meanings yet and picker not showing) */}
                    {meanings.length === 0 && !showPicker && (
                        <div className="space-y-2">
                            <Label>Meanings</Label>
                            <MeaningsEditor
                                meanings={meanings}
                                onChange={setMeanings}
                                compact
                            />
                            <p className="text-xs text-muted-foreground">
                                Use the magic wand to auto-generate, or add manually. If left empty, a single translation will be auto-generated.
                            </p>
                        </div>
                    )}

                    <div className="space-y-2">
                        <Label htmlFor="labels">Labels</Label>
                        <Input
                            id="labels"
                            value={labels}
                            onChange={(e) => setLabels(e.target.value)}
                            placeholder="gym, restaurant"
                        />
                        <p className="text-xs text-muted-foreground">Comma-separated. A phrase can belong to more than one place.</p>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="notes">Notes (Optional)</Label>
                        <Textarea
                            id="notes"
                            value={notes}
                            onChange={e => setNotes(e.target.value)}
                            placeholder="Grammar, usage notes..."
                        />
                    </div>

                    <div className="space-y-2">
                        <LevelSlider
                            value={parseInt(status)}
                            onChange={(v: number) => setStatus(v.toString())}
                        />
                    </div>

                    <Button type="submit" className="w-full" disabled={loading}>
                        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Add Term
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    );
}
