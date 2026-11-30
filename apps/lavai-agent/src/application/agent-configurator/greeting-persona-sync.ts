export type GreetingPersonaPatch = {
  personaName?: string;
  welcomeMessage?: string;
};

/** Nome com que o assistente se apresenta no texto da saudação (ex.: Qualito). */
export function extractAssistantNameFromGreeting(greetingText: string): string | null {
  const text = greetingText.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
  if (text === '') return null;

  const patterns = [
    /\b(?:sou|sou\s+o|sou\s+a|me\s+chamo)\s+([A-Za-zÀ-ÿ][\wÀ-ÿ-]{1,28})\b/i,
    /\bassistente\s+(?:virtual\s+)?([A-Za-zÀ-ÿ][\wÀ-ÿ-]{1,28})\b/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    const raw = match?.[1]?.trim();
    if (!raw) continue;
    if (/^(seu|sua|virtual|atendente|assistente)$/i.test(raw)) continue;
    const name = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
    return name;
  }
  return null;
}

export function greetingPersonaPatch(greetingText: string): GreetingPersonaPatch | null {
  const welcomeMessage = greetingText.trim();
  if (welcomeMessage === '') return null;
  const personaName = extractAssistantNameFromGreeting(welcomeMessage);
  if (!personaName && welcomeMessage.length < 12) return null;
  return {
    ...(personaName ? { personaName } : {}),
    welcomeMessage,
  };
}