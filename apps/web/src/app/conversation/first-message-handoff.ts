import { Injectable } from '@angular/core';

/** Carries the starter question tapped on a profile over to the conversation it opens. */
@Injectable({ providedIn: 'root' })
export class FirstMessageHandoff {
  private waiting: { conversationId: string; question: string } | null = null;

  leave(conversationId: string, question: string): void {
    this.waiting = { conversationId, question };
  }

  /** Hands the question over once; asking again gets nothing. */
  take(conversationId: string): string | null {
    const waiting = this.waiting;
    if (waiting?.conversationId !== conversationId) {
      return null;
    }
    this.waiting = null;
    return waiting.question;
  }
}
