import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import type { LocalizedText } from '@marginalia/contract';

import { Locale } from '../core/i18n/locale';

/** How long one line stays before the next takes its place, in milliseconds. */
const LINE_TURN = 2600;

/** Shown while a reply is on its way: a pen stroke and the persona's waiting lines in turn. */
@Component({
  selector: 'app-waiting-line',
  template: `
    <svg class="stroke" viewBox="0 0 64 20" aria-hidden="true">
      <path d="M2 14C8 4 12 18 18 10S28 3 32 11S42 17 46 9S56 4 62 8" />
    </svg>
    <span class="line">{{ line() }}</span>
  `,
  styleUrl: './waiting-line.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WaitingLine {
  readonly lines = input.required<LocalizedText[]>();
  /** The line to open with, so that one wait does not begin like the one before it. */
  readonly startAt = input(0);

  private readonly locale = inject(Locale);
  private readonly turns = signal(0);
  protected readonly line = computed(() => {
    const lines = this.lines();
    const current = lines.at((this.startAt() + this.turns()) % lines.length);
    return current === undefined ? '' : this.locale.pick(current);
  });

  constructor() {
    const timer = setInterval(() => this.turns.update((turns) => turns + 1), LINE_TURN);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
}
