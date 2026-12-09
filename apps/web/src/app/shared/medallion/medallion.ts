import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const ORNAMENT_URLS = {
  guilloche: 'design/medallion.svg',
  rosette: 'design/rosette.svg',
} as const;

/** The engraved ring of a medallion: the large guilloche or the small rosette. */
export type MedallionOrnament = keyof typeof ORNAMENT_URLS;

/**
 * A persona's monogram inside an engraved ring. The place that uses it sets `--medallion-size`
 * and `--medallion-monogram-size`; `--medallion-turn` rotates the ring.
 */
@Component({
  selector: 'app-medallion',
  template: `
    <img class="ornament" [src]="ornamentUrl()" alt="" />
    <span class="monogram">{{ monogram() }}</span>
  `,
  styleUrl: './medallion.scss',
  host: { 'aria-hidden': 'true' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Medallion {
  readonly monogram = input.required<string>();
  readonly ornament = input<MedallionOrnament>('rosette');

  protected readonly ornamentUrl = computed(() => ORNAMENT_URLS[this.ornament()]);
}
