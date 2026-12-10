import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The mark of Kvali, "trace": three dots rising from the past, faint and small, to the present,
 * bright and full. The favicon draws the same dots; the place that uses it sets `--mark-size`.
 */
@Component({
  selector: 'app-brand-mark',
  template: `
    <svg viewBox="0 0 24 24">
      <circle class="past" cx="4.9" cy="19.1" r="2" />
      <circle class="between" cx="10.65" cy="13.35" r="2.75" />
      <circle class="now" cx="17.4" cy="6.6" r="3.75" />
    </svg>
  `,
  styleUrl: './brand-mark.scss',
  host: { 'aria-hidden': 'true' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandMark {}
