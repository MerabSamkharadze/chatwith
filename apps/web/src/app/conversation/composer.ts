import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { MAX_USER_MESSAGE_LENGTH } from '@marginalia/contract';

import { Locale } from '../core/i18n/locale';
import { Icon } from '../shared/icon/icon';

const SEND_KEY = 'Enter';

/**
 * Where the person writes: Enter sends, Shift+Enter starts a new line. Under the field stands the
 * one line that says who writes the replies.
 */
@Component({
  selector: 'app-composer',
  imports: [Icon],
  templateUrl: './composer.html',
  styleUrl: './composer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Composer {
  /** True while a reply is being written: the next message can be drafted but not sent yet. */
  readonly replying = input(false);
  /** The message to send, trimmed and never empty. */
  readonly send = output<string>();

  protected readonly text = inject(Locale).text;
  protected readonly maxLength = MAX_USER_MESSAGE_LENGTH;
  protected readonly draft = signal('');
  protected readonly atLimit = computed(() => this.draft().length >= this.maxLength);
  protected readonly sendable = computed(() => !this.replying() && this.draft().trim() !== '');

  protected sendOnEnter(event: KeyboardEvent): void {
    if (event.key === SEND_KEY && !event.shiftKey && !event.isComposing) {
      this.submit(event);
    }
  }

  protected submit(event: Event): void {
    event.preventDefault();
    if (this.sendable()) {
      this.send.emit(this.draft().trim());
      this.draft.set('');
    }
  }
}
