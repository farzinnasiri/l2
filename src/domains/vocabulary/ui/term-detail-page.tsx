"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import type { Meaning } from "@/domains/vocabulary/model";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Trash2, Wand2, Loader2, MessageCircle, Star } from "lucide-react";
import { toast } from "sonner";
import { LevelSlider } from "@/domains/vocabulary/ui/level-slider";
import { MagicWandPicker } from "@/domains/vocabulary/ui/magic-wand-picker";
import { MeaningsEditor } from "@/domains/vocabulary/ui/meanings-editor";
import type { MeaningSuggestion } from "@/domains/vocabulary/model";
import { TTSPlayButton } from "@/platform/audio/tts-play-button";
import { DeleteAlertDialog, termDeletionCopy } from "@/domains/vocabulary/ui/delete-alert-dialog";
import { useAction, useConvexAuth, useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import { termFromDoc } from "@/domains/vocabulary/client/projections";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { FEATURES } from "@/constants/features";
import { useL2Coach, useL2Surface } from "@/domains/l2-presence/client/presence-context";
import type { OmnipresentCoachExperience } from "@/domains/l2-presence/model";

type SrsLevel = 0 | 1 | 2 | 3 | 4;

function parseSrsLevel(value: string): SrsLevel {
    const parsed = Number(value);
    return parsed >= 0 && parsed <= 4 ? parsed as SrsLevel : 0;
}

export default function TermDetail() {
    const { id } = useParams<{ id: string }>();
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();
    const { learningProfileId, language } = useLanguage();
    const { isAuthenticated, isLoading: convexAuthLoading } = useConvexAuth();
    const shouldQueryTerm = !!id && isAuthenticated;
    const termDoc = useQuery(
        api.domains.vocabulary.interface.get,
        shouldQueryTerm && learningProfileId
            ? { id: id as Id<"terms">, learningProfileId }
            : "skip",
    );
    const updateTerm = useMutation(api.domains.vocabulary.interface.update);
    const removeTerm = useMutation(api.domains.vocabulary.interface.remove);
    const generateMeanings = useAction(api.platform.ai.interface.generateMeanings);
    const { playSound } = useSoundEffects();
    const { open: openL2Coach } = useL2Coach();
    const [saving, setSaving] = useState(false);
    const coachExperience = useMemo<OmnipresentCoachExperience | null>(() => termDoc ? ({
        scopeKey: `term:${termDoc._id}`,
        contextLabel: termDoc.term,
        placeholder: "Ask about this term…",
        expression: "thinking",
        surface: { kind: "term", termId: termDoc._id },
        prompts: [
            { label: "Explain the nuance", message: "Explain the nuance of this term.", quickAction: "term_nuance" },
            { label: "Help me remember it", message: "Give me a useful way to remember this term.", quickAction: "term_memory" },
            { label: "Use it naturally", message: "Show me how to use this term naturally.", quickAction: "term_use" },
        ],
    }) : null, [termDoc]);

    useL2Surface(coachExperience);

    // Form states
    const [termText, setTermText] = useState("");
    const [meanings, setMeanings] = useState<Meaning[]>([]);
    const [notes, setNotes] = useState("");
    const [status, setStatus] = useState("0");
    const [reviewCount, setReviewCount] = useState(0);
    const [favorite, setFavorite] = useState(false);

    // Magic wand states
    const [suggestions, setSuggestions] = useState<MeaningSuggestion[]>([]);
    const [selectedSuggestions, setSelectedSuggestions] = useState<MeaningSuggestion[]>([]);
    const [loadingSuggestions, setLoadingSuggestions] = useState(false);
    const [showPicker, setShowPicker] = useState(false);

    const navigateBackToLibrary = () => {
        if (window.history.length > 1) {
            router.back();
            return;
        }
        router.push("/library");
    };

    useEffect(() => {
        if (authLoading || convexAuthLoading) return;
        if (!user || !isAuthenticated) {
            router.push("/login");
            return;
        }
        if (convexAuthLoading || !isAuthenticated) return;
        if (termDoc === undefined) return;
        if (!termDoc) {
            toast.error("Term not found");
            router.push("/library");
            return;
        }
        const data = termFromDoc(termDoc);
        setTermText(data.term);
        setMeanings(data.meanings || []);
        setNotes(data.notes || "");
        setStatus(data.status.toString());
        setReviewCount(data.reviewCount || 0);
        setFavorite(data.favorite || false);
    }, [termDoc, router, authLoading, convexAuthLoading, isAuthenticated, user]);

    const handleGenerateMeanings = async () => {
        if (!termText.trim()) {
            toast.error("Term is empty");
            return;
        }

        setLoadingSuggestions(true);
        setShowPicker(true);
        try {
            const result = await generateMeanings({ term: termText });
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

        setMeanings([...meanings, ...newMeanings]);
        setSelectedSuggestions([]);
        setShowPicker(false);
        setSuggestions([]);
    };

    const toggleFavorite = async () => {
        if (!user || !id) return;

        // Optimistic update
        const newFavoriteStatus = !favorite;
        setFavorite(newFavoriteStatus);

        try {
            await updateTerm({
                id: id as Id<"terms">,
                favorite: newFavoriteStatus
            });
            playSound("interaction.toggle");
        } catch (error) {
            console.error("Error updating favorite status:", error);
            // Revert on error
            setFavorite(!newFavoriteStatus);
            toast.error("Failed to update favorite status");
        }
    };

    const handleSave = async () => {
        if (!user || !id) return false;

        if (meanings.length === 0) {
            toast.error("At least one meaning is required");
            return false;
        }

        setSaving(true);
        try {
            await updateTerm({
                id: id as Id<"terms">,
                term: termText,
                meanings: meanings,
                notes,
                status: parseSrsLevel(status),
                favorite,
            });
            playSound("interaction.confirm");
            toast.success("Saved!");
            return true;
        } catch (e) {
            console.error(e);
            playSound("notification.error");
            toast.error("Failed to save");
            return false;
        } finally {
            setSaving(false);
        }
    };

    const isDirty = Boolean(termDoc && (
        termText !== termDoc.term ||
        JSON.stringify(meanings) !== JSON.stringify(termDoc.meanings) ||
        notes !== (termDoc.notes ?? "") ||
        parseSrsLevel(status) !== termDoc.status ||
        favorite !== termDoc.favorite
    ));

    const handleTalkWithL2 = async () => {
        if (!id) return;
        if (isDirty && !(await handleSave())) return;
        openL2Coach({ surface: { kind: "term", termId: id as Id<"terms"> } });
    };

    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

    const handleDelete = async () => {
        if (!user || !id) return;
        await removeTerm({ id: id as Id<"terms"> });
        router.push("/library");
        toast.success("Deleted");
    }

    if (authLoading || convexAuthLoading || !user || !isAuthenticated || termDoc === undefined) {
        return <div className="p-8 text-center">Loading...</div>;
    }

    return (
        <div className="container mx-auto p-4 max-w-2xl min-h-screen pb-32">
            <DeleteAlertDialog
                open={deleteDialogOpen}
                setOpen={setDeleteDialogOpen}
                onConfirm={handleDelete}
                {...termDeletionCopy(termDoc ? { term: termDoc.term, catalogTrack: termDoc.catalogTrack } : null)}
            />

            <div className="flex items-center justify-between mb-6">
                <Button variant="ghost" onClick={navigateBackToLibrary} className="p-0 hover:bg-transparent">
                    <ArrowLeft className="mr-2 h-4 w-4" /> Back
                </Button>
                <div className="flex gap-2">
                    {FEATURES.CONVERSATION_FOCUS_ENABLED && FEATURES.OMNIPRESENT_COACH_AI_ENABLED && <Button variant="outline" onClick={() => void handleTalkWithL2()} disabled={saving}>
                        <MessageCircle className="size-4" />
                        {isDirty ? "Save & talk with L2" : "Talk with L2"}
                    </Button>}
                    <Button
                        variant="destructive"
                        size="icon"
                        onClick={() => setDeleteDialogOpen(true)}
                        aria-label={termDoc?.catalogTrack === "everyday_1000" ? "Remove Term from Library" : "Delete Term"}
                    >
                        <Trash2 className="h-4 w-4" />
                    </Button>
                </div>
            </div>

            <div className="space-y-6">
                <div className="grid gap-2">
                    <Label htmlFor="term-text">Term</Label>
                    <div className="flex items-center gap-2">
                        <TTSPlayButton text={termText} />
                        <Input id="term-text" lang={language} value={termText} onChange={e => setTermText(e.target.value)} className="text-lg font-medium" />
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={toggleFavorite}
                            className="size-10 shrink-0 rounded-full"
                            aria-label={favorite ? "Remove from favorites" : "Add to favorites"}
                            aria-pressed={favorite}
                        >
                            <Star className={`size-5 ${favorite ? "fill-learning-warning text-learning-warning" : "text-muted-foreground"}`} />
                        </Button>
                    </div>
                </div>

                {/* Meanings section */}
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <Label>Meanings</Label>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleGenerateMeanings}
                            disabled={loadingSuggestions || !termText.trim()}
                        >
                            {loadingSuggestions ? (
                                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                            ) : (
                                <Wand2 className="h-4 w-4 mr-2" />
                            )}
                            Generate More
                        </Button>
                    </div>

                    {/* Magic wand picker */}
                    {showPicker && (
                        <div className="space-y-3">
                            <MagicWandPicker
                                suggestions={suggestions}
                                selected={selectedSuggestions}
                                onSelectionChange={setSelectedSuggestions}
                                loading={loadingSuggestions}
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

                    <MeaningsEditor
                        meanings={meanings}
                        onChange={setMeanings}
                    />
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="term-notes">Notes</Label>
                    <Textarea id="term-notes" value={notes} onChange={e => setNotes(e.target.value)} />
                </div>

                <div className="grid gap-2">
                    <LevelSlider
                        value={parseInt(status)}
                        onChange={(v: number) => setStatus(v.toString())}
                        reviewCount={reviewCount}
                    />
                </div>

                <Button className="w-full" onClick={handleSave} disabled={saving}>
                    {saving ? "Saving..." : "Save Changes"}
                </Button>
            </div>
        </div>
    )
}
