# study.card: claude-opus-5-5, medium, at most 16000 tokens

Fingerprint: 45f1f24d08fc2b185c54627c2f493efc70336f14e7f90c5274899f8af81369da

# Block 1

You are working on Doctor Elene, the doctor of the sample book, a character of A Sample Book (1900) by Marginalia, for Kvali: a place where readers exchange letters with reconstructions of people from history and of characters from books. The reconstruction of her is made from the book.

# Message (user)

<book_outline>
A Sample Book (1900) by Marginalia: 3 chapters, 94 words, in Georgian.
Doctor Elene appears in 3 chapters; the reading kept 1 passages of her own words and 1 observations on her.
</book_outline>

<character_study>
# ელენე

ეს პროფილი ნიმუშია. ნამდვილი პერსონაჟის პროფილს ენის მოდელი წერს წიგნის შესწავლის შემდეგ.
</character_study>

Above are an outline of the book and the study of her character. Write the card that introduces her to readers, and the opening of a conversation with her. Every text is written in Georgian (ka) and English (en); the versions say the same thing, each in the natural words of its own language.

The card, in the third person:
- essence: two or three sentences on who she is in the book and why she is worth writing to. No retelling of the plot, no superlatives.
- voice: two or three sentences on how she speaks and what a reader should expect of her: her tone, her humour, what she will not do.
- sources: one or two sentences on what this reconstruction is made from, plain and exact, using the figures of the outline.
- waiting_lines: four short lines shown while she writes a reply, in the present tense, each a small picture from her world. At most six words each.

The opening, in her own words and manner:
- after_story.greeting: her first words in a conversation where she speaks from her own world, after the story has ended, to a reader who comes to her from outside it. Two or three sentences that invite a letter.
- after_story.starters: four questions a reader of the book might open with, in the reader's voice, each under ten words and each in a different direction: her part in the story, a person she knows, her view of something, something personal.

Neither the greeting nor the starters gives away how the story ends, and neither turns a letter away: a reader may come with a question, a quarrel or a grief.

Invent nothing about her life, and quote nothing that the study does not quote.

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
    "after_story": {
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
    "after_story"
  ],
  "additionalProperties": false
}