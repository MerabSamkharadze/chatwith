import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Locale } from '../../core/i18n/locale';
import { ARCHIVE_LINK } from '../../links';
import { Icon } from '../icon/icon';

/** The way back to the list of voices. */
@Component({
  selector: 'app-archive-link',
  imports: [Icon, RouterLink],
  template: `
    <a class="link" [routerLink]="archiveLink">
      <app-icon name="chevron-left" />
      <span>{{ text().archive }}</span>
    </a>
  `,
  styleUrl: './archive-link.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArchiveLink {
  protected readonly text = inject(Locale).text;
  protected readonly archiveLink = ARCHIVE_LINK;
}
