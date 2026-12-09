/** Identifies the script to the sites it reads; it names no person or project. */
const USER_AGENT = 'corpus-fetch/0.1 (research script)';
/** Pause between two requests to the same host. */
const REQUEST_INTERVAL_MS = 3000;
const MAX_ATTEMPTS = 4;
/** Wait before a retry when the server does not say how long to wait. */
const DEFAULT_RETRY_DELAY_MS = 30_000;
const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);
const MILLISECONDS_PER_SECOND = 1000;

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/** Fetches pages one at a time, pausing between requests to the same host. */
export class PoliteClient {
  #lastRequestAt = new Map();

  /** Returns the body of `url` as text; retries when the server asks to slow down. */
  async getText(url) {
    for (let attempt = 1; ; attempt += 1) {
      await this.#waitForTurn(new URL(url).host);
      const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
      if (response.ok) return response.text();
      if (!RETRYABLE_STATUSES.has(response.status) || attempt === MAX_ATTEMPTS) {
        throw new Error(`${response.status} ${response.statusText} for ${url}`);
      }
      await sleep(retryDelay(response));
    }
  }

  async getJson(url) {
    return JSON.parse(await this.getText(url));
  }

  async #waitForTurn(host) {
    const earliest = (this.#lastRequestAt.get(host) ?? -Infinity) + REQUEST_INTERVAL_MS;
    const wait = earliest - Date.now();
    if (wait > 0) await sleep(wait);
    this.#lastRequestAt.set(host, Date.now());
  }
}

function retryDelay(response) {
  const seconds = Number(response.headers.get('retry-after'));
  return Number.isFinite(seconds) && seconds > 0
    ? seconds * MILLISECONDS_PER_SECOND
    : DEFAULT_RETRY_DELAY_MS;
}
