import Image from "next/image";
import { cn } from "@/lib/utils";

export function L2Mark({
  className,
  priority = false,
}: {
  className?: string;
  priority?: boolean;
}) {
  return (
    // Product surfaces use the face-only mark so it inherits their background.
    <Image
      src="/brand/l2-face-smile-transparent.svg"
      alt="L2"
      width={512}
      height={512}
      className={cn("block aspect-square shrink-0", className)}
      draggable={false}
      priority={priority}
    />
  );
}
