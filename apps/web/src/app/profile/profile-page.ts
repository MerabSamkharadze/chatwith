import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { CONVERSATION_MODES, type ConversationMode } from '@marginalia/contract';
import { firstValueFrom, switchMap } from 'rxjs';

import { FirstMessageHandoff } from '../conversation/first-message-handoff';
import { ConversationsApi } from '../core/api/conversations-api';
import { LOADING, loadFailure, toLoadState } from '../core/api/load-state';
import { PersonasApi } from '../core/api/personas-api';
import { Locale } from '../core/i18n/locale';
import { lifespanOf } from '../core/lifespan';
import { PageTitle } from '../core/page-title';
import { conversationLink } from '../links';
import { ArchiveLink } from '../shared/archive-link/archive-link';
import { Icon } from '../shared/icon/icon';
import { LanguageSwitch } from '../shared/language-switch/language-switch';
import { CharacterCard } from './character-card';
import { ConversationList } from './conversation-list';
import { ModeToggle } from './mode-toggle';
import { PersonaHead } from './persona-head';
import { StarterDeck } from './starter-deck';

/**
 * A persona's profile, and the place a conversation with it is opened or taken up again from.
 * Someone who has written before finds their conversations right under the head, before the card.
 */
@Component({
  selector: 'app-profile-page',
  imports: [
    ArchiveLink,
    CharacterCard,
    ConversationList,
    Icon,
    LanguageSwitch,
    ModeToggle,
    PersonaHead,
    StarterDeck,
  ],
  templateUrl: './profile-page.html',
  styleUrl: './profile-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePage {
  readonly personaId = input.required<string>();

  private readonly personas = inject(PersonasApi);
  private readonly conversations = inject(ConversationsApi);
  private readonly handoff = inject(FirstMessageHandoff);
  private readonly router = inject(Router);
  protected readonly locale = inject(Locale);

  protected readonly persona = toSignal(
    toObservable(this.personaId).pipe(
      switchMap((personaId) => this.personas.find(personaId).pipe(toLoadState())),
    ),
    { initialValue: LOADING },
  );

  /** The conversations with this persona the person has written in, the latest first. */
  private readonly loadedEarlier = toSignal(
    toObservable(this.personaId).pipe(
      switchMap((personaId) => this.conversations.list({ personaId }).pipe(toLoadState())),
    ),
    { initialValue: LOADING },
  );
  /** The same, less the ones deleted since they were loaded. */
  protected readonly earlier = linkedSignal(() => this.loadedEarlier());

  /** The modes this persona can be talked to in, the main one first. */
  protected readonly modes = computed(() => {
    const state = this.persona();
    const offered =
      state.status === 'loaded' && state.value.status === 'ready' ? state.value.card.modes : [];
    return CONVERSATION_MODES.flatMap((mode) => offered.filter((card) => card.mode === mode));
  });

  /** The mode the person picked; until they pick one, the main mode stands. */
  protected readonly pickedMode = signal<ConversationMode | null>(null);
  protected readonly mode = computed(
    () => this.modes().find((card) => card.mode === this.pickedMode()) ?? this.modes().at(0),
  );
  protected readonly lifespan = computed(() => {
    const state = this.persona();
    return state.status === 'loaded' ? lifespanOf(state.value) : '';
  });

  protected readonly starting = signal(false);
  protected readonly startFailed = signal(false);
  protected readonly deleting = signal(false);
  protected readonly deleteFailed = signal(false);

  constructor() {
    const pageTitle = inject(PageTitle);
    effect(() => {
      const state = this.persona();
      pageTitle.show(state.status === 'loaded' ? this.locale.pick(state.value.name) : undefined);
    });
  }

  /**
   * Opens a conversation in the chosen mode and the interface language. A starter question,
   * when one was tapped, is sent as its first message.
   */
  protected async start(firstQuestion: string | null): Promise<void> {
    const mode = this.mode()?.mode;
    if (mode === undefined || this.starting()) {
      return;
    }
    this.starting.set(true);
    this.startFailed.set(false);
    try {
      const conversation = await firstValueFrom(
        this.conversations.create({
          personaId: this.personaId(),
          mode,
          language: this.locale.language(),
        }),
      );
      if (firstQuestion !== null) {
        this.handoff.leave(conversation.id, firstQuestion);
      }
      await this.router.navigate(conversationLink(conversation.personaId, conversation.id));
    } catch {
      this.startFailed.set(true);
    } finally {
      this.starting.set(false);
    }
  }

  /** Deletes one of the earlier conversations for good and takes it off the list. */
  protected async deleteConversation(conversationId: string): Promise<void> {
    if (this.deleting()) {
      return;
    }
    this.deleting.set(true);
    this.deleteFailed.set(false);
    try {
      await firstValueFrom(this.conversations.delete(conversationId));
    } catch (error) {
      // One that is not there any more, deleted from another tab, counts as deleted.
      if (loadFailure(error).status !== 'missing') {
        this.deleteFailed.set(true);
        return;
      }
    } finally {
      this.deleting.set(false);
    }
    this.earlier.update((state) =>
      state.status === 'loaded'
        ? { ...state, value: state.value.filter(({ id }) => id !== conversationId) }
        : state,
    );
  }
}
