import type { LocalizedText, PersonaIdentity } from '@marginalia/contract';

/**
 * Where a persona comes from, as it is printed beside the name: the years a person from history
 * lived, "1837–1907", or the book of a character with its year, "A Study in Scarlet, 1887".
 */
export function originOf(persona: PersonaIdentity, pick: (value: LocalizedText) => string): string {
  if (persona.kind === 'historical') {
    return `${persona.born}–${persona.died}`;
  }
  return `${pick(persona.work.title)}, ${persona.work.year}`;
}
