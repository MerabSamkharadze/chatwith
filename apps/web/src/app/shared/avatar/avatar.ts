import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * A persona's monogram in a ring of light. The place that uses it sets `--avatar-size` and, for
 * a large one, `--avatar-ring`.
 */
@Component({
  selector: 'app-avatar',
  template: '{{ monogram() }}',
  styleUrl: './avatar.scss',
  host: { 'aria-hidden': 'true' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Avatar {
  readonly monogram = input.required<string>();
}
