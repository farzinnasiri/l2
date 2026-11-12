"use client";

import { useRef, useState, type ReactNode, type RefObject } from "react";
import { BarChart3, ChevronRight, Clock3, House, Loader2, LogOut, Plus, Settings, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogHeader, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { LanguageProfileSwitcher } from "@/domains/learning-profile/ui/language-profile-switcher";
import { SettingsDialog } from "@/domains/learning-profile/ui/settings-dialog";
import { AvailabilityShortcut } from "@/domains/coach-access/ui/availability-shortcut";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { cn } from "@/lib/utils";
import { ActivityIsland } from "./activity-island";
import { ChatConsistencyIsland } from "./chat-consistency-island";
import { ChatProfileLevelIsland } from "./chat-profile-level-island";
import { HeaderInbox } from "./chat-home-inbox";
import { initials, type DashboardData, type LearningPlanOverview } from "./chat-home-data";
import welcomeStyles from "./chat-welcome.module.css";
import { JourneyInvitation } from "@/domains/learning-plan/ui/journey-invitation";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { FEATURES } from "@/constants/features";

export function ChatHomeHeader({
    dashboardData,
    identity,
    coachAvailable,
    nextCoachAt,
    isWelcome,
    isLoadingSession,
    onReportCommitment,
    onAdjustCommitment,
    onHistory,
    onToggleHistory,
    homeAction,
    onProgress,
    onSignOut,
    historyOpen,
    historyTriggerRef,
    sessionStatus,
    goalCompletion,
    conversationLabel,
}: {
    dashboardData: DashboardData | undefined;
    identity: { imageUrl?: string | null; name?: string | null; email?: string | null };
    coachAvailable: boolean;
    nextCoachAt?: number;
    isWelcome: boolean;
    isLoadingSession: boolean;
    onReportCommitment: (goalId: string, commitmentId: string) => void;
    onAdjustCommitment: (goalId: string, commitmentId: string) => void;
    onHistory: (anchor: HTMLElement) => void;
    onToggleHistory: () => void;
    homeAction?: { kind: "new-chat" | "home"; onClick: () => void };
    onProgress: () => void;
    onSignOut: () => void;
    historyOpen: boolean;
    historyTriggerRef: RefObject<HTMLButtonElement | null>;
    sessionStatus?: ReactNode;
    goalCompletion?: { id: string; message: string } | null;
    conversationLabel?: string;
}) {
    const { learningProfileId } = useLanguage();
    const { playSound } = useSoundEffects();
    const activity = (
        <ActivityIsland
            goalCompletion={goalCompletion}
            data={dashboardData}
            coachAvailable={coachAvailable}
            nextCoachAt={nextCoachAt}
            quiet={!isWelcome}
            onReportCommitment={onReportCommitment}
            onAdjustCommitment={onAdjustCommitment}
        />
    );

    // Desktop hangs the Battery from the Today pill; phones already show it
    // inside the Today capsule.
    const desktopActivity = (
        <ActivityIsland
            goalCompletion={goalCompletion}
            data={dashboardData}
            coachAvailable={coachAvailable}
            nextCoachAt={nextCoachAt}
            quiet={!isWelcome}
            onReportCommitment={onReportCommitment}
            onAdjustCommitment={onAdjustCommitment}
            chin={<ChatConsistencyIsland data={dashboardData} variant="chin" />}
        />
    );

    return (
        <header data-app-header className="fixed inset-x-0 top-0 z-[100] bg-background/90 px-4 py-3 backdrop-blur-xl sm:px-8 sm:py-5">
            <div className={welcomeStyles.mobileHeader}>
                <LanguageProfileSwitcher className={welcomeStyles.mobileLanguage} morphFromTrigger showLabel />
                {activity}
                {dashboardData
                    ? <HeaderInbox data={dashboardData} triggerClassName={welcomeStyles.mobileIcon} />
                    : <Button type="button" variant="ghost" size="icon" className={welcomeStyles.mobileIcon} disabled aria-label="Loading inbox"><Loader2 className="size-4 animate-spin" /></Button>}
                <MobileProfileMenu
                    imageUrl={identity.imageUrl}
                    name={identity.name}
                    email={identity.email}
                    level={dashboardData?.learningPlan.level}
                    historyDisabled={isLoadingSession}
                    onHistory={onHistory}
                    homeAction={homeAction}
                    onProgress={onProgress}
                    onSignOut={onSignOut}
                />
            </div>
            <div className={cn(welcomeStyles.headerGrid, welcomeStyles.desktopHeader)}>
                <div className={welcomeStyles.headerLeft}>
                    <ChatProfileLevelIsland
                        imageUrl={identity.imageUrl}
                        name={identity.name}
                        email={identity.email}
                        level={dashboardData?.learningPlan.level}
                        triggerClassName={welcomeStyles.headerAvatar}
                    />
                    <div className={welcomeStyles.headerLanguage}><LanguageProfileSwitcher className={welcomeStyles.headerControl} morphFromTrigger /></div>
                    <AvailabilityShortcut triggerClassName={welcomeStyles.headerControl} morphFromTrigger onNavigate={() => playSound("navigation.forward")} />
                </div>
                <div className={welcomeStyles.headerIsland}>
                    {desktopActivity}
                </div>
                <div className={welcomeStyles.headerRight}>
                    {dashboardData && <HeaderInbox data={dashboardData} triggerClassName={welcomeStyles.headerControl} />}
                    <Button
                        onClick={() => {
                            playSound(historyOpen ? "overlay.collapse" : "overlay.expand");
                            onToggleHistory();
                        }}
                        ref={historyTriggerRef}
                        variant="ghost"
                        size="icon"
                        className={cn(welcomeStyles.headerControl, welcomeStyles.headerHistory)}
                        disabled={isLoadingSession}
                    >
                        <Clock3 className="h-5 w-5" />
                        <span className="sr-only">Session history</span>
                    </Button>
                    <SettingsDialog triggerClassName={welcomeStyles.headerControl} />
                    {sessionStatus && <div className={welcomeStyles.headerSessionStatusSlot}>{sessionStatus}</div>}
                    {homeAction && <Button
                        onClick={homeAction.onClick}
                        variant="outline"
                        className={cn(
                            "size-[50px] rounded-full border-border bg-card p-0 text-primary shadow-[0_3px_10px_#1118270b]",
                            welcomeStyles.newChat,
                        )}
                        aria-label={homeAction.kind === "home" ? "Home" : "New conversation"}
                        disabled={homeAction.kind === "new-chat" && isLoadingSession}
                    >
                        {homeAction.kind === "home" ? <House className="size-5" /> : <Plus className="size-5" />}
                    </Button>}
                </div>
            </div>
            {conversationLabel && <div className="absolute left-4 top-[calc(100%+4px)] sm:left-8"><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{conversationLabel}</span></div>}
            {isWelcome && (FEATURES.CATCH_UP_JOURNEY_ENABLED || FEATURES.EVERYDAY_1000_ENABLED) && learningProfileId && (
                <div className={welcomeStyles.journeyRecommendation}>
                    <JourneyInvitation learningProfileId={learningProfileId} />
                </div>
            )}
        </header>
    );
}

function MobileProfileMenu({
    imageUrl,
    name,
    email,
    level,
    historyDisabled,
    onHistory,
    homeAction,
    onProgress,
    onSignOut,
}: {
    imageUrl?: string | null;
    name?: string | null;
    email?: string | null;
    level?: LearningPlanOverview["level"];
    historyDisabled: boolean;
    onHistory: (anchor: HTMLElement) => void;
    homeAction?: { kind: "new-chat" | "home"; onClick: () => void };
    onProgress: () => void;
    onSignOut: () => void;
}) {
    const [open, setOpen] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    const reduceMotion = useReducedMotion();

    const closeThen = (action: () => void) => {
        setOpen(false);
        window.setTimeout(action, 0);
    };

    return <Dialog open={open} onOpenChange={setOpen}>
        <button ref={trigger} type="button" className={welcomeStyles.mobileAvatar} onClick={() => setOpen(true)} aria-label="Open profile menu">
            <Avatar className="size-full">
                <AvatarImage src={imageUrl ?? undefined} alt={name || "User avatar"} />
                <AvatarFallback>{initials(name, email)}</AvatarFallback>
            </Avatar>
        </button>
        <AnimatePresence>
        {open && <DialogPortal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
                <motion.div className="fixed inset-0 z-[150] bg-black/[0.13] sm:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} />
            </DialogPrimitive.Overlay>
            <DialogPrimitive.Content asChild forceMount aria-describedby={undefined} onCloseAutoFocus={(event) => { event.preventDefault(); trigger.current?.focus(); }} className="sm:hidden">
                <motion.div
                    className="fixed bottom-0 left-0 z-[151] max-h-[88dvh] w-full overflow-y-auto rounded-t-3xl border border-x-0 border-b-0 bg-card outline-none"
                    initial={reduceMotion ? { opacity: 0 } : { transform: "translateY(100%)" }}
                    animate={reduceMotion ? { opacity: 1 } : { transform: "translateY(0%)" }}
                    exit={reduceMotion ? { opacity: 0 } : { transform: "translateY(100%)" }}
                    transition={{ duration: reduceMotion ? 0.16 : 0.28, ease: [0.32, 0.72, 0, 1] }}
                >
            <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-muted-foreground/25" aria-hidden="true" />
            <DialogHeader className="relative border-b border-border/60 px-5 pb-4 pt-3 text-left">
                <div className="flex items-center gap-3 pr-8">
                    <Avatar className="size-12 border border-border"><AvatarImage src={imageUrl ?? undefined} alt="" /><AvatarFallback>{initials(name, email)}</AvatarFallback></Avatar>
                    <div className="min-w-0"><DialogTitle className="truncate">{name || "Your profile"}</DialogTitle><p className="truncate text-xs text-muted-foreground">{email}</p></div>
                </div>
                <DialogPrimitive.Close className="absolute top-3 right-3 grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-muted" aria-label="Close profile menu">
                    <X className="size-4" />
                </DialogPrimitive.Close>
            </DialogHeader>
            <div className="space-y-2 px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                {level && <div className="rounded-2xl bg-primary-surface px-4 py-3 text-sm"><span className="font-semibold">Language level {level.currentLevel}</span><span className="ml-2 text-xs text-muted-foreground">{level.readiness}% toward the next level</span></div>}
                {homeAction && <MobileProfileAction icon={homeAction.kind === "home" ? <House className="size-5" /> : <Plus className="size-5" />} label={homeAction.kind === "home" ? "Home" : "New conversation"} onClick={() => closeThen(homeAction.onClick)} />}
                <MobileProfileAction icon={<Clock3 className="size-5" />} label="Session history" disabled={historyDisabled} onClick={() => {
                    const anchor = trigger.current;
                    if (anchor) closeThen(() => onHistory(anchor));
                }} />
                <MobileProfileAction icon={<BarChart3 className="size-5" />} label="Learning progress" onClick={() => closeThen(onProgress)} />
                <SettingsDialog trigger={<button type="button" className={welcomeStyles.mobileMenuAction}><Settings className="size-5" /><span>Settings and profile</span><ChevronRight className="ml-auto size-4 text-muted-foreground" /></button>} />
                <div className="my-2 border-t border-border/60" />
                <MobileProfileAction icon={<LogOut className="size-5" />} label="Sign out" destructive onClick={() => closeThen(onSignOut)} />
            </div>
                </motion.div>
            </DialogPrimitive.Content>
        </DialogPortal>}
        </AnimatePresence>
    </Dialog>;
}

function MobileProfileAction({ icon, label, onClick, disabled, destructive = false }: { icon: ReactNode; label: string; onClick: () => void; disabled?: boolean; destructive?: boolean }) {
    return <button type="button" className={cn(welcomeStyles.mobileMenuAction, destructive && "text-destructive")} onClick={onClick} disabled={disabled}>{icon}<span>{label}</span><ChevronRight className="ml-auto size-4 text-muted-foreground" /></button>;
}
