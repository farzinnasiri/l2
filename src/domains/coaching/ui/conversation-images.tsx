"use client";

import { useState } from "react";
import Image from "next/image";
import { Loader2, Maximize2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CoachMessageImage } from "@/domains/coaching/model";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

const passthroughImageLoader = ({ src }: { src: string }) => src;

type ConversationImagePreview = Pick<CoachMessageImage, "fileName" | "width" | "height" | "url"> & {
  id: string;
  uploading?: boolean;
};

export function ConversationImageGrid({ images }: { images: ConversationImagePreview[] }) {
  const [activeImage, setActiveImage] = useState<ConversationImagePreview | null>(null);
  if (!images.length) return null;
  return (
    <Dialog open={Boolean(activeImage)} onOpenChange={(open) => !open && setActiveImage(null)}>
      <div className={cn("mb-3 grid gap-1.5 overflow-hidden rounded-2xl", images.length > 1 && "grid-cols-2")}>
        {images.map((image) => (
          <button
            key={image.id}
            type="button"
            onClick={() => setActiveImage(image)}
            className={cn(
              "group relative block min-h-32 overflow-hidden bg-muted outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
              images.length === 1 ? "aspect-[4/3] max-h-80 min-w-56" : "aspect-square",
            )}
            aria-label={`Enlarge ${image.fileName}`}
          >
            <Image
              loader={passthroughImageLoader}
              unoptimized
              fill
              src={image.url}
              alt={image.fileName}
              sizes={images.length === 1 ? "(max-width: 640px) 80vw, 420px" : "(max-width: 640px) 40vw, 210px"}
              className="object-cover"
            />
            <span className="absolute inset-0 grid place-items-center bg-black/0 text-white transition-colors group-hover:bg-black/15 group-focus-visible:bg-black/15">
              <Maximize2 aria-hidden="true" className="size-5 opacity-0 drop-shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
            </span>
          </button>
        ))}
      </div>
      {activeImage && (
        <DialogContent
          overlayClassName="z-[130] bg-black/70"
          className="z-[140] h-[min(90vh,56rem)] w-[min(94vw,70rem)] max-w-none gap-0 overflow-hidden rounded-2xl border-white/15 bg-black/95 p-3 text-white sm:max-w-none"
        >
          <DialogTitle className="sr-only">{activeImage.fileName}</DialogTitle>
          <DialogDescription className="sr-only">Enlarged conversation image</DialogDescription>
          <div className="relative h-full w-full">
            <Image
              loader={passthroughImageLoader}
              unoptimized
              fill
              src={activeImage.url}
              alt={activeImage.fileName}
              sizes="94vw"
              className="object-contain"
              priority
            />
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}

export function ConversationImageDraftTray({
  images,
  disabled,
  onRemove,
}: {
  images: ConversationImagePreview[];
  disabled?: boolean;
  onRemove: (id: string) => void;
}) {
  if (!images.length) return null;
  return (
    <div className="mb-[7px] ml-1 flex h-12 max-w-[min(45vw,13rem)] shrink-0 gap-1 overflow-x-auto">
      {images.map((image) => (
        <div key={image.id} className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-muted">
          <Image
            loader={passthroughImageLoader}
            unoptimized
            fill
            src={image.url}
            alt={image.fileName}
            sizes="48px"
            className="object-contain"
          />
          {image.uploading && (
            <div className="absolute inset-0 grid place-items-center bg-black/35 text-white" aria-label="Uploading image">
              <Loader2 className="size-5 animate-spin" />
            </div>
          )}
          <button
            type="button"
            disabled={disabled || image.uploading}
            onClick={() => onRemove(image.id)}
            className="absolute right-0.5 top-0.5 grid size-5 place-items-center rounded-full bg-black/65 text-white transition-colors hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-50"
          >
            <X className="size-3" />
            <span className="sr-only">Remove {image.fileName}</span>
          </button>
        </div>
      ))}
    </div>
  );
}
