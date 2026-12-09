export const LANGUAGES = ['ka', 'en'] as const;

/** Languages a conversation and the interface can be held in. */
export type Language = (typeof LANGUAGES)[number];

/** A piece of interface text in every supported language. */
export type LocalizedText = Record<Language, string>;
