import { ChangeDetectionStrategy, Component, inject, input, model } from '@angular/core';
import { CONVERSATION_MODES, type ConversationMode } from '@marginalia/contract';

import { Locale } from '../core/i18n/locale';

/** The choice between the two modes of a conversation, the main one first. */
@Component({
  selector: 'app-mode-toggle',
  templateUrl: './mode-toggle.html',
  styleUrl: './mode-toggle.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModeToggle {
  readonly selected = model.required<ConversationMode>();
  /** The persona's years, named in the hint of the mode that speaks from them. */
  readonly lifespan = input.required<string>();

  protected readonly text = inject(Locale).text;
  protected readonly modes = CONVERSATION_MODES;
}
