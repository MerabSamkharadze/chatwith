import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  ChatStreamEvent,
  Conversation,
  ConversationSummary,
  CreateConversationRequest,
  ListConversationsQuery,
  SendMessageRequest,
} from '@marginalia/contract';
import type { Observable } from 'rxjs';

import { API_BASE } from './api-base';
import { readReplyStream } from './reply-stream';

const CONVERSATIONS_URL = `${API_BASE}/conversations`;
const JSON_TYPE = 'application/json';
const REPLY_STREAM_TYPE = 'application/x-ndjson';
const UNAVAILABLE: ChatStreamEvent = { type: 'failed', reason: 'unavailable' };

@Injectable({ providedIn: 'root' })
export class ConversationsApi {
  private readonly http = inject(HttpClient);

  create(request: CreateConversationRequest): Observable<Conversation> {
    return this.http.post<Conversation>(CONVERSATIONS_URL, request);
  }

  find(conversationId: string): Observable<Conversation> {
    return this.http.get<Conversation>(conversationUrl(conversationId));
  }

  /** The conversations the person has written in, the latest first. */
  list(query: ListConversationsQuery): Observable<ConversationSummary[]> {
    return this.http.get<ConversationSummary[]>(CONVERSATIONS_URL, { params: { ...query } });
  }

  /** Deletes a conversation for good. */
  delete(conversationId: string): Observable<void> {
    return this.http.delete<void>(conversationUrl(conversationId));
  }

  /**
   * Sends a message and yields the reply as it is written. The run closes with `completed` or
   * `failed`: a request the server turns down or the network drops ends as `unavailable`.
   * Aborting `leaving` stops the reading, and the run then ends without a closing event.
   */
  async *reply(
    conversationId: string,
    request: SendMessageRequest,
    leaving: AbortSignal,
  ): AsyncGenerator<ChatStreamEvent> {
    try {
      const response = await fetch(`${conversationUrl(conversationId)}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': JSON_TYPE, Accept: REPLY_STREAM_TYPE },
        body: JSON.stringify(request),
        signal: leaving,
      });
      if (!response.ok || response.body === null) {
        yield UNAVAILABLE;
        return;
      }
      yield* readReplyStream(chunksOf(response.body));
    } catch {
      if (!leaving.aborted) {
        yield UNAVAILABLE;
      }
    }
  }
}

function conversationUrl(conversationId: string): string {
  return `${CONVERSATIONS_URL}/${encodeURIComponent(conversationId)}`;
}

/** Reads a response body chunk by chunk and lets go of it once the reading stops. */
async function* chunksOf(body: ReadableStream<Uint8Array>): AsyncGenerator<Uint8Array> {
  const reader = body.getReader();
  try {
    let step = await reader.read();
    while (!step.done) {
      yield step.value;
      step = await reader.read();
    }
  } finally {
    await reader.cancel();
  }
}
