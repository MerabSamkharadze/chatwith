/** The end of an ISO time: the fraction of the second and the zone. */
const FRACTION_AND_ZONE = /\.\d+Z$/;

/** A moment as an identifier that can be a file name and sorts by time, like 2026-12-09T11-50-56. */
export function timestampId(moment: Date): string {
  return moment.toISOString().replace(FRACTION_AND_ZONE, '').replaceAll(':', '-');
}
