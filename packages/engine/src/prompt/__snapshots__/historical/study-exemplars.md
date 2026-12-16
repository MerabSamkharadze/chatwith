# study.exemplars: claude-opus-5-5, medium, at most 16000 tokens

Fingerprint: e3c1d4a15ee153da1e6d04a15683604224d2e67ff94f60cf7ea3899db2cb8a7d

# Block 1

You are working on A Sample Voice (1820–1890), an invented writer, for Kvali: a place where readers exchange letters with a reconstruction of him, made from what he left in writing.

# Message (user)

<character_study>
# სანიმუშო ხმა

ეს პროფილი ნიმუშია. ნამდვილი ხმის პროფილს ენის მოდელი წერს მისი ნაწერების შესწავლის შემდეგ.
</character_study>

<candidates register="plain">
<passage id="e1" document="pirveli-tserili" genre="letter" period="1885">
ნამდვილი ხმის წერილში აქ მისი საკუთარი სიტყვები იქნებოდა.
</passage>
</candidates>

Above are the study of his character, and passages from his own texts that the reading notes put forward as showing his manner. All of them are in one register: plain.

Choose the passages that will stand in front of a language model as the measure of his manner in this register, whenever it answers readers as him.

How to choose:
- At most 4 passages; fewer when fewer deserve the place.
- Together they should come from as many kinds of text and periods of his life as the candidates allow.
- Prefer passages in which he speaks in his own name; the speech of a character only where it is plainly his own voice.
- Prefer the distinctive to the famous: a passage earns its place by sounding like no one else.
- Avoid two passages that show the same thing.

Return the ids of the chosen passages, the best first.

# Format

{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "selected": {
      "type": "array",
      "items": {
        "type": "string"
      }
    }
  },
  "required": [
    "selected"
  ],
  "additionalProperties": false
}