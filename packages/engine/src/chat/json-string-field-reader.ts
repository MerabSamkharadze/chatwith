const HIGH_SURROGATE_FIRST = 0xd800;
const HIGH_SURROGATE_LAST = 0xdbff;
const UNICODE_ESCAPE_DIGITS = 4;
const HEXADECIMAL = 16;

/** Characters that a backslash stands in front of, and what the pair means. */
const SIMPLE_ESCAPES: Readonly<Record<string, string>> = {
  '"': '"',
  '\\': '\\',
  '/': '/',
  b: '\b',
  f: '\f',
  n: '\n',
  r: '\r',
  t: '\t',
};

/** What the string being read is. */
type StringRole = 'key' | 'target' | 'other';

/**
 * Reads the text of one string field of a JSON object that arrives in pieces,
 * so that the text can be shown while the document is still being written.
 * Only a field of the outermost object is read; the document is not validated.
 */
export class JsonStringFieldReader {
  /** Number of objects and arrays the reader is inside. */
  #depth = 0;
  /** Role of the string the reader is inside, if any. */
  #string: StringRole | null = null;
  #afterBackslash = false;
  /** Digits of a unicode escape read so far; `null` outside one. */
  #unicodeDigits: string | null = null;
  /** First half of a character written as two unicode escapes. */
  #heldSurrogate = '';
  /** Whether the next string of the outermost object is a field name. */
  #expectsKey = false;
  #key = '';
  /** Whether the value that follows belongs to the wanted field. */
  #valueIsWanted = false;

  constructor(private readonly field: string) {}

  /** Takes the next piece of the document; gives the part of the field's text it made readable. */
  push(piece: string): string {
    let text = '';
    for (const character of piece) {
      text += this.#string === null ? this.#readStructure(character) : this.#readString(character);
    }
    return text;
  }

  #readStructure(character: string): '' {
    const inOutermostObject = this.#depth === 1;
    switch (character) {
      case '{':
      case '[':
        this.#depth += 1;
        this.#expectsKey = this.#depth === 1;
        break;
      case '}':
      case ']':
        this.#depth -= 1;
        break;
      case ':':
        if (inOutermostObject) {
          this.#expectsKey = false;
          this.#valueIsWanted = this.#key === this.field;
        }
        break;
      case ',':
        if (inOutermostObject) {
          this.#expectsKey = true;
          this.#valueIsWanted = false;
        }
        break;
      case '"':
        this.#string = this.#roleOfNextString(inOutermostObject);
        if (this.#string === 'key') this.#key = '';
        break;
    }
    return '';
  }

  #roleOfNextString(inOutermostObject: boolean): StringRole {
    if (!inOutermostObject) return 'other';
    if (this.#expectsKey) return 'key';
    return this.#valueIsWanted ? 'target' : 'other';
  }

  #readString(character: string): string {
    if (this.#unicodeDigits !== null) return this.#readUnicodeDigit(character);
    if (this.#afterBackslash) {
      this.#afterBackslash = false;
      if (character === 'u') {
        this.#unicodeDigits = '';
        return '';
      }
      return this.#emit(SIMPLE_ESCAPES[character] ?? character);
    }
    if (character === '\\') {
      this.#afterBackslash = true;
      return '';
    }
    if (character === '"') {
      const rest = this.#emit('');
      this.#string = null;
      return rest;
    }
    return this.#emit(character);
  }

  #readUnicodeDigit(digit: string): string {
    const digits = this.#unicodeDigits + digit;
    if (digits.length < UNICODE_ESCAPE_DIGITS) {
      this.#unicodeDigits = digits;
      return '';
    }
    this.#unicodeDigits = null;
    const codeUnit = Number.parseInt(digits, HEXADECIMAL);
    const character = String.fromCharCode(codeUnit);
    if (codeUnit < HIGH_SURROGATE_FIRST || codeUnit > HIGH_SURROGATE_LAST) {
      return this.#emit(character);
    }
    const before = this.#emit('');
    this.#heldSurrogate = character;
    return before;
  }

  /** Adds decoded text to the string being read; gives it back when that string is the wanted one. */
  #emit(decoded: string): string {
    const text = this.#heldSurrogate + decoded;
    this.#heldSurrogate = '';
    if (this.#string === 'key') this.#key += text;
    return this.#string === 'target' ? text : '';
  }
}
