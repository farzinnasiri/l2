"use client";

import { Button } from "@/components/ui/button";
import { useTTS } from "@/platform/audio/tts-context";
import { cn } from "@/lib/utils";
import { DEFAULT_VOICE, VOICES } from "@/platform/audio/tts-config";
import { Speed } from "@/platform/audio/model";
import { Rabbit, Turtle, Volume2 } from "lucide-react";
import { useLanguage } from "../language-context";
import { IconTooltip } from "@/components/ui/icon-tooltip";

const VOICE_DEMO_TEXT = "This is how your daily words and stories will sound.";
const SPEED_DEMO_TEXT = "You can slow playback down while learning, then return to default speed.";

export function VoiceStep() {
    const { profile } = useLanguage();
    const canPreview = profile?.setupStatus === "completed";
    const { voice, setVoice, speed, setSpeed, play } = useTTS();

    const previewVoice = (voiceId: string) => {
        setVoice(voiceId);
        if (canPreview) void play(VOICE_DEMO_TEXT);
    };

    const previewSpeed = (nextSpeed: Speed) => {
        setSpeed(nextSpeed);
        if (canPreview) void play(SPEED_DEMO_TEXT);
    };

    return (
        <div className="flex w-full flex-col items-center gap-8 px-4">
            <div className="w-full max-w-md space-y-7">
                <div className="space-y-2 text-center">
                    <h2 className="text-3xl font-bold tracking-tight">Choose your audio</h2>
                    <p className="text-sm text-muted-foreground">
                        Pick a voice and default speed for pronunciation and story playback.
                    </p>
                </div>

                <fieldset className="space-y-3">
                    <legend className="text-sm font-semibold">Voice</legend>
                    <div className="grid gap-3">
                        {VOICES.map((option) => {
                            const selected = voice === option.id;
                            return (
                                <div
                                    key={option.id}
                                    className={cn(
                                        "flex min-h-20 items-center justify-between rounded-2xl border p-4 text-left transition-[background-color,border-color,box-shadow] duration-[var(--duration-fast)] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                                        selected ? "border-primary bg-primary/8 shadow-xs" : "border-border bg-card",
                                    )}
                                >
                                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                                        <input
                                            type="radio"
                                            name="onboarding-voice"
                                            value={option.id}
                                            checked={selected}
                                            onChange={() => setVoice(option.id)}
                                            className="size-4 accent-primary"
                                        />
                                        <div className="min-w-0">
                                            <div className="font-semibold">{option.label}</div>
                                            <div className="text-xs text-muted-foreground">
                                                {option.gender} - {option.description}
                                            </div>
                                        </div>
                                    </label>
                                    <IconTooltip label={`Preview ${option.label}`}>
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant={selected ? "default" : "outline"}
                                            className="shrink-0 rounded-full"
                                            onClick={() => previewVoice(option.id)}
                                            disabled={!canPreview}
                                            aria-label={`Preview ${option.label}`}
                                        >
                                            <Volume2 className="h-4 w-4" />
                                        </Button>
                                    </IconTooltip>
                                </div>
                            );
                        })}
                    </div>
                    {!canPreview && <p className="text-xs text-muted-foreground">Voice previews are available after setup.</p>}
                </fieldset>

                <section className="space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="text-sm font-semibold">Default speed</div>
                        <button
                            type="button"
                            className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                            onClick={() => {
                                setVoice(DEFAULT_VOICE);
                                setSpeed(Speed.Normal);
                            }}
                        >
                            Reset
                        </button>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <Button
                            type="button"
                            variant={speed === Speed.Slow ? "default" : "outline"}
                            aria-pressed={speed === Speed.Slow}
                            className="h-16 rounded-2xl text-base font-semibold"
                            onClick={() => previewSpeed(Speed.Slow)}
                        >
                            <Turtle className="mr-2 h-5 w-5" />
                            Slow
                        </Button>
                        <Button
                            type="button"
                            variant={speed === Speed.Normal ? "default" : "outline"}
                            aria-pressed={speed === Speed.Normal}
                            className="h-16 rounded-2xl text-base font-semibold"
                            onClick={() => previewSpeed(Speed.Normal)}
                        >
                            <Rabbit className="mr-2 h-5 w-5" />
                            Normal
                        </Button>
                    </div>
                </section>
            </div>
        </div>
    );
}
