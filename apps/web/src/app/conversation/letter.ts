import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * A reply of the persona, set as a letter. What is known about where the reply comes from is
 * projected under the signature.
 */
@Component({
  selector: 'app-letter',
  template: `
    <p class="body">{{ text() }}</p>
    @if (signature(); as signature) {
      <p class="signature">— {{ signature }}</p>
    }
    <ng-content />
  `,
  styleUrl: './letter.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Letter {
  readonly text = input.required<string>();
  /** The persona's sign-off, set after a dash; left out while the letter is still being written. */
  readonly signature = input<string | null>(null);
}
