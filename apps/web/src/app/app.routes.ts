import { Routes } from '@angular/router';

/** Paths of the screens; `links.ts` builds the links that lead to them. */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./voices/voices-page').then((module) => module.VoicesPage),
  },
  {
    path: 'voices/:personaId',
    loadComponent: () => import('./profile/profile-page').then((module) => module.ProfilePage),
  },
  {
    path: 'voices/:personaId/conversations/:conversationId',
    loadComponent: () =>
      import('./conversation/conversation-page').then((module) => module.ConversationPage),
  },
  { path: '**', redirectTo: '' },
];
