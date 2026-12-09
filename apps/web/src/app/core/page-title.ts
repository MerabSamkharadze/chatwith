import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';

import { APP_NAME } from './i18n/ui-text';

/** The title of the browser tab: what the screen is about, then the name of the product. */
@Injectable({ providedIn: 'root' })
export class PageTitle {
  private readonly title = inject(Title);

  /** Names the screen; without a name, the tab carries the product's name alone. */
  show(screen?: string): void {
    this.title.setTitle(screen === undefined ? APP_NAME : `${screen} · ${APP_NAME}`);
  }
}
