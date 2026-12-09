import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { Persona } from '@marginalia/contract';

import { Locale } from '../core/i18n/locale';
import { Medallion } from '../shared/medallion/medallion';

/** Top of a profile: the stamped medallion, the name, the years and places, the essence. */
@Component({
  selector: 'app-persona-head',
  imports: [Medallion],
  templateUrl: './persona-head.html',
  styleUrl: './persona-head.scss',
  host: { '[class.turned]': 'turned()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PersonaHead {
  readonly persona = input.required<Persona>();
  /** Turns the ring of the medallion, the way a dial marks a change of mode. */
  readonly turned = input(false);

  protected readonly locale = inject(Locale);
  protected readonly essence = computed(() => {
    const persona = this.persona();
    return persona.status === 'ready' ? this.locale.pick(persona.card.essence) : null;
  });
}
