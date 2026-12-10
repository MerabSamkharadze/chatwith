import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ChatMessage } from '@marginalia/contract';

/** A blank line, however it is spaced, ends a paragraph. */
const PARAGRAPH_BREAK = /\n\s*\n/;

/** The paragraphs of a text as blank lines set them apart; a single line break stays inside one. */
export function paragraphsOf(text: string): string[] {
  return text
    .split(PARAGRAPH_BREAK)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== '');
}

/** One message of a chat, as a bubble on the side of the one who wrote it. */
@Component({
  selector: 'app-message',
  template: `
    @for (paragraph of paragraphs(); track $index) {
      <p class="paragraph">{{ paragraph }}</p>
    }
  `,
  styleUrl: './message.scss',
  host: {
    class: 'bubble',
    '[class.bubble--persona]': "from() === 'persona'",
    '[class.bubble--user]': "from() === 'user'",
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Message {
  readonly text = input.required<string>();
  /** Who wrote it: the persona, or the person who chats with it. */
  readonly from = input.required<ChatMessage['role']>();

  protected readonly paragraphs = computed(() => paragraphsOf(this.text()));
}
