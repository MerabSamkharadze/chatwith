import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import type { ChatFailureReason } from '@marginalia/contract';

import { Locale } from '../core/i18n/locale';

/** Says why a reply did not come and offers to send the question again. */
@Component({
  selector: 'app-failure-notice',
  template: `
    <p class="reason">{{ text().failures[reason()] }}</p>
    <button type="button" class="again" (click)="resend.emit()">{{ text().resend }}</button>
  `,
  styleUrl: './failure-notice.scss',
  host: { role: 'alert' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FailureNotice {
  readonly reason = input.required<ChatFailureReason>();
  readonly resend = output<void>();

  protected readonly text = inject(Locale).text;
}
