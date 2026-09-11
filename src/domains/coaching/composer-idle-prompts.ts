import type { LanguageCode } from "@/domains/learning-profile/languages";

const IDLE_PROMPTS: Record<LanguageCode, {
  shared: readonly string[];
  named: (name: string) => readonly string[];
}> = {
  it: {
    shared: [
      "Come va?",
      "Ciao, come stai?",
      "Hey L2, parliamo della mia giornata…",
      "Che fai di bello?",
      "Non so cosa dire. Inizia tu.",
      "Aiutami a raccontare cosa ho fatto oggi.",
      "Facciamo una piccola conversazione.",
      "Dammi qualcosa di utile da dire adesso.",
    ],
    named: (name) => [
      `Ciao L2, sono ${name}. Parliamo della mia giornata.`,
      `${name}, aiutami a dire com'è andata oggi.`,
    ],
  },
  de: {
    shared: [
      "Wie geht's?",
      "Na, alles gut?",
      "Hey L2, lass uns über meinen Tag reden…",
      "Was machst du so?",
      "Ich weiß nicht, was ich sagen soll. Fang du an.",
      "Hilf mir zu erzählen, was ich heute gemacht habe.",
      "Lass uns ein kleines Gespräch versuchen.",
      "Gib mir etwas Nützliches, das ich jetzt sagen kann.",
    ],
    named: (name) => [
      `Hey L2, hier ist ${name}. Lass uns über meinen Tag reden.`,
      `${name}, hilf mir zu sagen, wie der Tag war.`,
    ],
  },
  es: {
    shared: [
      "¿Qué tal?",
      "Hola, ¿cómo estás?",
      "Hey L2, hablemos de mi día…",
      "¿Qué haces?",
      "No sé qué decir. Empieza tú.",
      "Ayúdame a contar lo que hice hoy.",
      "Hagamos una conversación corta.",
      "Dame algo útil para decir ahora.",
    ],
    named: (name) => [
      `Hola L2, soy ${name}. Hablemos de mi día.`,
      `${name}, ayúdame a decir cómo me fue hoy.`,
    ],
  },
  fr: {
    shared: [
      "Ça va ?",
      "Salut, ça va ?",
      "Hey L2, parlons de ma journée…",
      "Tu fais quoi ?",
      "Je ne sais pas quoi dire. Commence toi.",
      "Aide-moi à raconter ce que j'ai fait aujourd'hui.",
      "On essaie une petite conversation.",
      "Donne-moi quelque chose d'utile à dire maintenant.",
    ],
    named: (name) => [
      `Salut L2, c'est ${name}. Parlons de ma journée.`,
      `${name}, aide-moi à dire comment s'est passée la journée.`,
    ],
  },
};

export function composerIdlePromptPool(input: {
  name: string | null;
  language: LanguageCode;
}): string[] {
  const pack = IDLE_PROMPTS[input.language];
  return [
    ...pack.shared,
    ...(input.name ? pack.named(input.name) : []),
  ];
}

export function shuffleIdlePrompts(prompts: readonly string[], random = Math.random): string[] {
  const next = [...prompts];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

export function typewriterStepDelay(input: { deleting: boolean; nextChar: string | null }): number {
  if (input.deleting) return 22;
  if (input.nextChar === " ") return 52;
  if (input.nextChar === "," || input.nextChar === "." || input.nextChar === "?" || input.nextChar === "!") return 160;
  return 36;
}
