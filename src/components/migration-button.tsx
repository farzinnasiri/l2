"use client";

import { useState } from "react";
import { useAuth } from "@/components/auth-context";
import { db } from "@/lib/firebase";
import { collection, query, getDocs, writeBatch, doc } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function MigrationButton() {
    const { user } = useAuth();
    const [open, setOpen] = useState(false);
    const [migrating, setMigrating] = useState(false);

    const handleMigration = async () => {
        if (!user) return;
        setOpen(false); // Close dialog

        setMigrating(true);
        const toastId = toast.loading("Migrating data...");

        try {
            // 1. Get all docs from old collection
            const oldRef = collection(db, "users", user.uid, "terms");
            const q = query(oldRef);
            const snapshot = await getDocs(q);

            if (snapshot.empty) {
                toast.dismiss(toastId);
                toast.info("No terms found in old database.");
                setMigrating(false);
                return;
            }

            // 2. Write to new collection 'terms_it'
            const newRef = collection(db, "users", user.uid, "terms_it");
            const batch = writeBatch(db);
            let count = 0;

            snapshot.docs.forEach(d => {
                const data = d.data();
                const newDocRef = doc(newRef, d.id); // Keep same ID
                batch.set(newDocRef, data);
                count++;
            });

            await batch.commit();

            toast.dismiss(toastId);
            toast.success(`Migrated ${count} terms to Italian workspace!`);
        } catch (error) {
            console.error(error);
            toast.dismiss(toastId);
            toast.error("Migration failed.");
        } finally {
            setMigrating(false);
        }
    };

    return (
        <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogTrigger asChild>
                <Button variant="ghost" className="w-full justify-start text-xs text-muted-foreground" disabled={migrating}>
                    {migrating ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : null}
                    Migrate Legacy Data (→ IT)
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Migrate Legacy Data?</AlertDialogTitle>
                    <AlertDialogDescription>
                        This will copy all terms from the original 'terms' collection to the new Italian workspace ('terms_it'). Use this if you have existing data from before the multi-language update.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleMigration}>Continue</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
