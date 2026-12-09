import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Persona } from '@marginalia/contract';

import { Locale } from '../core/i18n/locale';
import { lifespanOf } from '../core/lifespan';
import { profileLink } from '../links';
import { Icon } from '../shared/icon/icon';
import { Medallion } from '../shared/medallion/medallion';

/** A persona in the archive: a card when it can be talked to, a quiet row while it is prepared. */
@Component({
  selector: 'app-voice-card',
  imports: [Icon, Medallion, RouterLink],
  templateUrl: './voice-card.html',
  styleUrl: './voice-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VoiceCard {
  readonly persona = input.required<Persona>();

  protected readonly locale = inject(Locale);
  protected readonly link = computed(() => profileLink(this.persona().id));
  protected readonly lifespan = computed(() => lifespanOf(this.persona()));
}
