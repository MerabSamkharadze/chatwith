import { SOURCE_GENRES } from '@marginalia/contract';
import { z } from 'zod';
import { SLUG } from '../slug.js';

/** Whose words a document holds. Only `own` text may be quoted as the persona's. */
export const DOCUMENT_ORIGINS = [
  /** Written by the persona. */
  'own',
  /** Written about the persona by people who knew them. */
  'testimony',
  /** Later commentary: scholarship, reference articles, the user's notes. */
  'interpretation',
] as const;
export type DocumentOrigin = (typeof DOCUMENT_ORIGINS)[number];

/** A year, or a span of years joined by a dash or a hyphen. */
const PERIOD = /^\d{1,4}(?:[–-]\d{1,4})?$/;

/** Where a text was taken from, on what terms, and when. */
export const sourceSchema = z.object({
  name: z.string().min(1),
  url: z.url(),
  license: z.string().min(1),
  retrievedOn: z.iso.date(),
});

export const documentEntrySchema = z.object({
  /** Stable identifier: lowercase words joined by hyphens. */
  id: z.string().regex(SLUG),
  title: z.string().min(1),
  genre: z.enum(SOURCE_GENRES),
  origin: z.enum(DOCUMENT_ORIGINS),
  /** Author, when the document is not the persona's own. */
  author: z.string().min(1).optional(),
  /** Year the text belongs to, or the span of years it was written over. */
  period: z.string().regex(PERIOD, 'a year (1861) or a span of years (1859–1872)'),
  /** Path of the text file, relative to the corpus folder. */
  file: z.string().min(1),
  source: sourceSchema,
});
export type DocumentEntry = z.infer<typeof documentEntrySchema>;

export const corpusManifestSchema = z.object({
  personaId: z.string().min(1),
  documents: z.array(documentEntrySchema),
});
export type CorpusManifest = z.infer<typeof corpusManifestSchema>;

/** A document of the corpus together with its text. */
export interface CorpusDocument extends DocumentEntry {
  text: string;
}

/** The year a document belongs to; the first one when its period is a span. */
export function firstYear(document: DocumentEntry): number {
  return Number.parseInt(document.period, 10);
}
