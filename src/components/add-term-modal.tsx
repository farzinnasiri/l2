"use client";

import { type ReactNode, useEffect, useState } from "react";
import { useLanguage, LANGUAGES } from "@/components/language-context";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Loader2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { LevelSlider } from "@/components/level-slider";
import { MagicWandPicker } from "@/components/magic-wand-picker";
import { MeaningsEditor } from "@/components/meanings-editor";
import { Term, TermMeaning } from "@/types";
import type { MeaningSuggestion } from "@/lib/ai-service";
import type { Id } from "../../convex/_generated/dataModel";
import { createWideEvent } from "@/lib/wide-events";
import { useAction, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { termFromDoc } from "@/lib/convex-mappers";
import { useSoundEffects } from "@/components/sound-effects-provider";

type SrsLevel = 0 | 1 | 2 | 3 | 4;

function parseSrsLevel(value: string): SrsLevel {
    const parsed = Number(value);
    return parsed >= 0 && parsed <= 4 ? parsed as SrsLevel : 0;
}

// Add props interface
interface AddTermModalProps {
    uid: string;
    onTermAdded?: (term: Term) => void;
    masteryMissionId?: Id<"masteryMissions">;
    defaultOpen?: boolean;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    trigger?: ReactNode | null;
}

export function AddTermModal({ uid, onTermAdded, masteryMissionId, defaultOpen = false, open: controlledOpen, onOpenChange, trigger }: AddTermModalProps) {
    const [internalOpen, setInternalOpen] = useState(defaultOpen);
    const [loading, setLoading] = useState(false);
    const [term, setTerm] = useState("");
    const [notes, setNotes] = useState("");
    const [status, setStatus] = useState("0");

    // Magic wand states
    const [suggestions, setSuggestions] = useState<MeaningSuggestion[]>([]);
    const [selectedSuggestions, setSelectedSuggestions] = useState<MeaningSuggestion[]>([]);
    const [meanings, setMeanings] = useState<TermMeaning[]>([]);
    const [loadingSuggestions, setLoadingSuggestions] = useState(false);
    const [showPicker, setShowPicker] = useState(false);

    const { language } = useLanguage();
    const createTerm = useMutation(api.terms.create);
    const translate = useAction(api.ai.translate);
    const generateMeanings = useAction(api.ai.generateMeanings);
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
            const result = await generateMeanings({ term, language: LANGUAGES[language].label });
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
        // Convert selected suggestions to TermMeaning format
        const newMeanings: TermMeaning[] = selectedSuggestions.map(s => ({
            translation: s.translation,
            grammaticalContext: s.grammaticalContext,
            contextPhrase: s.contextPhrase,
            contextTranslation: s.contextTranslation
        }));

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
                }];
            }

            const saved = await createTerm({
                language,
                term,
                meanings: finalMeanings,
                notes,
                status: parseSrsLevel(status),
                masteryMissionId,
            });
            if (!saved) {
                throw new Error("Term was not saved");
            }

            // Log term add event
            createWideEvent('term_add')
                .setUser(uid)
                .set('term.id', saved._id)
                .set('term.text', term)
                .set('term.language', LANGUAGES[language].label)
                .set('term.meanings_count', finalMeanings.length)
                .set('term.has_notes', notes.length > 0)
                .set('term.initial_level', parseInt(status))
                .set('term.used_ai_suggestions', selectedSuggestions.length > 0)
                .success()
                .emit();

            if (onTermAdded) {
                onTermAdded(termFromDoc(saved));
            }

            playSound("term.saved");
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
        setStatus("0");
        setSuggestions([]);
        setSelectedSuggestions([]);
        setMeanings([]);
        setShowPicker(false);
    };

    return (
        <Dialog open={open} onOpenChange={(v) => {
            if (v) {
                playSound("ui.tap");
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
                                value={term}
                                onChange={e => setTerm(e.target.value)}
                                placeholder="e.g. Bonjour"
                                required
                                className="flex-1"
                            />
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                onClick={handleGenerateMeanings}
                                disabled={loadingSuggestions || !term.trim()}
                                title="Generate AI meanings"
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
