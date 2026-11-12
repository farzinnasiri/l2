"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Image as ImageIcon, Maximize2, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { captureSceneDescriptionInteraction } from "@/domains/scene-description/client/scene-description-observability";
import type { SceneDescriptionSession } from "@/domains/scene-description/model";
import { sceneDescriptionStyle } from "@/domains/scene-description/model";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

const SCENE_LENS_EASE = MOTION_EASE_OUT;
const subscribeToClient = () => () => undefined;

function ClientPortal({ children }: { children: ReactNode }) {
  const mounted = useSyncExternalStore(subscribeToClient, () => true, () => false);
  return mounted ? createPortal(children, document.body) : null;
}

function SceneImage({ session, sizes }: { session: SceneDescriptionSession; sizes: string }) {
  return session.imageUrl ? (
    <Image
      src={session.imageUrl}
      alt={session.plan?.altText ?? "Generated scene to describe"}
      fill
      unoptimized
      priority
      sizes={sizes}
      className="object-cover"
    />
  ) : (
    <div className="grid h-full place-items-center text-muted-foreground">
      <ImageIcon className="size-8" />
    </div>
  );
}

export function SceneDescriptionCanvas({ session }: { session: SceneDescriptionSession }) {
  const style = sceneDescriptionStyle(session.style);
  const figureRef = useRef<HTMLElement>(null);
  const lensShownRef = useRef(false);
  const reduceMotion = useReducedMotion();
  const [lensVisible, setLensVisible] = useState(false);
  const [lensCollapsed, setLensCollapsed] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);

  useEffect(() => {
    const figure = figureRef.current;
    if (!figure || !session.imageUrl) return;
    const viewport = figure.closest<HTMLElement>("[data-slot='message-scroller-viewport']");
    let frame = 0;
    const sceneHasPassedHeader = () => {
      const header = document.querySelector<HTMLElement>("[data-app-header]");
      const headerBottom = Math.ceil(header?.getBoundingClientRect().bottom ?? 96);
      return figure.getBoundingClientRect().bottom <= headerBottom + 1;
    };
    const updateLensVisibility = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        setLensVisible(sceneHasPassedHeader());
      });
    };
    setLensVisible(sceneHasPassedHeader());
    const initialPositionTimer = window.setTimeout(updateLensVisibility, 250);
    viewport?.addEventListener("scroll", updateLensVisibility, { passive: true });
    window.addEventListener("resize", updateLensVisibility);
    return () => {
      window.clearTimeout(initialPositionTimer);
      viewport?.removeEventListener("scroll", updateLensVisibility);
      window.removeEventListener("resize", updateLensVisibility);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [session.imageUrl, session._id]);

  useEffect(() => {
    setLensCollapsed(false);
    setViewerOpen(false);
    lensShownRef.current = false;
  }, [session._id]);

  useEffect(() => {
    if (!lensVisible || lensShownRef.current) return;
    lensShownRef.current = true;
    captureSceneDescriptionInteraction("lens_shown", String(session._id));
  }, [lensVisible, session._id]);

  const openViewer = () => {
    captureSceneDescriptionInteraction("viewer_opened", String(session._id));
    setViewerOpen(true);
  };

  const handleViewerOpenChange = (open: boolean) => {
    if (!open && viewerOpen) {
      captureSceneDescriptionInteraction("viewer_closed", String(session._id));
    }
    setViewerOpen(open);
  };

  const collapseLens = () => {
    captureSceneDescriptionInteraction("lens_collapsed", String(session._id));
    setLensCollapsed(true);
  };

  const restoreLens = () => {
    captureSceneDescriptionInteraction("lens_restored", String(session._id));
    setLensCollapsed(false);
  };

  return (
    <>
      <figure
        ref={figureRef}
        className="mx-auto w-full max-w-3xl overflow-hidden rounded-[1.75rem] border border-border/70 bg-card shadow-[0_22px_60px_-42px_rgba(0,0,0,0.8)]"
      >
        <button
          type="button"
          aria-label="Open full scene"
          onClick={openViewer}
          className="group relative block aspect-[4/3] w-full bg-muted text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40"
        >
          <SceneImage
            session={session}
            sizes="(max-width: 768px) calc(100vw - 2rem), 768px"
          />
          {session.imageUrl && (
            <span className="absolute right-3 top-3 grid size-10 place-items-center rounded-full border border-white/65 bg-background/85 text-foreground opacity-0 shadow-sm backdrop-blur-sm transition-[opacity,transform] duration-[var(--duration-press)] group-hover:opacity-100 group-focus-visible:opacity-100 group-active:scale-[0.97] motion-reduce:transition-none">
              <Maximize2 aria-hidden="true" className="size-4" />
            </span>
          )}
        </button>
        <figcaption className="flex items-center justify-between gap-3 border-t border-border/60 px-4 py-2.5 text-xs">
          <span className="truncate font-semibold">{session.plan?.title ?? "Generated Scene"}</span>
          <span className="shrink-0 text-muted-foreground">{style.label}</span>
        </figcaption>
      </figure>

      <Dialog open={viewerOpen} onOpenChange={handleViewerOpenChange}>
        <ClientPortal>
          <AnimatePresence initial={false}>
            {lensVisible && session.imageUrl && (
              lensCollapsed ? (
                <motion.button
                  key="scene-lens-collapsed"
                  type="button"
                  aria-label="Show scene reference"
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                  transition={{ duration: reduceMotion ? 0.08 : 0.18, ease: SCENE_LENS_EASE }}
                  onClick={restoreLens}
                  className="fixed right-4 top-28 z-30 grid size-12 place-items-center rounded-full border border-border/70 bg-background/92 text-foreground shadow-lg backdrop-blur-md transition-transform active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 min-[1280px]:right-6"
                >
                  <ImageIcon aria-hidden="true" className="size-5" />
                </motion.button>
              ) : (
                <motion.aside
                  key="scene-lens"
                  aria-label="Scene reference"
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: reduceMotion ? 0.08 : 0.22, ease: SCENE_LENS_EASE }}
                  className="fixed left-1/2 top-28 z-30 flex h-20 w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 items-center gap-3 rounded-[1.25rem] border border-border/70 bg-background/94 p-2 shadow-lg backdrop-blur-md min-[1280px]:left-auto min-[1280px]:right-6 min-[1280px]:h-auto min-[1280px]:w-56 min-[1280px]:translate-x-0 min-[1280px]:flex-col min-[1280px]:items-stretch min-[1440px]:w-72"
                >
                  <button
                    type="button"
                    aria-label="Open full scene"
                    onClick={openViewer}
                    className="group relative aspect-[4/3] h-16 shrink-0 overflow-hidden rounded-[0.85rem] bg-muted outline-none focus-visible:ring-2 focus-visible:ring-primary/40 min-[1280px]:h-auto min-[1280px]:w-full"
                  >
                    <SceneImage
                      session={session}
                      sizes="(min-width: 1440px) 288px, (min-width: 1280px) 224px, 80px"
                    />
                    <span className="absolute inset-0 grid place-items-center bg-black/0 text-white transition-colors group-hover:bg-black/15 group-focus-visible:bg-black/15">
                      <Maximize2 aria-hidden="true" className="size-4 opacity-0 drop-shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
                    </span>
                  </button>
                  <div className="min-w-0 flex-1 px-0.5 min-[1280px]:px-1 min-[1280px]:pb-1">
                    <p className="truncate text-sm font-semibold">{session.plan?.title ?? "Generated Scene"}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">Keep the scene in view</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Collapse scene reference"
                    onClick={collapseLens}
                    className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground transition-[background-color,color,transform] hover:bg-muted hover:text-foreground active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 min-[1280px]:absolute min-[1280px]:right-2 min-[1280px]:top-2 min-[1280px]:bg-background/85 min-[1280px]:shadow-sm"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </button>
                </motion.aside>
              )
            )}
          </AnimatePresence>
        </ClientPortal>
        <DialogContent
          overlayClassName="z-[130]"
          className="z-[140] w-[min(calc(100vw-2rem),calc((100vh-7rem)*4/3))] max-w-none gap-0 overflow-hidden rounded-[1.5rem] border-border/70 p-0 sm:max-w-none"
        >
          <DialogTitle className="sr-only">{session.plan?.title ?? "Generated Scene"}</DialogTitle>
          <DialogDescription className="sr-only">
            Full view of the scene used in this Scene Description Session.
          </DialogDescription>
          <div className="relative aspect-[4/3] w-full bg-muted">
            <SceneImage session={session} sizes="min(calc(100vw - 2rem), calc((100vh - 7rem) * 4 / 3))" />
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-border/60 bg-background px-4 py-3 text-sm">
            <span className="truncate font-semibold">{session.plan?.title ?? "Generated Scene"}</span>
            <span className="shrink-0 text-muted-foreground">{style.label}</span>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
