import { z } from 'zod';
import {
  MAX_USER_MESSAGE_LENGTH,
  type CreateConversationRequest,
  type ListConversationsQuery,
  type SendMessageRequest,
} from './conversation.js';
import { LANGUAGES } from './language.js';
import { CONVERSATION_MODES } from './persona.js';

/*
 * Checks of what clients send. They are kept apart from the shapes, so that a
 * client can use the contract without carrying the checking library.
 */

export const createConversationRequestSchema = z.object({
  personaId: z.string().min(1),
  mode: z.enum(CONVERSATION_MODES),
  language: z.enum(LANGUAGES),
}) satisfies z.ZodType<CreateConversationRequest>;

export const listConversationsQuerySchema = z.object({
  personaId: z.string().min(1),
}) satisfies z.ZodType<ListConversationsQuery>;

export const sendMessageRequestSchema = z.object({
  text: z.string().trim().min(1).max(MAX_USER_MESSAGE_LENGTH),
}) satisfies z.ZodType<SendMessageRequest>;
