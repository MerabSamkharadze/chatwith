import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';

import { InterfaceLanguage } from '../core/i18n/interface-language';
import { Locale } from '../core/i18n/locale';
import { PageTitle } from '../core/page-title';
import { ArchiveLink } from '../shared/archive-link/archive-link';
import { FollowEnd, KeepInView } from '../shared/follow-end';
import { Composer } from './composer';
import { ConversationHeader } from './conversation-header';
import { ConversationStore } from './conversation-store';
import { Disclaimer } from './disclaimer';
import { FailureNotice } from './failure-notice';
import { FirstMessageHandoff } from './first-message-handoff';
import { FollowUps } from './follow-ups';
import { Letter } from './letter';
import { Provenance } from './provenance';
import { WaitingLine } from './waiting-line';

/**
 * A conversation speaks the language it was opened in, whatever the interface language is now;
 * until the conversation has loaded, the screen speaks the interface language.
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

/** A conversation with a persona: its letters, the reply in flight and the composer. */
@Component({
  selector: 'app-conversation-page',
  imports: [
    ArchiveLink,
    Composer,
    ConversationHeader,
    Disclaimer,
    FailureNotice,
    FollowEnd,
    FollowUps,
    KeepInView,
    Letter,
    Provenance,
    WaitingLine,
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

  constructor() {
    const handoff = inject(FirstMessageHandoff);
    effect(() => {
      const personaId = this.personaId();
      const conversationId = this.conversationId();
      untracked(() => this.store.open(personaId, conversationId, handoff.take(conversationId)));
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
