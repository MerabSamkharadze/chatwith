import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ConversationSummary } from '@marginalia/contract';

import { Locale } from '../core/i18n/locale';
import { conversationLink } from '../links';
import { Icon } from '../shared/icon/icon';

/**
 * The person's earlier conversations with a persona: each a way back into it, and a button that
 * deletes it once the person has confirmed.
 */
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
  /** Whether a deletion is under way; until it is done, no other can be confirmed. */
  readonly deleting = input(false);
  /** A conversation the person has confirmed they want deleted. */
  readonly delete = output<string>();

  protected readonly locale = inject(Locale);
  /** The conversation whose deletion is being asked about. */
  protected readonly asking = signal<string | null>(null);

  protected readonly rows = computed(() => {
    const text = this.locale.text();
    return this.conversations().map((conversation) => ({
      id: conversation.id,
      link: conversationLink(conversation.personaId, conversation.id),
      opening: conversation.firstMessage,
      openingId: `conversation-opening-${conversation.id}`,
      /** The language the conversation is held in, which its opening line is written in. */
      language: conversation.language,
      /** When, in which mode and how long: each kept whole when the line wraps. */
      facts: [
        this.locale.dateTime(conversation.lastMessageAt),
        text.modes[conversation.mode].status(this.lifespan()),
        text.messageCount(conversation.messageCount),
      ],
    }));
  });

  /** Opens the question about deleting a conversation, or closes it when it is open. */
  protected toggle(conversationId: string): void {
    this.asking.update((asked) => (asked === conversationId ? null : conversationId));
  }

  /** Closes the question without deleting, and gives the focus back to the button that opened it. */
  protected keep(trigger: HTMLButtonElement): void {
    this.asking.set(null);
    trigger.focus();
  }
}
