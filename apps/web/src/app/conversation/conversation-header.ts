import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ConversationMode, ReadyPersona } from '@marginalia/contract';

import { Locale } from '../core/i18n/locale';
import { LANGUAGE_NAMES } from '../core/i18n/ui-text';
import { lifespanOf } from '../core/lifespan';
import { profileLink } from '../links';
import { Icon } from '../shared/icon/icon';
import { Medallion } from '../shared/medallion/medallion';

/** Bar above a conversation: the way back, who is speaking and in which mode and language. */
@Component({
  selector: 'app-conversation-header',
  imports: [Icon, Medallion, RouterLink],
  templateUrl: './conversation-header.html',
  styleUrl: './conversation-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConversationHeader {
  readonly persona = input.required<ReadyPersona>();
  readonly mode = input.required<ConversationMode>();
  /** True while a reply is being written. */
  readonly writing = input(false);
  /** How many messages the conversation holds; the ring of the medallion turns with each. */
  readonly messageCount = input(0);

  protected readonly locale = inject(Locale);
  protected readonly profileLink = computed(() => profileLink(this.persona().id));
  protected readonly languageName = computed(() => LANGUAGE_NAMES[this.locale.language()]);
  protected readonly status = computed(() => {
    const text = this.locale.text();
    return this.writing()
      ? text.writing
      : text.modes[this.mode()].status(lifespanOf(this.persona()));
  });
}
