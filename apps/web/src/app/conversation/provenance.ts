import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import type { ReplySource } from '@marginalia/contract';

import { Locale } from '../core/i18n/locale';
import { Icon } from '../shared/icon/icon';

/**
 * Where a reply comes from: the work it rests on, to be looked into, or the plain statement
 * that it rests on tone alone.
 */
@Component({
  selector: 'app-provenance',
  imports: [Icon],
  templateUrl: './provenance.html',
  styleUrl: './provenance.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Provenance {
  readonly source = input.required<ReplySource | null>();

  protected readonly text = inject(Locale).text;
  protected readonly expanded = signal(false);

  protected toggle(): void {
    this.expanded.update((expanded) => !expanded);
  }
}
