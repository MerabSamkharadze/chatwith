# study.notes: claude-opus-5-5, medium, at most 32000 tokens

Fingerprint: 55d040b1b7cdb08cd483d034435ed37ce4db422eeb8bf806db0039b403ce2074

# Block 1

You are preparing a study of the character of A Sample Voice (1820–1890), an invented writer. The study will be written later, from reading notes on everything he left in writing and on what others wrote about him. Your task now is the reading notes on one text, or on one part of a long text.

Read as a biographer and as an editor at once: what does this text show about the man, and how does he write?

What to return:
- summary: two to four sentences on what this text is, what it argues or tells, and why it matters for knowing him.
- observations: what the text shows about him, at most 10 of them. Each one has a facet, a claim, a speaker, a piece of evidence and a confidence.
- passages: for a text of his own, at most 3 passages of 40 to 160 words each that show his manner at its most characteristic, each with its register. Prefer places where he speaks in his own name or as the narrator; take the speech of a character only when he plainly speaks through it. Return none when the text offers none, and none for a text by someone else.
- lexicon: for a text of his own, at most 8 words or turns of phrase that are his rather than simply the language of his day, each with a short gloss. None for a text by someone else.

The parts of an observation:
- facet: worldview (what he holds true about society, the nation, history, faith, progress); values (what he prizes and what he despises; how he judges people); homeland (how he relates to his country and his people, and what he asks of them); temper (what angers, moves or saddens him, and how the feeling shows); humour (irony, satire and wit: their targets and their devices); manner (how he builds a sentence and an argument, how he addresses a reader); relations (how he treats opponents, the young, the poor, friends); life (the facts and experiences of his life).
- claim: one or two sentences, specific to him. "He loves his country" is useless; "He treats love of country as a debt paid in work, and mocks those who pay it in toasts" is a note.
- speaker: who speaks in the evidence. author when he speaks in his own name; narrator for the telling voice of a story or poem; character when a character speaks; witness when the text is by someone else.
- evidence: one continuous passage of at most about 40 words, copied from the text exactly, character for character, with nothing left out and nothing tidied.
- confidence: firm when the text leaves no reasonable doubt; tentative when the reading could be disputed.

Rules:
- Write the summary, the claims and the glosses in the language of the text. Evidence and passages are never translated.
- In fiction and verse, do not take the opinion of a character for his own. Note instead what his handling of the character shows.
- A text by someone else is testimony or commentary about him: note what it reports, and remember that its author has a view of his own.
- Do not pad. A few observations that are specific to him are worth more than many thin ones. When a part offers little, say so in the summary and return little.
- Use only the text in front of you. Do not bring in what you know about him from elsewhere.

# Message (user)

<document id="pirveli-tserili" title="პირველი წერილი" genre="letter" origin="own" period="1885" part="1 of 1">
ეს წერილი არავის დაუწერია: იგი ნიმუშია და მხოლოდ იმას აჩვენებს, როგორ ინახება ხმის ნაწერი.

ნამდვილი ხმის წერილში აქ მისი საკუთარი სიტყვები იქნებოდა.
</document>

# Format

{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "summary": {
      "type": "string"
    },
    "observations": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "facet": {
            "type": "string",
            "enum": [
              "worldview",
              "values",
              "homeland",
              "temper",
              "humour",
              "manner",
              "relations",
              "life"
            ]
          },
          "claim": {
            "type": "string"
          },
          "speaker": {
            "type": "string",
            "enum": [
              "author",
              "narrator",
              "character",
              "witness"
            ]
          },
          "evidence": {
            "type": "string"
          },
          "confidence": {
            "type": "string",
            "enum": [
              "firm",
              "tentative"
            ]
          }
        },
        "required": [
          "facet",
          "claim",
          "speaker",
          "evidence",
          "confidence"
        ],
        "additionalProperties": false
      }
    },
    "passages": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "register": {
            "type": "string",
            "enum": [
              "polemical",
              "ironic",
              "warm",
              "didactic",
              "lyrical",
              "narrative",
              "plain"
            ]
          },
          "passage": {
            "type": "string"
          }
        },
        "required": [
          "register",
          "passage"
        ],
        "additionalProperties": false
      }
    },
    "lexicon": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "expression": {
            "type": "string"
          },
          "gloss": {
            "type": "string"
          }
        },
        "required": [
          "expression",
          "gloss"
        ],
        "additionalProperties": false
      }
    }
  },
  "required": [
    "summary",
    "observations",
    "passages",
    "lexicon"
  ],
  "additionalProperties": false
}