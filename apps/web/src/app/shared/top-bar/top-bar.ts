import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { APP_NAME } from '../../core/i18n/ui-text';
import { HOME_LINK } from '../../links';
import { BrandMark } from '../brand/brand-mark';

/**
 * Bar at the top of every screen. The name of the app, which leads home, opens it; what a screen
 * adds after the name follows it, and an element marked `bar-end` stands at the far end.
 */
@Component({
  selector: 'app-top-bar',
  imports: [BrandMark, RouterLink],
  template: `
    <header class="bar">
      <div class="lead">
        <a class="brand" [routerLink]="homeLink">
          <app-brand-mark class="brand__mark" />
          <span>{{ appName }}</span>
        </a>
        <ng-content />
      </div>
      <ng-content select="[bar-end]" />
    </header>
  `,
  styleUrl: './top-bar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TopBar {
  protected readonly appName = APP_NAME;
  protected readonly homeLink = HOME_LINK;
}
