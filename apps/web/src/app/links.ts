/** Router links to the screens; `app.routes.ts` declares the matching paths. */

export const ARCHIVE_LINK = '/';

export function profileLink(personaId: string): string[] {
  return ['/voices', personaId];
}

export function conversationLink(personaId: string, conversationId: string): string[] {
  return [...profileLink(personaId), 'conversations', conversationId];
}
