import { messageText, type ModelRequest } from '../model/model-request.js';

/** The words of one message of a request that a script received; empty when there is none. */
export function messageTextAt(request: ModelRequest | undefined, index: number): string {
  const message = request?.messages[index];
  return message ? messageText(message) : '';
}
