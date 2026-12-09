import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ConversationSummary } from '@marginalia/contract';

import { Locale } from '../core/i18n/locale';
import { conversationLink } from '../links';
import { Icon } from '../shared/icon/icon';

/** The person's earlier conversations with a persona, each a way back into it. */
@Component({
  selector: 'app-conversation-list',
  imports: [Icon, RouterLink],
  templateUrl: './conversation-list.html',
  styleUrl: './conversation-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConversationList {
  readonly conversations = input.required<ConversationSummary[]>();
  /** The persona's years, which name the era of a conversation held in its own time. */
  readonly lifespan = input.required<string>();

  protected readonly locale = inject(Locale);

  protected readonly rows = computed(() => {
    const text = this.locale.text();
    return this.conversations().map((conversation) => ({
      id: conversation.id,
      link: conversationLink(conversation.personaId, conversation.id),
      opening: conversation.firstMessage,
      facts: [
        this.locale.dateTime(conversation.lastMessageAt),
        text.modes[conversation.mode].status(this.lifespan()),
        text.messageCount(conversation.messageCount),
      ].join(' · '),
    }));
  });
}
