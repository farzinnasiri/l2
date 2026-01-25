"use client";

import { useState } from "react";
import { useLanguage, LANGUAGES } from "@/components/language-context";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Loader2, Wand2 } from "lucide-react";
import { translate, generateMeanings } from "@/app/actions";
import { db } from "@/lib/firebase";
import { collection, addDoc, serverTimestamp, query, where, limit, getDocs } from "firebase/firestore";
import { toast } from "sonner";
import { LevelSlider } from "@/components/level-slider";
import { MagicWandPicker } from "@/components/magic-wand-picker";
import { MeaningsEditor } from "@/components/meanings-editor";
import { TermMeaning } from "@/types";
import { MeaningSuggestion } from "@/lib/gemini";
import { createWideEvent } from "@/lib/wide-events";

// Add props interface
interface AddTermModalProps {
    uid: string;
    onTermAdded?: (term: any) => void; // Using any temporarily to avoid circular types if Term isn't exported, but should be Term
}

export function AddTermModal({ uid, onTermAdded }: AddTermModalProps) {
    const [open, setOpen] = useState(false);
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

    const { getCollectionName, language } = useLanguage();

    const handleGenerateMeanings = async () => {
        if (!term.trim()) {
            toast.error("Enter a term first");
            return;
        }

        setLoadingSuggestions(true);
        setShowPicker(true);
        try {
            const result = await generateMeanings(term, LANGUAGES[language].label);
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
                const translation = await translate(term);
                finalMeanings = [{
                    translation: translation.termTranslation,
                }];
            }

            // Check if term already exists (case-insensitive)
            const termLower = term.toLowerCase();
            const termsRef = collection(db, "users", uid, getCollectionName());
            const existingQuery = query(
                termsRef,
                where("termLower", "==", termLower),
                limit(1)
            );
            const existingDocs = await getDocs(existingQuery);

            if (!existingDocs.empty) {
                toast.error("This term already exists in your library (case-insensitive match)");
                setLoading(false);
                return;
            }

            const docRef = await addDoc(collection(db, "users", uid, getCollectionName()), {
                uid,
                term,
                termLower: term.toLowerCase(),
                meanings: finalMeanings,
                notes,
                status: parseInt(status),
                reviewCount: 0,
                lastReviewedAt: null,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            });

            // Log term add event
            createWideEvent('term_add')
                .setUser(uid)
                .set('term.id', docRef.id)
                .set('term.text', term)
                .set('term.language', LANGUAGES[language].label)
                .set('term.meanings_count', finalMeanings.length)
                .set('term.has_notes', notes.length > 0)
                .set('term.initial_level', parseInt(status))
                .set('term.used_ai_suggestions', selectedSuggestions.length > 0)
                .success()
                .emit();

            if (onTermAdded) {
                onTermAdded({
                    id: docRef.id,
                    uid,
                    term,
                    meanings: finalMeanings,
                    notes,
                    status: parseInt(status),
                    reviewCount: 0,
                    lastReviewedAt: null,
                    createdAt: { seconds: Date.now() / 1000, nanoseconds: 0 }, // Fake timestamp for UI
                    updatedAt: { seconds: Date.now() / 1000, nanoseconds: 0 },
                    favorite: false // Default
                });
            }

            toast.success("Term added!");
            handleClose();
        } catch (error) {
            console.error(error);
            toast.error("Failed to add term. Check API Key or try again.");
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
        <Dialog open={open} onOpenChange={(v) => v ? setOpen(true) : handleClose()}>
            <DialogTrigger asChild>
                <Button size="icon" className="h-14 w-14 rounded-full shadow-lg">
                    <Plus className="h-6 w-6" />
                </Button>
            </DialogTrigger>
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
