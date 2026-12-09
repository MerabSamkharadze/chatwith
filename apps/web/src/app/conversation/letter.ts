import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** A blank line, however it is spaced, ends a paragraph. */
const PARAGRAPH_BREAK = /\n\s*\n/;

/** The paragraphs of a text as blank lines set them apart; a single line break stays inside one. */
export function paragraphsOf(text: string): string[] {
  return text
    .split(PARAGRAPH_BREAK)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== '');
}

/**
 * A reply of the persona, set as a letter. What is known about where the reply comes from is
 * projected under the signature.
 */
@Component({
  selector: 'app-letter',
  template: `
    <div class="body">
      @for (paragraph of paragraphs(); track $index) {
        <p class="paragraph">{{ paragraph }}</p>
      }
    </div>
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

  protected readonly paragraphs = computed(() => paragraphsOf(this.text()));
}
