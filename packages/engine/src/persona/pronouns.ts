/**
 * How the instructions given to the model refer to a persona. Only `he` and
 * `she`: the instructions put a verb in the singular after these words, so a
 * plural pronoun would need sentences of its own.
 */
export const PRONOUNS = ['he', 'she'] as const;
export type Pronoun = (typeof PRONOUNS)[number];

/** The English words for a persona, each under the masculine word it stands for. */
export interface PronounForms {
  he: string;
  He: string;
  him: string;
  his: string;
  His: string;
  /** "His" standing on its own, as in "a work of his". */
  hisAlone: string;
  himself: string;
  man: string;
}

const FORMS: Readonly<Record<Pronoun, PronounForms>> = {
  he: {
    he: 'he',
    He: 'He',
    him: 'him',
    his: 'his',
    His: 'His',
    hisAlone: 'his',
    himself: 'himself',
    man: 'man',
  },
  she: {
    he: 'she',
    He: 'She',
    him: 'her',
    his: 'her',
    His: 'Her',
    hisAlone: 'hers',
    himself: 'herself',
    man: 'woman',
  },
};

export function pronounForms(pronoun: Pronoun): PronounForms {
  return FORMS[pronoun];
}
