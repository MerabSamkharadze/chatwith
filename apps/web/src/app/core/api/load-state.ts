import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { type OperatorFunction, catchError, map, of, startWith } from 'rxjs';

/** Where a request for a value stands. `missing` is the API's 404. */
export type LoadState<T> =
  | { status: 'loading' }
  | { status: 'loaded'; value: T }
  | { status: 'missing' }
  | { status: 'failed' };

export const LOADING: LoadState<never> = { status: 'loading' };
export const MISSING: LoadState<never> = { status: 'missing' };
const FAILED: LoadState<never> = { status: 'failed' };

/** The state a request that ended in `error` leaves behind. */
export function loadFailure(error: unknown): LoadState<never> {
  const notFound = error instanceof HttpErrorResponse && error.status === HttpStatusCode.NotFound;
  return notFound ? MISSING : FAILED;
}

/** Follows a request from `loading` to its outcome instead of letting it error. */
export function toLoadState<T>(): OperatorFunction<T, LoadState<T>> {
  return (request) =>
    request.pipe(
      map((value): LoadState<T> => ({ status: 'loaded', value })),
      catchError((error: unknown) => of(loadFailure(error))),
      startWith(LOADING),
    );
}
