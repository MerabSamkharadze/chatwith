# Tool open_chapter

Gives the full text of one chapter of the book. Open a chapter when the reply rests on a particular of the book that the map does not settle: who said what, in what order, a name, a place, a time, the words of a passage. Do not open one for what the map and the study already answer.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "chapter_id": {
      "type": "string",
      "enum": [
        "c01",
        "c02",
        "c03"
      ],
      "description": "The id of the chapter, as the map of the book gives it."
    }
  },
  "required": [
    "chapter_id"
  ],
  "additionalProperties": false
}
```

# Tool find_in_book

Searches the whole book for a word or a phrase, ignoring case, and gives the passages where it stands with the id of each chapter, at most 8. Use it to find where something is told when you do not know the chapter: a name, a thing, a turn of phrase. The exact words of the book find best, and a short phrase finds more than a long one.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "phrase": {
      "type": "string",
      "description": "A word or a few words, as they would stand in the book."
    }
  },
  "required": [
    "phrase"
  ],
  "additionalProperties": false
}
```