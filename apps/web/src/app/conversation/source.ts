import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { isChapterSource, type ReplySource } from '@marginalia/contract';

import { Locale } from '../core/i18n/locale';
import { Icon } from '../shared/icon/icon';

/**
 * What a reply rests on, a writing of the person or a chapter of the book: its title under the
 * reply, and on demand the note on it, with what kind of work a writing is.
 */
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
  /** The writing the reply rests on; `null` for a chapter, which has no genre or period. */
  protected readonly writing = computed(() => {
    const source = this.source();
    return isChapterSource(source) ? null : source;
  });

  protected toggle(): void {
    this.expanded.update((expanded) => !expanded);
  }
}
