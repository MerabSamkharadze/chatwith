import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LANGUAGES } from '@marginalia/contract';

import { InterfaceLanguage } from '../../core/i18n/interface-language';
import { Locale } from '../../core/i18n/locale';
import { LANGUAGE_NAMES } from '../../core/i18n/ui-text';

/** Switches the interface language. */
@Component({
  selector: 'app-language-switch',
  templateUrl: './language-switch.html',
  styleUrl: './language-switch.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LanguageSwitch {
  protected readonly interfaceLanguage = inject(InterfaceLanguage);
  protected readonly text = inject(Locale).text;
  protected readonly languages = LANGUAGES;
  protected readonly names = LANGUAGE_NAMES;
}
