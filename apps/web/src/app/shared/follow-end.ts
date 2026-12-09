import {
  DestroyRef,
  Directive,
  ElementRef,
  contentChild,
  effect,
  inject,
  input,
} from '@angular/core';

/** How far from its end, in pixels, the view still counts as resting at the end. */
const END_TOLERANCE = 2;

/** Marks the element a view that follows its end keeps in sight: the question being answered. */
@Directive({ selector: '[appKeepInView]' })
export class KeepInView {}

/**
 * Keeps a scrolling element at its end while its content grows or its own height changes, as
 * long as the person has not scrolled away from the end. The value is the element that holds
 * the growing content.
 *
 * An element inside marked `appKeepInView` takes precedence. When one appears, the view goes
 * back to the end, wherever the person had scrolled to. Following the end then never carries
 * that element out of view at the top: a long reply under it is read from its first line while
 * the rest of it is still being written.
 */
@Directive({
  selector: '[appFollowEnd]',
  host: { '(scroll)': 'noteWhereTheViewRests()' },
})
export class FollowEnd {
  readonly content = input.required<HTMLElement>({ alias: 'appFollowEnd' });

  private readonly scroller = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly kept = contentChild<KeepInView, ElementRef<HTMLElement>>(KeepInView, {
    read: ElementRef,
  });
  private following = true;
  /** The element kept in sight, until the view has stopped with it at the top. */
  private holding: HTMLElement | null = null;
  /**
   * Where this directive last put the view. The scroll event that follows reports that move,
   * often after the content has grown again; it is no sign that the person has scrolled.
   */
  private placed: number | null = null;

  constructor() {
    const resized = new ResizeObserver(() => this.keepUp());
    resized.observe(this.scroller);
    effect((onCleanup) => {
      const content = this.content();
      resized.observe(content);
      onCleanup(() => resized.unobserve(content));
    });
    effect(() => {
      this.holding = this.kept()?.nativeElement ?? null;
      if (this.holding !== null) {
        this.following = true;
        this.keepUp();
      }
    });
    inject(DestroyRef).onDestroy(() => resized.disconnect());
  }

  protected noteWhereTheViewRests(): void {
    const { scrollHeight, scrollTop, clientHeight } = this.scroller;
    if (scrollTop === this.placed) {
      return;
    }
    this.placed = null;
    this.following = scrollHeight - scrollTop - clientHeight <= END_TOLERANCE;
  }

  /** Moves the view to the end, or only as far as keeps the element held at the top in view. */
  private keepUp(): void {
    if (!this.following) {
      return;
    }
    const end = this.scroller.scrollHeight - this.scroller.clientHeight;
    if (this.holding !== null) {
      const held = this.topOf(this.holding);
      // The end has gone further than the held element allows: the view stops with it at the top.
      if (end - held > END_TOLERANCE) {
        this.place(held);
        this.holding = null;
        this.following = false;
        return;
      }
    }
    this.place(end);
  }

  private place(top: number): void {
    this.scroller.scrollTop = top;
    // Read back: the browser rounds the position and keeps it within the content.
    this.placed = this.scroller.scrollTop;
  }

  /** The scroll position that shows the element at the top, as far down as the content starts. */
  private topOf(element: HTMLElement): number {
    const inset = parseFloat(getComputedStyle(this.content()).paddingBlockStart);
    const below = element.getBoundingClientRect().top - this.scroller.getBoundingClientRect().top;
    return this.scroller.scrollTop + below - inset;
  }
}
