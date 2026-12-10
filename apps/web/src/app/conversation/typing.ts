import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Shown while a reply is on its way: the persona's bubble with three dots in a wave. */
@Component({
  selector: 'app-typing',
  template: `
    <span class="dots" aria-hidden="true">
      <span class="dot"></span>
      <span class="dot"></span>
      <span class="dot"></span>
    </span>
    <span class="visually-hidden">{{ label() }}</span>
  `,
  styleUrl: './typing.scss',
  host: { class: 'bubble bubble--persona' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Typing {
  /** What a screen reader says in place of the dots. */
  readonly label = input.required<string>();
}
