import { paragraphsOf } from './message';

describe('paragraphsOf', () => {
  it('sets apart the paragraphs a blank line divides', () => {
    expect(paragraphsOf('პირველი.\n\nმეორე.')).toEqual(['პირველი.', 'მეორე.']);
  });

  it('counts a blank line holding spaces, or several blank lines, as one break', () => {
    expect(paragraphsOf('One.\n  \n\n\nTwo.')).toEqual(['One.', 'Two.']);
  });

  it('keeps a single line break inside its paragraph, as in quoted verse', () => {
    expect(paragraphsOf('Line one,\nline two.\n\nAfter.')).toEqual([
      'Line one,\nline two.',
      'After.',
    ]);
  });

  it('leaves out the space around a text and gives nothing for an empty one', () => {
    expect(paragraphsOf('\n\n  Only this.  \n')).toEqual(['Only this.']);
    expect(paragraphsOf('')).toEqual([]);
  });

  it('lets a reply still being written end in an unfinished paragraph', () => {
    expect(paragraphsOf('Done.\n\nHalf a sen')).toEqual(['Done.', 'Half a sen']);
  });
});
