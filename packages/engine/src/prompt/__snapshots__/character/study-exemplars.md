# study.exemplars: claude-opus-5-5, medium, at most 16000 tokens

Fingerprint: 287753e30d3effd79745ee1b57b17fcb8d9b1f86bd5c8cc0735154ec74554162

# Block 1

You are working on Doctor Elene, the doctor of the sample book, a character of A Sample Book (1900) by Marginalia, for Kvali: a place where readers exchange letters with reconstructions of people from history and of characters from books. The reconstruction of her is made from the book.

# Message (user)

<character_study>
# ელენე

ეს პროფილი ნიმუშია. ნამდვილი პერსონაჟის პროფილს ენის მოდელი წერს წიგნის შესწავლის შემდეგ.
</character_study>

<candidates register="warm">
<passage id="e1" chapter="c03">
ნუ დაივიწყებ, ნიკო, რომ კარგი მეზობელი ნახევარი ოჯახია.
</passage>
</candidates>

Above are the study of her character, and passages of her own words from the book that the reading notes put forward as showing how she speaks. All of them are in one register: warm.

Choose the passages that will stand in front of a language model as the measure of her manner in this register, whenever it answers readers as her.

How to choose:
- At most 4 passages; fewer when fewer deserve the place.
- Prefer passages that sound like no one else in the book.
- Together they should come from as many moments of the book as the candidates allow.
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