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
 * The person's chats with a persona: each a way back into it, and a button that deletes it once
 * the person has confirmed.
 */
@Component({
  selector: 'app-chat-list',
  imports: [Icon, RouterLink],
  templateUrl: './chat-list.html',
  styleUrl: './chat-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatList {
  readonly conversations = input.required<ConversationSummary[]>();
  /** Whether a deletion is under way; until it is done, no other can be confirmed. */
  readonly deleting = input(false);
  /** A chat the person has confirmed they want deleted. */
  readonly delete = output<string>();

  protected readonly locale = inject(Locale);
  /** The chat whose deletion is being asked about. */
  protected readonly asking = signal<string | null>(null);

  protected readonly rows = computed(() =>
    this.conversations().map((conversation) => ({
      id: conversation.id,
      link: conversationLink(conversation.personaId, conversation.id),
      /** The person's first message is the line a chat is known by. */
      title: conversation.firstMessage,
      titleId: `chat-title-${conversation.id}`,
      /** The language the chat is held in, which its first message is written in. */
      language: conversation.language,
      lastMessageAt: conversation.lastMessageAt,
      when: this.locale.when(conversation.lastMessageAt),
    })),
  );

  /** Opens the question about deleting a chat, or closes it when it is open. */
  protected toggle(conversationId: string): void {
    this.asking.update((asked) => (asked === conversationId ? null : conversationId));
  }

  /** Closes the question without deleting, and gives the focus back to the button that opened it. */
  protected keep(trigger: HTMLButtonElement): void {
    this.asking.set(null);
    trigger.focus();
  }
}
