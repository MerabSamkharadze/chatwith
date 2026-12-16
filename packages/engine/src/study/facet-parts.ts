/**
 * About how much of the notes on one facet a single report is written from,
 * in characters. A facet with more is reported on in several parts, so that no
 * request grows with the material.
 */
export const FACET_PART_CHARACTERS = 240_000;

/** A part of the notes on one facet: what one report is written from. */
export interface FacetTask<F extends string = string> {
  facet: F;
  /** Position of the part among those of its facet, counted from 1. */
  part: number;
  parts: number;
  /** The observations of the part, text by text in the order the material is read in. */
  observations: string;
}

/** A report on one facet of the persona, or on a part of it. */
export interface FacetReport<F extends string = string> {
  facet: F;
  part: number;
  parts: number;
  text: string;
}

/**
 * Cuts what the notes hold on one facet, text by text in their order, into the
 * parts its reports are written from: as many as their size asks for, and none
 * when the notes hold nothing on it.
 */
export function facetParts<F extends string>(facet: F, digests: readonly string[]): FacetTask<F>[] {
  const runs = cutEvenly(digests, FACET_PART_CHARACTERS);
  return runs.map((texts, index) => ({
    facet,
    part: index + 1,
    parts: runs.length,
    observations: texts.join('\n'),
  }));
}

/**
 * Cuts a list of texts into consecutive runs of about equal size: as few runs
 * as keep each at about `runCharacters` or under.
 */
function cutEvenly(texts: readonly string[], runCharacters: number): string[][] {
  const total = texts.reduce((sum, text) => sum + text.length, 0);
  const count = Math.ceil(total / runCharacters);
  let before = 0;
  const runOf = texts.map((text) => {
    // A text goes to the run that its middle falls into.
    const middle = before + text.length / 2;
    before += text.length;
    return Math.floor((middle / total) * count);
  });
  return [...Map.groupBy(texts, (_, index) => runOf[index]).values()];
}
