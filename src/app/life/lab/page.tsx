import { notFound } from "next/navigation";
import { CharacterLab } from "@/domains/life-episode/ui/scene/characters/character-lab";

export default function LifeCharacterLabPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <CharacterLab />;
}
