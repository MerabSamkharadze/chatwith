import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import type { LocalizedText } from '@marginalia/contract';

import { Locale } from '../core/i18n/locale';

/** The questions a persona offers to open with, as a row of cards to swipe through. */
@Component({
  selector: 'app-starter-deck',
  templateUrl: './starter-deck.html',
  styleUrl: './starter-deck.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StarterDeck {
  readonly starters = input.required<LocalizedText[]>();
  readonly disabled = input(false);
  /** The question the person tapped, in the language it was shown in. */
  readonly ask = output<string>();

  protected readonly locale = inject(Locale);
}
