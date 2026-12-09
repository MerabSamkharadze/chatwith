import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import type {
  ChatStreamEvent,
  Conversation,
  ConversationSummary,
  CreateConversationRequest,
  ListConversationsQuery,
  SendMessageRequest,
} from '@marginalia/contract';
import {
  createConversationRequestSchema,
  listConversationsQuerySchema,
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

  /** The conversations with a persona that the person has written in, the latest first. */
  @Get()
  list(
    @Query({ schema: listConversationsQuerySchema }) query: ListConversationsQuery,
  ): Promise<ConversationSummary[]> {
    return this.conversations.list(query.personaId);
  }

  @Get(':conversationId')
  get(@Param('conversationId', conversationId) id: string): Promise<Conversation> {
    return this.conversations.get(id);
  }

  /** Deletes a conversation for good. */
  @Delete(':conversationId')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(@Param('conversationId', conversationId) id: string): Promise<void> {
    return this.conversations.delete(id);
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
