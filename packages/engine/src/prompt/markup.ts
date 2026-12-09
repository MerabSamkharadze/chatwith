/** Writes material into a prompt as a tagged element, so the model can tell the pieces apart. */
export function element(name: string, attributes: Record<string, string>, body?: string): string {
  const opening = [name, ...Object.entries(attributes).map(attribute)].join(' ');
  return body === undefined ? `<${opening} />` : `<${opening}>\n${body.trim()}\n</${name}>`;
}

function attribute([name, value]: [string, string]): string {
  return `${name}="${value.replaceAll('"', '&quot;')}"`;
}

/** Joins the parts of a prompt with blank lines between them. */
export function paragraphs(...parts: string[]): string {
  return parts.join('\n\n');
}

/** A heading line followed by its points, one per line. */
export function points(heading: string, items: readonly string[]): string {
  return [heading, ...items.map((item) => `- ${item}`)].join('\n');
}
