import type { LanguageCode } from "@/domains/learning-profile/languages";

export type PartnerLook = "sage" | "clay" | "blue" | "plum" | "rose" | "amber" | "cocoa" | "night";
export type PartnerAccessory = "none" | "cap" | "glasses" | "moustache" | "earrings" | "flower" | "necklace" | "beret" | "bow" | "sparkle" | "bucket-hat" | "beanie" | "beard" | "sunglasses";
export type PartnerHair = "none" | "man-textured-crop" | "man-side-part" | "man-curly-top" | "man-brushed-back" | "man-shoulder-layers" | "man-wavy-shag" | "woman-pixie" | "woman-bob" | "woman-long-waves" | "woman-curls" | "woman-long-straight" | "woman-side-ponytail";
export type PartnerHairColor = "black" | "brown" | "gray" | "blonde";
export type PartnerExpression = "happy" | "playful" | "winking" | "thinking" | "neutral" | "excited";
export type PartnerKind = "buddy" | "romantic" | "colleague";
export type PartnerGender = "unspecified" | "woman" | "man" | "nonbinary";
export type PartnerContext = "work" | "study" | "project" | "conference" | "coworking" | "friends" | "neighborhood" | "online" | "hobby" | "event" | "cafe" | "chance" | null;
export type PartnerAppearance = {
  name: string;
  look: PartnerLook;
  ringLook?: PartnerLook | null;
  innerLook?: PartnerLook | null;
  accessory: PartnerAccessory;
  hair?: PartnerHair;
  hairColor?: PartnerHairColor;
  expression?: PartnerExpression;
  kind?: PartnerKind;
  gender?: PartnerGender;
  personality?: string;
  context?: PartnerContext;
};

const PROPOSALS: Record<LanguageCode, readonly string[]> = {
  it: ["Nico", "Ada", "Luca"],
  es: ["Alex", "Inés", "Dani"],
  fr: ["Camille", "Lou", "Noé"],
  de: ["Mika", "Jana", "Leon"],
};

export function nextPartnerProposal(language: LanguageCode, partners: Array<{ name: string; language: LanguageCode }>) {
  const used = new Set(partners.filter((partner) => partner.language === language).map((partner) => partner.name.toLocaleLowerCase()));
  const name = PROPOSALS[language].find((candidate) => !used.has(candidate.toLocaleLowerCase())) ?? PROPOSALS[language][0];
  return { name };
}
