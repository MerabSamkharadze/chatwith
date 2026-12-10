import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { InterfaceLanguage } from '../core/i18n/interface-language';
import { Locale } from '../core/i18n/locale';
import { PageTitle } from '../core/page-title';
import { personaLink } from '../links';
import { Avatar } from '../shared/avatar/avatar';
import { FollowEnd, KeepInView } from '../shared/follow-end';
import { TopBar } from '../shared/top-bar/top-bar';
import { Composer } from './composer';
import { ConversationStore } from './conversation-store';
import { FailureNotice } from './failure-notice';
import { FollowUps } from './follow-ups';
import { Message } from './message';
import { Source } from './source';
import { Typing } from './typing';

/**
 * A chat speaks the language it was opened in, whatever the interface language is now; until
 * the chat has loaded, the screen speaks the interface language.
 */
function conversationLocale(): Locale {
  const store = inject(ConversationStore);
  const interfaceLanguage = inject(InterfaceLanguage).language;
  return new Locale(
    computed(() => {
      const session = store.session();
      return session.status === 'loaded'
        ? session.value.conversation.language
        : interfaceLanguage();
    }),
  );
}

/**
 * A chat with a persona: its messages, the reply in flight and the field to write in. The bar
 * names the persona after the name of the app, as the way back to its chats.
 */
@Component({
  selector: 'app-conversation-page',
  imports: [
    Avatar,
    Composer,
    FailureNotice,
    FollowEnd,
    FollowUps,
    KeepInView,
    Message,
    RouterLink,
    Source,
    TopBar,
    Typing,
  ],
  templateUrl: './conversation-page.html',
  styleUrl: './conversation-page.scss',
  providers: [ConversationStore, { provide: Locale, useFactory: conversationLocale }],
  host: { '[attr.lang]': 'locale.language()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConversationPage {
  readonly personaId = input.required<string>();
  readonly conversationId = input.required<string>();

  protected readonly store = inject(ConversationStore);
  protected readonly locale = inject(Locale);
  protected readonly personaPage = computed(() => personaLink(this.personaId()));

  constructor() {
    effect(() => {
      const personaId = this.personaId();
      const conversationId = this.conversationId();
      untracked(() => this.store.open(personaId, conversationId));
    });

    const pageTitle = inject(PageTitle);
    effect(() => {
      const session = this.store.session();
      pageTitle.show(
        session.status === 'loaded' ? this.locale.pick(session.value.persona.name) : undefined,
      );
    });
  }
}
