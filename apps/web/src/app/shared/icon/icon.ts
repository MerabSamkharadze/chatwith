import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Outlines of the interface icons, drawn on a 24 by 24 grid. */
const ICON_PATHS = {
  'arrow-up': ['M12 19V5', 'M6 11l6-6 6 6'],
  book: [
    'M3 5.5c2.5-1 5.5-1 9 1 3.5-2 6.5-2 9-1V19c-2.5-1-5.5-1-9 1-3.5-2-6.5-2-9-1z',
    'M12 6.5V20',
  ],
  'chevron-down': ['M6 9l6 6 6-6'],
  plus: ['M12 5v14', 'M5 12h14'],
  trash: ['M4 7h16', 'M9 7V4.5h6V7', 'M6 7l1 13h10l1-13', 'M10 11v5.5', 'M14 11v5.5'],
} as const satisfies Record<string, readonly string[]>;

export type IconName = keyof typeof ICON_PATHS;

/**
 * A decorative line icon in the colour of the text around it. The place that uses it sets
 * `--icon-size` and, where the design asks for it, `--icon-stroke`.
 */
@Component({
  selector: 'app-icon',
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      @for (path of paths(); track path) {
        <path [attr.d]="path" />
      }
    </svg>
  `,
  styleUrl: './icon.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Icon {
  readonly name = input.required<IconName>();

  protected readonly paths = computed(() => ICON_PATHS[this.name()]);
}
