/** Router links to the screens; `app.routes.ts` declares the matching paths. */

export const HOME_LINK = '/';

export function personaLink(personaId: string): string[] {
  return ['/chat', personaId];
}

export function conversationLink(personaId: string, conversationId: string): string[] {
  return [...personaLink(personaId), conversationId];
}
