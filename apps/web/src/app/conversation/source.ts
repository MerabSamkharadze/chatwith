import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import type { ReplySource } from '@marginalia/contract';

import { Locale } from '../core/i18n/locale';
import { Icon } from '../shared/icon/icon';

/** The work a reply rests on: its title under the reply, and on demand what kind of work it is. */
@Component({
  selector: 'app-source',
  imports: [Icon],
  templateUrl: './source.html',
  styleUrl: './source.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Source {
  readonly source = input.required<ReplySource>();

  protected readonly text = inject(Locale).text;
  protected readonly expanded = signal(false);

  protected toggle(): void {
    this.expanded.update((expanded) => !expanded);
  }
}
