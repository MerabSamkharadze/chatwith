import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import type {
  ChatStreamEvent,
  Conversation,
  CreateConversationRequest,
  SendMessageRequest,
} from '@marginalia/contract';
import {
  createConversationRequestSchema,
  sendMessageRequestSchema,
} from '@marginalia/contract/requests';
import { z } from 'zod';
import { ConversationsService } from './conversations.service.js';

const conversationId = { schema: z.uuid() };

@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversations: ConversationsService) {}

  @Post()
  open(
    @Body({ schema: createConversationRequestSchema }) request: CreateConversationRequest,
  ): Promise<Conversation> {
    return this.conversations.open(request);
  }

  @Get(':conversationId')
  get(@Param('conversationId', conversationId) id: string): Promise<Conversation> {
    return this.conversations.get(id);
  }

  /** The reply is streamed as one JSON document per line, each a `ChatStreamEvent`. */
  @Post(':conversationId/messages')
  @HttpCode(HttpStatus.OK)
  reply(
    @Param('conversationId', conversationId) id: string,
    @Body({ schema: sendMessageRequestSchema }) request: SendMessageRequest,
  ): Promise<ReadableStream<ChatStreamEvent>> {
    return this.conversations.reply(id, request.text);
  }
}
