import { computed, inject, type Provider, type Signal } from '@angular/core';
import type { Language, LocalizedText } from '@marginalia/contract';

import { InterfaceLanguage } from './interface-language';
import { UI_TEXT } from './ui-text';

/**
 * The language a screen speaks: its interface text and the matching form of localised values.
 * Screens speak the interface language; a screen bound to another language provides its own.
 */
export class Locale {
  readonly text = computed(() => UI_TEXT[this.language()]);

  constructor(readonly language: Signal<Language>) {}

  /** The form of a localised value in this language. */
  pick(value: LocalizedText): string {
    return value[this.language()];
  }

  /** A moment, given as an ISO timestamp, in local time; the year is named when it is not this one. */
  dateTime(timestamp: string): string {
    const moment = new Date(timestamp);
    return this.text().dateTime(moment, moment.getFullYear() !== new Date().getFullYear());
  }
}

export function provideInterfaceLocale(): Provider {
  return { provide: Locale, useFactory: () => new Locale(inject(InterfaceLanguage).language) };
}
