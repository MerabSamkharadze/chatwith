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

  /**
   * When something happened, given as an ISO timestamp, the way a list of chats shows it: the
   * time if it was today, otherwise the day, with the year when it is not this one.
   */
  when(timestamp: string): string {
    const moment = new Date(timestamp);
    const now = new Date();
    if (moment.toDateString() === now.toDateString()) {
      return this.text().time(moment);
    }
    return this.text().date(moment, moment.getFullYear() !== now.getFullYear());
  }
}

export function provideInterfaceLocale(): Provider {
  return { provide: Locale, useFactory: () => new Locale(inject(InterfaceLanguage).language) };
}
