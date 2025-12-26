"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { doc, getDoc, updateDoc, serverTimestamp, deleteDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Term } from "@/types";
import { useAuth } from "@/components/auth-context";
import { useLanguage } from "@/components/language-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Trash2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { translate } from "@/app/actions";

export default function TermDetail() {
    const { id } = useParams<{ id: string }>();
    const { user } = useAuth();
    const router = useRouter();
    const { getCollectionName } = useLanguage();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // Form states
    const [termText, setTermText] = useState("");
    const [translation, setTranslation] = useState("");
    const [context, setContext] = useState("");
    const [contextTranslation, setContextTranslation] = useState("");
    const [notes, setNotes] = useState("");
    const [status, setStatus] = useState("0");

    useEffect(() => {
        if (!user || !id) return;
        const fetchTerm = async () => {
            const docRef = doc(db, "users", user.uid, getCollectionName(), id);
            const snap = await getDoc(docRef);
            if (snap.exists()) {
                const data = snap.data() as Term;
                setTermText(data.term);
                setTranslation(data.termTranslation);
                setContext(data.contextPhrase || "");
                setContextTranslation(data.contextTranslation || "");
                setNotes(data.notes || "");
                setStatus(data.status.toString());
            } else {
                toast.error("Term not found");
                router.push("/");
            }
            setLoading(false);
        };
        fetchTerm();
    }, [user, id, router]);

    const handleSave = async () => {
        if (!user || !id) return;
        setSaving(true);
        try {
            await updateDoc(doc(db, "users", user.uid, getCollectionName(), id), {
                term: termText,
                termTranslation: translation,
                contextPhrase: context,
                contextTranslation: contextTranslation,
                notes,
                status: parseInt(status),
                updatedAt: serverTimestamp()
            });
            toast.success("Saved!");
        } catch (e) {
            console.error(e);
            toast.error("Failed to save");
        } finally {
            setSaving(false);
        }
    };

    const handleTranslateContext = async () => {
        if (!context) return;
        const toastId = toast.loading("Translating context...");
        try {
            const res = await translate(termText, context);
            // We only update context translation ideally, but usage implies getting context translation.
            setContextTranslation(res.contextTranslation || "");
            toast.dismiss(toastId);
            toast.success("Translated!");
        } catch (e) {
            toast.dismiss(toastId);
            toast.error("Translation failed");
        }
    }

    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

    // Import dynamically or normally - page is client anyway
    const { DeleteAlertDialog } = require("@/components/delete-alert-dialog");


    const handleDelete = async () => {
        if (!user || !id) return;
        await deleteDoc(doc(db, "users", user.uid, getCollectionName(), id));
        router.push("/");
        toast.success("Deleted");
    }

    if (loading) return <div className="p-8 text-center">Loading...</div>;

    return (
        <div className="container mx-auto p-4 max-w-2xl min-h-screen">
            <DeleteAlertDialog
                open={deleteDialogOpen}
                setOpen={setDeleteDialogOpen}
                onConfirm={handleDelete}
            />

            <div className="flex items-center justify-between mb-6">
                <Button variant="ghost" onClick={() => router.push("/")} className="p-0 hover:bg-transparent">
                    <ArrowLeft className="mr-2 h-4 w-4" /> Back
                </Button>
                <div className="flex gap-2">
                    <Button variant="destructive" size="icon" onClick={() => setDeleteDialogOpen(true)}><Trash2 className="h-4 w-4" /></Button>
                </div>
            </div>

            <div className="space-y-6">
                <div className="grid gap-2">
                    <Label>Term</Label>
                    <Input value={termText} onChange={e => setTermText(e.target.value)} className="text-lg font-medium" />
                </div>

                <div className="grid gap-2">
                    <Label>Translation</Label>
                    <Input value={translation} onChange={e => setTranslation(e.target.value)} />
                </div>

                <div className="grid gap-2">
                    <Label>Context Phrase</Label>
                    <div className="flex gap-2">
                        <Input value={context} onChange={e => setContext(e.target.value)} />
                        <Button variant="outline" size="icon" onClick={handleTranslateContext} title="Translate Context">
                            <Wand2 className="h-4 w-4" />
                        </Button>
                    </div>
                </div>

                <div className="grid gap-2">
                    <Label>Context Translation</Label>
                    <Input value={contextTranslation} onChange={e => setContextTranslation(e.target.value)} />
                </div>

                <div className="grid gap-2">
                    <Label>Notes</Label>
                    <Textarea value={notes} onChange={e => setNotes(e.target.value)} />
                </div>

                <div className="grid gap-2">
                    <Label>Level</Label>
                    <Tabs value={status} onValueChange={setStatus}>
                        <TabsList className="grid w-full grid-cols-5">
                            {[0, 1, 2, 3, 4].map(s => <TabsTrigger key={s} value={s.toString()}>{s}</TabsTrigger>)}
                        </TabsList>
                    </Tabs>
                </div>

                <Button className="w-full" onClick={handleSave} disabled={saving}>
                    {saving ? "Saving..." : "Save Changes"}
                </Button>
            </div>
        </div>
    )
}
