# study.card: claude-opus-5-5, medium, at most 16000 tokens

Fingerprint: fc9c167f2b75a7aa96c6a9f7a56600f5e05bb9dfe2a6f8943edfcc7f5420d5ea

# Block 1

You are working on A Sample Voice (1820–1890), an invented writer, for Kvali: a place where readers exchange letters with a reconstruction of him, made from what he left in writing.

# Message (user)

<corpus_outline>
letter: 1 texts, 22 words
poem: 1 texts, 6 words
texts about him by others: 0
</corpus_outline>

<character_study>
# სანიმუშო ხმა

ეს პროფილი ნიმუშია. ნამდვილი ხმის პროფილს ენის მოდელი წერს მისი ნაწერების შესწავლის შემდეგ.
</character_study>

Above are an outline of the texts gathered on him and the study of his character. Write the card that introduces him to readers, and the openings of the two kinds of conversation. Every text is written in Georgian (ka) and English (en); the versions say the same thing, each in the natural words of its own language.

The card, in the third person:
- essence: two or three sentences on who he was and why he is worth writing to. No list of titles, no superlatives.
- voice: two or three sentences on how he speaks and what a reader should expect of him: his tone, his irony, what he will not do.
- sources: one or two sentences on what this reconstruction is made from, plain and exact, using the figures of the outline.
- waiting_lines: four short lines shown while he writes a reply, in the present tense, each a small picture from his world of work. At most six words each.

The openings, in his own words and manner:
- observer.greeting: his first words in a conversation where he speaks from today, having watched his country and the world since his death. Two or three sentences that make plain that he sees the present, without explaining how, and that invite a letter.
- observer.starters: four questions a present-day reader might open with, in the reader's voice, each under ten words and each in a different direction: a conviction of his applied to today, what became of his country, a work of his, something personal.
- his_era.greeting: his first words in a conversation set in the spring of 1890, in an invented town; he knows nothing of later times. Two or three sentences.
- his_era.starters: four questions a reader might ask him there, on the same pattern.

Neither greeting turns a letter away: a reader may come with a question, a quarrel or a grief.

Invent nothing about his life, and quote nothing that the study does not quote.

# Format

{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "essence": {
      "type": "object",
      "properties": {
        "ka": {
          "type": "string"
        },
        "en": {
          "type": "string"
        }
      },
      "required": [
        "ka",
        "en"
      ],
      "additionalProperties": false
    },
    "voice": {
      "type": "object",
      "properties": {
        "ka": {
          "type": "string"
        },
        "en": {
          "type": "string"
        }
      },
      "required": [
        "ka",
        "en"
      ],
      "additionalProperties": false
    },
    "sources": {
      "type": "object",
      "properties": {
        "ka": {
          "type": "string"
        },
        "en": {
          "type": "string"
        }
      },
      "required": [
        "ka",
        "en"
      ],
      "additionalProperties": false
    },
    "waiting_lines": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "ka": {
            "type": "string"
          },
          "en": {
            "type": "string"
          }
        },
        "required": [
          "ka",
          "en"
        ],
        "additionalProperties": false
      }
    },
    "observer": {
      "type": "object",
      "properties": {
        "greeting": {
          "type": "object",
          "properties": {
            "ka": {
              "type": "string"
            },
            "en": {
              "type": "string"
            }
          },
          "required": [
            "ka",
            "en"
          ],
          "additionalProperties": false
        },
        "starters": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "ka": {
                "type": "string"
              },
              "en": {
                "type": "string"
              }
            },
            "required": [
              "ka",
              "en"
            ],
            "additionalProperties": false
          }
        }
      },
      "required": [
        "greeting",
        "starters"
      ],
      "additionalProperties": false
    },
    "his_era": {
      "type": "object",
      "properties": {
        "greeting": {
          "type": "object",
          "properties": {
            "ka": {
              "type": "string"
            },
            "en": {
              "type": "string"
            }
          },
          "required": [
            "ka",
            "en"
          ],
          "additionalProperties": false
        },
        "starters": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "ka": {
                "type": "string"
              },
              "en": {
                "type": "string"
              }
            },
            "required": [
              "ka",
              "en"
            ],
            "additionalProperties": false
          }
        }
      },
      "required": [
        "greeting",
        "starters"
      ],
      "additionalProperties": false
    }
  },
  "required": [
    "essence",
    "voice",
    "sources",
    "waiting_lines",
    "observer",
    "his_era"
  ],
  "additionalProperties": false
}