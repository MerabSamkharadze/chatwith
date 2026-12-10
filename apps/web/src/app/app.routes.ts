import { Routes } from '@angular/router';

/** Paths of the screens; `links.ts` builds the links that lead to them. */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./home/home-page').then((module) => module.HomePage),
  },
  {
    path: 'chat/:personaId',
    loadComponent: () => import('./persona/persona-page').then((module) => module.PersonaPage),
  },
  {
    path: 'chat/:personaId/:conversationId',
    loadComponent: () =>
      import('./conversation/conversation-page').then((module) => module.ConversationPage),
  },
  { path: '**', redirectTo: '' },
];
