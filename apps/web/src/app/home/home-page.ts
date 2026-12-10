import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';

import { toLoadState } from '../core/api/load-state';
import { PersonasApi } from '../core/api/personas-api';
import { Locale } from '../core/i18n/locale';
import { PageTitle } from '../core/page-title';
import { LanguageSwitch } from '../shared/language-switch/language-switch';
import { TopBar } from '../shared/top-bar/top-bar';
import { PersonaTile } from './persona-tile';

/** The start: every persona, each leading to its chats. */
@Component({
  selector: 'app-home-page',
  imports: [LanguageSwitch, PersonaTile, TopBar],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  protected readonly text = inject(Locale).text;
  protected readonly personas = toSignal(inject(PersonasApi).list().pipe(toLoadState()), {
    requireSync: true,
  });

  constructor() {
    inject(PageTitle).show();
  }
}
