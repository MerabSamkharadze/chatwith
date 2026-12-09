import { DestroyRef, Directive, ElementRef, effect, inject, input } from '@angular/core';

/** How far from its end, in pixels, the view still counts as resting at the end. */
const END_TOLERANCE = 2;

/**
 * Keeps a scrolling element at its end while its content grows or its own height changes, as
 * long as the person has not scrolled away from the end. The value is the element that holds
 * the growing content.
 */
@Directive({
  selector: '[appFollowEnd]',
  host: { '(scroll)': 'noteWhereTheViewRests()' },
})
export class FollowEnd {
  readonly content = input.required<HTMLElement>({ alias: 'appFollowEnd' });

  private readonly scroller = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private following = true;

  constructor() {
    const resized = new ResizeObserver(() => {
      if (this.following) {
        this.scroller.scrollTop = this.scroller.scrollHeight;
      }
    });
    resized.observe(this.scroller);
    effect((onCleanup) => {
      const content = this.content();
      resized.observe(content);
      onCleanup(() => resized.unobserve(content));
    });
    inject(DestroyRef).onDestroy(() => resized.disconnect());
  }

  protected noteWhereTheViewRests(): void {
    const { scrollHeight, scrollTop, clientHeight } = this.scroller;
    this.following = scrollHeight - scrollTop - clientHeight <= END_TOLERANCE;
  }
}
