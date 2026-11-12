"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Clock3, CornerDownLeft, HelpCircle, Leaf, Loader2, MapPin, Mic, Pause, Phone, PhoneOff, Play, RotateCcw, Send, ShoppingBag, Square, Sun, Utensils, Volume2, VolumeX, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { L2Face } from "@/platform/sensory/l2-face/l2-face";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { useCoachAccess } from "@/domains/coach-access/ui/coach-access-provider";
import type { Id } from "../../../../convex/_generated/dataModel";
import { CAST, helpFor, PLACES, REPAIR_LABELS } from "../content";
import { useLifeEpisode } from "../client/use-life-episode";
import { CastSprite, LifeWorld } from "./life-world";
import styles from "./life-episode.module.css";

export function LifeEpisodeScreen() {
  const { user, loading: authLoading } = useAuth();
  const { profile, learningProfileId, loading } = useLanguage();
  if (authLoading || loading) return <main className={styles.gate}><Loader2 className="animate-spin" aria-label="Loading your Italian profile" /></main>;
  if (!user) return <main className={styles.gate}><p>Sign in to step into the piazzetta.</p><Button asChild><Link href="/sign-in?redirect_url=%2Flife">Sign in</Link></Button></main>;
  if (!profile || !learningProfileId || profile.learningLanguage !== "it") return <main className={styles.gate}><p>This episode is Italian-only for now.</p><Button asChild variant="outline"><Link href="/home">Back to L2</Link></Button></main>;
  return <EpisodeGame key={String(learningProfileId)} learningProfileId={learningProfileId} proficiency={profile.proficiencyLevel} defaultName={user.displayName?.includes("@") ? "" : user.displayName?.split(" ")[0] ?? ""} />;
}

