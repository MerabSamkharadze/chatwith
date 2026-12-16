import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Persona } from '@marginalia/contract';

import { Locale } from '../core/i18n/locale';
import { originOf } from '../core/origin';
import { personaLink } from '../links';
import { Avatar } from '../shared/avatar/avatar';

/**
 * A persona on the start screen. One that can be talked to leads to its chats; one still in
 * preparation is shown dimmed, marked as coming, and leads nowhere.
 */
@Component({
  selector: 'app-persona-tile',
  imports: [Avatar, RouterLink],
  templateUrl: './persona-tile.html',
  styleUrl: './persona-tile.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PersonaTile {
  readonly persona = input.required<Persona>();

  protected readonly locale = inject(Locale);
  protected readonly ready = computed(() => this.persona().status === 'ready');
  /** No link while the persona is prepared: the tile is then no link at all. */
  protected readonly link = computed(() => (this.ready() ? personaLink(this.persona().id) : null));
  protected readonly origin = computed(() =>
    originOf(this.persona(), (value) => this.locale.pick(value)),
  );
}
