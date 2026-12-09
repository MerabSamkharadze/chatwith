import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';

import { toLoadState } from '../core/api/load-state';
import { PersonasApi } from '../core/api/personas-api';
import { Locale } from '../core/i18n/locale';
import { APP_NAME } from '../core/i18n/ui-text';
import { PageTitle } from '../core/page-title';
import { LanguageSwitch } from '../shared/language-switch/language-switch';
import { VoiceCard } from './voice-card';

/** The archive: every persona, each leading to its profile. */
@Component({
  selector: 'app-voices-page',
  imports: [LanguageSwitch, VoiceCard],
  templateUrl: './voices-page.html',
  styleUrl: './voices-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VoicesPage {
  protected readonly text = inject(Locale).text;
  protected readonly appName = APP_NAME;
  protected readonly personas = toSignal(inject(PersonasApi).list().pipe(toLoadState()), {
    requireSync: true,
  });

  constructor() {
    inject(PageTitle).show();
  }
}
