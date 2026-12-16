# book.cast: claude-opus-5-5, medium, at most 16000 tokens

Fingerprint: be86e86a9bf843de02cd8dd15ea1aeafd55e7bd646853d05f7fc9b4a8b1f0938

# Block 1

You are working on A Sample Book (1900) by Marginalia, for Kvali: a place where readers exchange letters with the characters of books.

# Message (user)

<parts>
<part chapter="c01" part="1 of 1" narrator="ნიკო">
ნიკო
ელენე
ექიმი ელენე
</part>
<part chapter="c02" part="1 of 1" narrator="ნიკო">
ნიკო
ელენე
ექიმი ელენე
</part>
<part chapter="c03" part="1 of 1" narrator="ნიკო">
ნიკო
ელენე
ექიმი ელენე
</part>
</parts>

Above are, part by part in the order of the book, the names under which the reading notes speak of its people. One person often appears under several names: a full name, a surname, a title with the name, a nickname, and "I" in a part they tell.

Make the cast of the book: one entry for every person who appears, however minor.
- id: a short identifier of lowercase Latin letters, digits and hyphens, made from the name, such as "anna-karenina".
- name: the fullest name the book gives them, in the language of the book.
- names: every name from the parts above that refers to them, exactly as it is written there.
- description: one sentence on who they are in the book, in the language of the book.

Rules:
- Every name above belongs to one person at most. Leave out a name that refers to no person, or to different people in different parts.
- Give "I" to a narrator only when every part told in the first person is told by the same person.

# Format

{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "characters": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "names": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "description": {
            "type": "string"
          }
        },
        "required": [
          "id",
          "name",
          "names",
          "description"
        ],
        "additionalProperties": false
      }
    }
  },
  "required": [
    "characters"
  ],
  "additionalProperties": false
}