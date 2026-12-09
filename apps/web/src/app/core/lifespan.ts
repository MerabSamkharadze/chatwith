import type { PersonaIdentity } from '@marginalia/contract';

/** The years a person lived, as they are printed: "1837–1907". */
export function lifespanOf(persona: PersonaIdentity): string {
  return `${persona.born}–${persona.died}`;
}
