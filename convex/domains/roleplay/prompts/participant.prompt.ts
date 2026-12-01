export function roleplayParticipantIdentity(displayName: string | undefined) {
  const name = displayName?.trim();
  const knownName = name && name.toLowerCase() !== "learner" && !name.includes("@");
  return `PARTICIPANT IDENTITY (authoritative over invented scene details):
${knownName ? `The participant's profile name is ${JSON.stringify(name)}. Use only this name if addressing them by name; do not invent a nickname or replace it with a fictional identity.` : "The participant's name is not known. Do not invent a name or nickname. Address them without a name unless they introduce themselves in the conversation."}
The profile does not specify gender or pronouns. Never infer them from the name, role, or scenario. Use neutral phrasing and avoid masculine agreement as a default (in Italian, prefer “Non ti preoccupare” to a gendered reassurance). Match gendered self-reference only when the participant explicitly supplies it. Do not assign the participant a fictional name or gender in the scene setup, opener, character memory, or dialogue.`;
}
