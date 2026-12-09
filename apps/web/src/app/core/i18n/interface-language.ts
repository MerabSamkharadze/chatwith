import { DOCUMENT, Injectable, effect, inject, signal } from '@angular/core';
import { LANGUAGES, type Language } from '@marginalia/contract';

const STORAGE_KEY = 'marginalia.language';
const DEFAULT_LANGUAGE: Language = 'ka';

/** The interface language the person chose, kept between visits. */
@Injectable({ providedIn: 'root' })
export class InterfaceLanguage {
  private readonly document = inject(DOCUMENT);
  private readonly chosen = signal(this.remembered() ?? DEFAULT_LANGUAGE);

  readonly language = this.chosen.asReadonly();

  constructor() {
    effect(() => {
      this.document.documentElement.lang = this.chosen();
    });
  }

  choose(language: Language): void {
    this.chosen.set(language);
    try {
      this.document.defaultView?.localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Storage can be switched off; the choice then lasts for this visit only.
    }
  }

  private remembered(): Language | null {
    try {
      const stored = this.document.defaultView?.localStorage.getItem(STORAGE_KEY);
      return LANGUAGES.find((language) => language === stored) ?? null;
    } catch {
      return null;
    }
  }
}
