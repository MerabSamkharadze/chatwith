import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';

import { Locale } from '../core/i18n/locale';
import { Icon } from '../shared/icon/icon';

/** The questions the latest reply suggests asking next; tapping one asks it. */
@Component({
  selector: 'app-follow-ups',
  imports: [Icon],
  template: `
    <ul class="list" role="list" [attr.aria-label]="text().followUps">
      @for (question of questions(); track $index) {
        <li class="list__place">
          <button type="button" class="suggestion" (click)="ask.emit(question)">
            <app-icon class="suggestion__mark" name="reply" />
            <span>{{ question }}</span>
          </button>
        </li>
      }
    </ul>
  `,
  styleUrl: './follow-ups.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FollowUps {
  readonly questions = input.required<string[]>();
  readonly ask = output<string>();

  protected readonly text = inject(Locale).text;
}
