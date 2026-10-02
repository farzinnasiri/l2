"use client";

import Image from "next/image";
import type { PartnerHair, PartnerHairColor } from "@/domains/practice-partners/model";
import styles from "./partners.module.css";

type HairStyle = Exclude<PartnerHair, "none">;

export function partnerHairAsset(hair: HairStyle, color: PartnerHairColor) {
  return `/images/partners/hair/${hair}-${color}.png`;
}

export function PartnerHairIcon({ hair, color }: { hair: HairStyle; color: PartnerHairColor }) {
  return <Image className={styles.hairOptionArt} src={partnerHairAsset(hair, color)} alt="" width={64} height={64} unoptimized />;
}