function EpisodeGame({ learningProfileId, proficiency, defaultName }: { learningProfileId: Id<"learningProfiles">; proficiency: number; defaultName: string }) {
  const game = useLifeEpisode(learningProfileId, proficiency);
  const { state } = game;
  const [name, setName] = useState(defaultName);
  const [errandsOpen, setErrandsOpen] = useState(false);
  const { availability, loading: accessLoading } = useCoachAccess();
  const access = availability?.capabilities.life_episode_turn;
  const e = state.encounter;
  const speaker = e?.prompt.speaker && e.prompt.speaker !== "learner" ? e.prompt.speaker : "rita";
  const person = CAST[speaker];
  const help = helpFor(state);
  const readyForLunch = ["collected", "neighbor"].includes(state.parcel);
  const isIntro = state.phase === "intro";
  const isPostcard = state.phase === "postcard";
  const inEncounter = state.phase === "encounter" || state.phase === "resolved";
  const phone = e?.id === "call";
  const nextPlace = state.parcel === "home" ? "casa" : state.parcel === "kiosk" ? "edicola" : readyForLunch ? "trattoria" : "mercato";
  const canExplore = state.phase === "exploring" && !game.moving && !game.paused;
  const error = game.error;
  function fill(text: string) { game.setDraft(text); document.getElementById("life-reply")?.focus(); }

  return <main className={styles.game} data-phase={state.phase} data-lunch={readyForLunch}>
    <LifeWorld state={state} onMove={place => game.move({ type: "move", place })} disabled={!canExplore} />

    <header className={styles.header}>
      <Link href="/home" className={styles.back} aria-label="Leave episode"><ArrowLeft size={18} /></Link>
      <div className={styles.heading}><span className={styles.eyebrow}>L2 · A little life in Italian</span><span>Sabato in Piazzetta</span></div>
      <div className={styles.headerActions}>
        <span className={styles.clock}><Sun size={16} /><span>Sabato · {readyForLunch ? "12:30" : "11:45"}</span></span>
        <Button variant="ghost" size="icon-lg" aria-label={game.sound ? "Mute episode" : "Enable sound"} onClick={game.toggleSound}>{game.sound ? <Volume2 /> : <VolumeX />}</Button>
        {!isIntro && !isPostcard && <Button variant="ghost" size="icon-lg" aria-label="Pause episode" onClick={game.pause}><Pause /></Button>}
      </div>
    </header>

    {!isIntro && !isPostcard && <aside className={`${styles.errands} ${errandsOpen ? styles.errandsOpen : ""}`}>
      <button type="button" className={styles.errandsToggle} onClick={() => setErrandsOpen(v => !v)} aria-expanded={errandsOpen}><span>Il tuo sabato</span><span>{Number(state.items.length === 2) + Number(readyForLunch) + Number(state.lunchOrdered)}/3 <ChevronDown size={13} /></span></button>
      <div className={styles.errandsList}>
        <Errand icon={<ShoppingBag size={17} />} done={state.items.length === 2} title="Pomodori e basilico" detail={state.items.length === 2 ? "Nella borsa" : state.items.length === 1 ? "Non dimenticare il basilico" : "Un salto al mercato"} />
        <Errand icon={<Package size={17} />} done={readyForLunch} title="Il pacco arriva oggi" detail={state.parcel === "kiosk" ? "Ti aspetta all'edicola" : state.parcel === "home" ? "Il corriere è sotto casa" : state.parcel === "neighbor" ? "Al sicuro dalla vicina" : state.parcel === "collected" ? "Ritirato" : "Tieni il telefono vicino"} />
        <Errand icon={<Utensils size={17} />} done={state.lunchOrdered} title="Pranzo da Nino" detail={readyForLunch ? "Il tuo tavolo è pronto" : "Alle dodici e mezza"} />
      </div>
    </aside>}

    {isIntro && <section className={styles.intro} aria-label="Start your Saturday">
      <span className={styles.episodeLabel}><span /> One neighborhood. One Saturday.</span>
      <h1>A little Italian.<br />A whole little life.</h1>
      <p>Tomatoes at the market. A parcel on its way. Lunch at Nino’s. And a world that doesn’t always wait for the perfect sentence.</p>
      <div className={styles.introCoach}><L2Face size="dock" expression="playful" /><p>“I’m right here if a sentence ambushes you.”<span>— L2, coming along</span></p></div>
      <form onSubmit={event => { event.preventDefault(); if (access?.allowed) game.start(name); }}>
        <label htmlFor="life-name">What should your neighbors call you?</label>
        <Input id="life-name" value={name} maxLength={32} placeholder="Your first name" onChange={event => setName(event.target.value)} autoComplete="given-name" required />
        <Button type="submit" className={styles.startButton} disabled={!name.trim() || accessLoading || !access?.allowed}>{accessLoading ? <Loader2 className="animate-spin" /> : <>Step outside <ArrowRight size={17} /></>}</Button>
      </form>
      {access && !access.allowed && <p className={styles.accessNote}>This episode uses your role-play access. Come back during your coach time.</p>}
      <div className={styles.introMeta}><Clock3 size={13} /> About 8–12 minutes <span>·</span> Speak or type <span>·</span> Italian</div>
      <p className={styles.experimentNote}>An L2 experiment. Refreshing starts a new Saturday.</p>
    </section>}

    <AnimatePresence mode="wait">
      {inEncounter && e && <motion.section key={`${e.id}-${state.phase === "resolved" ? "resolved" : "active"}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.18 }} className={`${styles.encounterDock} ${phone ? styles.phoneDock : ""}`} aria-label={phone ? "Phone conversation" : `Conversation with ${person.name}`}>
        <div className={styles.dialogueHeader}>
          <span className={styles.portrait}><CastSprite index={person.sprite} /></span>
          <div><span className={styles.personName}>{phone && !e.identityKnown ? "Numero sconosciuto" : person.name}</span><span className={styles.personRole}>{phone ? e.identityKnown ? "Davide · Corriere" : "Chiamata in corso" : e.beat === "company" ? "She called your name." : person.role}</span></div>
          <div className={styles.patience} aria-label={`${e.patience} patience remaining`} title={e.waitMs > 0 ? "They're giving you a moment" : "Silence changes what happens; repair phrases buy you time"}>{[0, 1, 2].map(i => <span key={i} data-active={e.patience > i} />)}</div>
          {phone ? <Phone size={17} className={styles.callIcon} /> : null}
        </div>
        <div className={styles.spokenLine} aria-live="polite">
          {game.captions || e.help >= 2 || !phone ? <><p lang="it">{e.prompt.it}</p>{(game.captions || e.help >= 2) && <span>{e.prompt.en}</span>}</> : <p className={styles.listenPrompt}>{game.speaking ? "Ascolta…" : "Your turn. You can always ask them to repeat."}</p>}
          <Button variant="ghost" size="icon-lg" aria-label="Replay their line" onClick={game.replay} disabled={!game.sound}><Volume2 size={17} /></Button>
        </div>
        {e.slowed && <span className={styles.slowedLabel}>A little slower. Take your time.</span>}
        {state.phase === "resolved" ? <div className={styles.resolvedFooter}><span><Check size={16} />{e.id === "market" ? state.items.length === 2 ? "In the bag." : "Tomatoes in the bag. Basil can wait." : e.id === "call" ? state.parcel === "home" ? "Head home. He's waiting." : state.parcel === "neighbor" ? "Your neighbor has the parcel." : "A different route. Same Saturday." : e.id === "parcel" ? "Parcel collected." : "Lunch is on its way."}</span><Button onClick={() => game.dispatch({ type: "continue" })}>Continue <ArrowRight size={16} /></Button></div> : <>
          {(e.help > 0 || e.nudged) && <div className={styles.helpContent}>
            <span className={styles.helpEyebrow}>L2, in your corner</span>
            <p>{e.help === 0 ? "Frozen? Buy a moment: «Un attimo, per favore.»" : help.nudge}</p>
            {e.help > 0 && <div className={styles.chunks}>{help.chunks.map(chunk => <button key={chunk} type="button" lang="it" onClick={() => fill(chunk)}>{chunk}<CornerDownLeft size={12} /></button>)}</div>}
            {e.help >= 2 && <p className={styles.meaning}><span lang="it">{e.prompt.it}</span><br />{e.prompt.en}</p>}
            {e.help >= 3 && <button type="button" className={styles.suggestedLine} lang="it" onClick={() => fill(help.reply)}>{help.reply}<CornerDownLeft size={14} /></button>}
          </div>}
          {error && <div className={styles.error} role="status">{error}{game.fallback && <Button variant="link" onClick={() => { fill(help.reply); }}>Show a line to keep going</Button>}</div>}
          <form className={styles.composer} onSubmit={event => { event.preventDefault(); void game.send(); }}>
            <Input id="life-reply" aria-label="Your Italian reply" lang="it" autoComplete="off" placeholder={phone && e.beat === "hello" ? "Pronto?" : "What would you say?"} maxLength={1200} value={game.draft} onChange={event => game.setDraft(event.target.value)} />
            <Button type="button" variant={game.recording ? "destructive" : "secondary"} size="icon-lg" aria-label={game.recording ? "Stop recording" : "Record your reply"} onClick={() => void game.toggleRecording()} disabled={game.busy}>{game.recording ? <Square size={15} /> : <Mic size={18} />}</Button>
            <Button type="submit" size="icon-lg" aria-label="Send reply" disabled={!game.draft.trim() || game.busy || game.recording}>{game.busy ? <Loader2 className="animate-spin" /> : <Send size={17} />}</Button>
          </form>
          <div className={styles.dockFooter}><span>{game.recording ? "Listening. Tap stop, then review your words." : game.busy ? "One moment. The world can wait." : "Your words don't have to be perfect."}</span>{game.fallback && game.draft === help.reply && <button type="button" onClick={() => void game.send(help.reply, "text", true)}>Use this line offline</button>}<button type="button" onClick={() => game.setCaptions(!game.captions)}>{game.captions ? "Hide meaning" : "Show meaning"}</button></div>
          {phone && <button type="button" className={styles.hangup} onClick={() => void game.send("La richiamo più tardi.")} disabled={game.busy}><PhoneOff size={15} /> Call back later</button>}
        </>}
      </motion.section>}
    </AnimatePresence>

    {!isIntro && !isPostcard && state.phase !== "ringing" && <aside className={styles.coach}>
      <button type="button" className={styles.coachButton} aria-label="Ask L2 for help" disabled={!e || state.phase !== "encounter" || game.busy} onClick={game.help}><L2Face size="guide" expression={game.busy ? "thinking" : e?.nudged ? "wideEyed" : "neutral"} /><span><HelpCircle size={13} /> {e?.help === 1 ? "Meaning" : e?.help === 2 ? "A line" : "L2 can help"}</span></button>
    </aside>}

    {canExplore && <div className={styles.exploreFooter}>
      <p><MapPin size={15} />{state.notice}</p>
      <nav className={styles.placeNav} aria-label="Walk around the neighborhood">{PLACES.map(p => <button key={p.id} type="button" onClick={() => game.move({ type: "move", place: p.id })} aria-current={state.place === p.id ? "location" : undefined}>{p.name}{p.id === nextPlace && <span />}</button>)}</nav>
      <span className={styles.walkHint}>Click a place to walk there. Tab, arrows and Enter work too.</span>
    </div>}

    <Dialog open={state.phase === "ringing" && !game.paused} onOpenChange={open => { if (!open) game.dispatch({ type: "miss_call" }); }}>
      <DialogContent className={styles.incoming} showCloseButton={false}>
        <DialogHeader><span className={styles.incomingLabel}>Chiamata in arrivo</span><DialogTitle className={styles.callerTitle}>Numero<br />sconosciuto</DialogTitle><DialogDescription>Someone’s calling. Right now.</DialogDescription></DialogHeader>
        <div className={styles.phoneRings}><Phone size={38} /></div>
        <p className={styles.callCoach}>One word is enough to begin.<br /><strong lang="it">Pronto?</strong></p>
        <div className={styles.callActions}><button type="button" onClick={() => game.dispatch({ type: "miss_call" })}><span className={styles.declineCall}><PhoneOff size={25} /></span>Not now</button><button type="button" onClick={() => { game.setCaptions(false); game.dispatch({ type: "answer" }); }}><span className={styles.acceptCall}><Phone size={25} /></span>Answer</button></div>
      </DialogContent>
    </Dialog>

    <Dialog open={game.paused} onOpenChange={open => { if (!open) game.resume(); }}>
      <DialogContent className={styles.pausePanel}><DialogHeader><DialogTitle>A moment to yourself.</DialogTitle><DialogDescription>The piazzetta can wait. Your timers are paused.</DialogDescription></DialogHeader><Button onClick={game.resume}><Play size={16} /> Back to Saturday</Button>{e && <Button variant="outline" onClick={game.restartEncounter}><RotateCcw size={16} /> Restart this encounter</Button>}<Button variant="ghost" onClick={game.restart}><RotateCcw size={16} /> Start a new Saturday</Button><Button variant="ghost" asChild><Link href="/home"><ArrowLeft size={16} /> Leave episode</Link></Button></DialogContent>
    </Dialog>

    {isPostcard && <section className={styles.postcard} aria-label="Your Saturday postcard">
      <span className={styles.eyebrow}>Un sabato tutto tuo</span><Leaf size={28} className={styles.postcardLeaf} /><h1>You got on<br />with your day.</h1><p>Some words came easily. Some needed a second try.<br />That’s a real conversation.</p>
      <div className={styles.postcardErrands}><PostcardLine icon={<ShoppingBag size={18} />} it={state.items.length === 2 ? "Pomodori e basilico. Fatto." : state.items.includes("item:pomodori") ? "Pomodori presi. Basilico dimenticato." : "Il mercato può aspettare."} en={state.items.length === 2 ? "Tomatoes and basil, in the bag." : "Something for next Saturday."} /><PostcardLine icon={<Package size={18} />} it={state.parcel === "neighbor" ? "Il pacco è dalla vicina." : state.callOutcome === "agreed_arrive_now" ? "Il pacco, ritirato a casa." : "Il pacco, ritirato all'edicola."} en={state.parcel === "neighbor" ? "Your neighbor kept it safe." : "A parcel found its way to you."} /><PostcardLine icon={<Utensils size={18} />} it={state.company === "accepted" ? "Pranzo con Chiara." : "Un tavolo tutto per te."} en={state.company === "accepted" ? "Lunch with a familiar face." : state.company === "ignored" ? "Chiara will see you Monday." : "A little lunch on your own."} /></div>
      <div className={styles.repairRecap}><span>Words that kept the day moving</span><div>{Object.entries(REPAIR_LABELS).map(([move, label]) => <span key={move} data-used={state.repairMoves.includes(move as keyof typeof REPAIR_LABELS)} lang="it">{state.repairMoves.includes(move as keyof typeof REPAIR_LABELS) && <Check size={12} />}{label}</span>)}</div></div>
      <div className={styles.reflection}><L2Face size="dock" expression="happy" /><span>{state.callOutcome === "missed" ? "The phone rang. You found another way. Next Saturday, try answering." : "You answered a stranger's call in Italian. That's the scary one."}<small>{state.silenceTicks} quiet moments · {state.maxHelp === 0 ? "No coach help" : `Help used: ${["", "a nudge", "the meaning", "a suggested line"][state.maxHelp]}`}</small></span></div>
      {state.notes.length > 0 && <details className={styles.notes}><summary>A little Italian to take with you</summary>{state.notes.map((note, i) => <p key={i}>{note.learnerSaid} → <strong lang="it">{note.better}</strong><small>{note.why}</small></p>)}</details>}
      <div className={styles.postcardActions}><Button onClick={game.restart}>Another Saturday <RotateCcw size={16} /></Button><Button variant="ghost" asChild><Link href="/home">Back to L2 <ArrowRight size={16} /></Link></Button></div>
    </section>}
  </main>;
}

function Errand({ icon, done, title, detail }: { icon: React.ReactNode; done: boolean; title: string; detail: string }) {
  return <div className={styles.errand} data-done={done}><span>{done ? <Check size={16} /> : icon}</span><div><p lang="it">{title}</p><small lang="it">{detail}</small></div></div>;
}
function PostcardLine({ icon, it, en }: { icon: React.ReactNode; it: string; en: string }) {
  return <div>{icon}<p lang="it">{it}<span lang="en">{en}</span></p></div>;
}
