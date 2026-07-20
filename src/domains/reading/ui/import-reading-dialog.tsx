"use client";

import React, { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useAuth as useClerkAuth } from "@clerk/nextjs";
import { Camera, Check, FileText, Images, Plus, ScanText, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { READING_IMPORT_LIMITS } from "@/domains/reading/import-config";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";

type ImportKind = "images" | "text" | "pdf";

const PROCESSING_STAGES = [
    { label: "Uploading source", icon: Check },
    { label: "Reading the source", icon: ScanText },
    { label: "Structuring and translating", icon: Sparkles },
    { label: "Saving to your library", icon: FileText },
] as const;

function processingState(elapsedSeconds: number) {
    const activeStage = elapsedSeconds < 6 ? 0 : elapsedSeconds < 55 ? 1 : elapsedSeconds < 100 ? 2 : 3;
    const progress = Math.min(94, Math.round(6 + 88 * (1 - Math.exp(-elapsedSeconds / 52))));
    return { activeStage, progress };
}

function formatFileSize(bytes: number) {
    return bytes < 1024 * 1024
        ? `${Math.max(1, Math.round(bytes / 1024))} KB`
        : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function PhotoSelection({ files }: { files: File[] }) {
    const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);

    useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

    if (files.length === 0) return null;
    const totalBytes = files.reduce((total, file) => total + file.size, 0);
    return (
        <div className="rounded-xl bg-muted/60 p-3.5">
            <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                    <p className="text-sm font-semibold">Ready in page order</p>
                    <p className="text-xs text-muted-foreground">{files.length} photos · {formatFileSize(totalBytes)}</p>
                </div>
                <span className="rounded-full bg-background px-2.5 py-1 text-xs font-semibold tabular-nums shadow-sm">
                    {files.length} / {READING_IMPORT_LIMITS.maxImages}
                </span>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-0.5">
                {previews.map((preview, index) => (
                    <div key={preview} className="relative h-20 w-14 shrink-0 overflow-hidden rounded-md bg-background shadow-sm">
                        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${preview})` }} />
                        <span className="absolute right-1 bottom-1 grid size-5 place-items-center rounded-full bg-background/90 text-[10px] font-bold shadow-sm">
                            {index + 1}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}

function ProcessingPanel({ kind, fileCount, elapsedSeconds }: { kind: ImportKind; fileCount: number; elapsedSeconds: number }) {
    const { activeStage, progress } = processingState(elapsedSeconds);
    const sourceLabel = kind === "images"
        ? `${fileCount} photo${fileCount === 1 ? "" : "s"}`
        : kind === "pdf" ? "your PDF" : "your text";

    return (
        <div className="px-5 py-6 sm:px-6 sm:py-7" aria-live="polite">
            <div className="mb-6 flex items-start gap-4">
                <div className="relative grid size-12 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                    <ScanText className="size-5" />
                    <span className="absolute inset-0 animate-ping rounded-full border border-primary/20 motion-reduce:hidden" />
                </div>
                <div className="min-w-0 pt-0.5">
                    <p className="text-lg font-semibold">Preparing {sourceLabel}</p>
                    <p className="mt-1 text-sm text-muted-foreground">Usually takes 1–2 minutes. Keep this window open.</p>
                </div>
            </div>

            <div className="mb-6">
                <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-medium">Estimated progress</span>
                    <span className="tabular-nums text-muted-foreground">{elapsedSeconds}s elapsed</span>
                </div>
                <Progress value={progress} className="h-2.5 bg-primary/10" />
            </div>

            <ol className="space-y-1.5">
                {PROCESSING_STAGES.map(({ label, icon: Icon }, index) => {
                    const complete = index < activeStage;
                    const active = index === activeStage;
                    return (
                        <li key={label} className={cn(
                            "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                            active && "bg-primary/8 font-medium text-foreground",
                            complete && "text-foreground",
                            !complete && !active && "text-muted-foreground/65",
                        )}>
                            <span className={cn(
                                "grid size-6 shrink-0 place-items-center rounded-full border",
                                complete && "border-primary bg-primary text-primary-foreground",
                                active && "border-primary text-primary",
                                !complete && !active && "border-border",
                            )}>
                                {complete ? <Check className="size-3.5" /> : <Icon className={cn("size-3.5", active && "animate-pulse")} />}
                            </span>
                            {label}
                            {active && <span className="ml-auto text-xs text-primary">Now</span>}
                        </li>
                    );
                })}
            </ol>
        </div>
    );
}

function convexSiteUrl() {
    const configured = process.env.NEXT_PUBLIC_CONVEX_SITE_URL;
    if (configured) return configured;
    const cloudUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
    if (!cloudUrl) throw new Error("Convex URL is not configured.");
    return cloudUrl.replace(/\.convex\.cloud$/, ".convex.site");
}

async function responseError(response: Response) {
    const body = await response.json().catch(() => null) as { error?: string } | null;
    return new Error(body?.error || "We couldn't prepare this reading.");
}

async function submitWithRetry(url: string, token: string, body: FormData) {
    let lastError: Error | null = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
            const response = await fetch(url, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
                body,
            });
            if (response.ok) return await response.json() as { readingId: string };
            const error = await responseError(response);
            if (response.status < 500) throw Object.assign(error, { retryable: false });
            lastError = error;
        } catch (error) {
            if (error instanceof Error && "retryable" in error) throw error;
            lastError = error instanceof Error ? error : new Error("Network error");
        }
        if (attempt === 0) await new Promise((resolve) => window.setTimeout(resolve, 750));
    }
    throw lastError ?? new Error("We couldn't prepare this reading.");
}

export function ImportReadingDialog({
    onImported,
    open: controlledOpen,
    onOpenChange,
    trigger,
}: {
    onImported: (readingId: string) => void;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    trigger?: ReactNode | null;
}) {
    const { getToken } = useClerkAuth();
    const { learningProfileId } = useLanguage();
    const { playSound } = useSoundEffects();
    const galleryInput = useRef<HTMLInputElement>(null);
    const cameraInput = useRef<HTMLInputElement>(null);
    const pdfInput = useRef<HTMLInputElement>(null);
    const [internalOpen, setInternalOpen] = useState(false);
    const [kind, setKind] = useState<ImportKind>("images");
    const [files, setFiles] = useState<File[]>([]);
    const [text, setText] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [elapsedSeconds, setElapsedSeconds] = useState(0);
    const open = controlledOpen ?? internalOpen;

    useEffect(() => {
        if (!submitting) {
            setElapsedSeconds(0);
            return;
        }
        const startedAt = Date.now();
        const timer = window.setInterval(() => {
            setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
        }, 1000);
        return () => window.clearInterval(timer);
    }, [submitting]);

    const setOpen = (next: boolean) => {
        if (controlledOpen === undefined) setInternalOpen(next);
        onOpenChange?.(next);
    };

    const reset = () => {
        setFiles([]);
        setText("");
        setKind("images");
    };

    const selectFiles = (next: FileList | null, nextKind: "images" | "pdf") => {
        const selected = Array.from(next ?? []);
        if (nextKind === "images" && selected.length > READING_IMPORT_LIMITS.maxImages) {
            playSound("notification.warning");
            toast.error(`Choose up to ${READING_IMPORT_LIMITS.maxImages} photos.`);
            return;
        }
        setKind(nextKind);
        setFiles(selected);
    };

    const canSubmit = kind === "text" ? text.trim().length > 0 : files.length > 0;

    const submit = async () => {
        if (!canSubmit || submitting || !learningProfileId) return;
        if (text.length > READING_IMPORT_LIMITS.maxTextCharacters) {
            playSound("notification.warning");
            toast.error(`Text must be ${READING_IMPORT_LIMITS.maxTextCharacters.toLocaleString()} characters or fewer.`);
            return;
        }
        setSubmitting(true);
        try {
            const token = await getToken({ template: "convex" });
            if (!token) throw new Error("Your session expired. Sign in again and retry.");
            const body = new FormData();
            body.set("learningProfileId", learningProfileId);
            body.set("kind", kind);
            if (kind === "text") body.set("text", text.trim());
            else files.forEach((file) => body.append("files", file));
            const result = await submitWithRetry(`${convexSiteUrl()}/reading-import`, token, body);
            playSound("hero.complete");
            toast.success("Your reading is ready.");
            setOpen(false);
            reset();
            onImported(result.readingId);
        } catch (error) {
            playSound("notification.error");
            toast.error(error instanceof Error ? error.message : "We couldn't prepare this reading.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(next) => {
            if (!submitting) {
                setOpen(next);
            }
        }}>
            {trigger !== null && (
                <DialogTrigger asChild>
                    {trigger ?? <Button size="sm"><Plus /> Add reading</Button>}
                </DialogTrigger>
            )}
            <DialogContent showCloseButton={!submitting} className="top-auto bottom-0 left-0 flex max-h-[92dvh] w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-b-none rounded-t-3xl p-0 sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:max-w-xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl">
                <DialogHeader className="shrink-0 border-b border-border/60 px-5 py-5 pr-12 text-left sm:px-6">
                    <DialogTitle>{submitting ? "Making your reading" : "Add a reading"}</DialogTitle>
                    <DialogDescription>
                        {submitting
                            ? "We’ll open it as soon as it’s ready."
                            : "Turn photos, pasted text, or a short PDF into an L2 reading."}
                    </DialogDescription>
                </DialogHeader>

                {submitting ? (
                    <ProcessingPanel kind={kind} fileCount={files.length} elapsedSeconds={elapsedSeconds} />
                ) : <div className="space-y-5 overflow-y-auto px-5 py-5 sm:px-6">

                <div className="grid grid-cols-3 gap-2">
                    {([
                        ["images", Images, "Photos"],
                        ["text", FileText, "Text"],
                        ["pdf", FileText, "PDF"],
                    ] as const).map(([value, Icon, label]) => (
                        <button
                            key={value}
                            type="button"
                            onClick={() => {
                                setKind(value);
                                setFiles([]);
                            }}
                            className={cn(
                                "flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-medium transition-colors active:scale-[0.98]",
                                kind === value ? "border-primary bg-primary/10 text-primary" : "border-border/70 hover:bg-muted",
                            )}
                        >
                            <Icon className="size-5" />
                            {label}
                        </button>
                    ))}
                </div>

                {kind === "images" && (
                    <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                            <Button type="button" variant="outline" className="min-h-12" onClick={() => cameraInput.current?.click()}>
                                <Camera /> Take photo
                            </Button>
                            <Button type="button" variant="outline" className="min-h-12" onClick={() => galleryInput.current?.click()}>
                                <Images /> Choose photos
                            </Button>
                        </div>
                        <input
                            ref={cameraInput}
                            className="hidden"
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={(event) => selectFiles(event.target.files, "images")}
                        />
                        <input
                            ref={galleryInput}
                            className="hidden"
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={(event) => selectFiles(event.target.files, "images")}
                        />
                        <p className="text-xs text-muted-foreground">
                            {files.length > 0
                                ? `${files.length} photo${files.length === 1 ? "" : "s"} selected`
                                : `Up to ${READING_IMPORT_LIMITS.maxImages} photos, in reading order.`}
                        </p>
                        <PhotoSelection files={files} />
                    </div>
                )}

                {kind === "text" && (
                    <div className="space-y-2">
                        <Textarea
                            value={text}
                            onChange={(event) => setText(event.target.value)}
                            placeholder="Paste an article, blog post, or other target-language text…"
                            className="min-h-52 resize-y"
                            maxLength={READING_IMPORT_LIMITS.maxTextCharacters}
                        />
                        <p className="text-right text-xs text-muted-foreground">
                            {text.length.toLocaleString()} / {READING_IMPORT_LIMITS.maxTextCharacters.toLocaleString()}
                        </p>
                    </div>
                )}

                {kind === "pdf" && (
                    <div className="space-y-3">
                        <Button type="button" variant="outline" className="min-h-12 w-full" onClick={() => pdfInput.current?.click()}>
                            <FileText /> Choose PDF
                        </Button>
                        <input
                            ref={pdfInput}
                            className="hidden"
                            type="file"
                            accept="application/pdf,.pdf"
                            onChange={(event) => selectFiles(event.target.files, "pdf")}
                        />
                        <p className="text-xs text-muted-foreground">
                            {files[0]?.name ?? `One PDF, up to ${READING_IMPORT_LIMITS.maxPdfPages} pages.`}
                        </p>
                    </div>
                )}

                </div>}

                {!submitting && (
                    <div className="shrink-0 border-t border-border/60 bg-background px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-5">
                        <Button className="min-h-12 w-full" size="lg" disabled={!canSubmit} onClick={submit}>
                            Prepare reading
                        </Button>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
