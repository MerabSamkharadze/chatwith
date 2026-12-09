import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { Locale } from '../core/i18n/locale';
import { Icon } from '../shared/icon/icon';

/** The standing notice that the replies are an AI simulation, with its longer form on demand. */
@Component({
  selector: 'app-disclaimer',
  imports: [Icon],
  templateUrl: './disclaimer.html',
  styleUrl: './disclaimer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Disclaimer {
  protected readonly text = inject(Locale).text;
  protected readonly expanded = signal(false);

  protected toggle(): void {
    this.expanded.update((expanded) => !expanded);
  }
}
