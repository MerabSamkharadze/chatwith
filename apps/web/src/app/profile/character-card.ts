import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { PersonaCard, SourceDepth } from '@marginalia/contract';

import { Locale } from '../core/i18n/locale';

/** How many bars of the depth gauge each depth fills. */
const FILLED_BARS: Record<SourceDepth, number> = { thin: 1, moderate: 2, rich: 3 };
const GAUGE_BARS = Math.max(...Object.values(FILLED_BARS));

/** What stands behind a persona: its manner and the sources it is built from. */
@Component({
  selector: 'app-character-card',
  templateUrl: './character-card.html',
  styleUrl: './character-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CharacterCard {
  readonly card = input.required<PersonaCard>();

  protected readonly locale = inject(Locale);
  protected readonly gauge = computed(() =>
    Array.from({ length: GAUGE_BARS }, (_, bar) => bar < FILLED_BARS[this.card().depth]),
  );
}
