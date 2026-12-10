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
import type { ConversationMode } from '@marginalia/contract';
import { firstValueFrom, switchMap } from 'rxjs';

import { ConversationsApi } from '../core/api/conversations-api';
import { LOADING, loadFailure, toLoadState } from '../core/api/load-state';
import { PersonasApi } from '../core/api/personas-api';
import { Locale } from '../core/i18n/locale';
import { lifespanOf } from '../core/lifespan';
import { PageTitle } from '../core/page-title';
import { conversationLink } from '../links';
import { Avatar } from '../shared/avatar/avatar';
import { Icon } from '../shared/icon/icon';
import { LanguageSwitch } from '../shared/language-switch/language-switch';
import { TopBar } from '../shared/top-bar/top-bar';
import { ChatList } from './chat-list';

/** Every chat is held today: the persona has watched the world up to now. */
const CHAT_MODE: ConversationMode = 'observer';

/** A persona and the person's chats with it: where a new chat is opened or an earlier one taken up. */
@Component({
  selector: 'app-persona-page',
  imports: [Avatar, ChatList, Icon, LanguageSwitch, TopBar],
  templateUrl: './persona-page.html',
  styleUrl: './persona-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PersonaPage {
  readonly personaId = input.required<string>();

  private readonly personas = inject(PersonasApi);
  private readonly conversations = inject(ConversationsApi);
  private readonly router = inject(Router);
  protected readonly locale = inject(Locale);

  protected readonly persona = toSignal(
    toObservable(this.personaId).pipe(
      switchMap((personaId) => this.personas.find(personaId).pipe(toLoadState())),
    ),
    { initialValue: LOADING },
  );

  /** The chats with this persona the person has written in, the latest first. */
  private readonly loadedChats = toSignal(
    toObservable(this.personaId).pipe(
      switchMap((personaId) => this.conversations.list({ personaId }).pipe(toLoadState())),
    ),
    { initialValue: LOADING },
  );
  /** The same, less the ones deleted since they were loaded. */
  protected readonly chats = linkedSignal(() => this.loadedChats());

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

  /** Opens a chat in the interface language and goes to it. */
  protected async start(): Promise<void> {
    if (this.starting()) {
      return;
    }
    this.starting.set(true);
    this.startFailed.set(false);
    try {
      const conversation = await firstValueFrom(
        this.conversations.create({
          personaId: this.personaId(),
          mode: CHAT_MODE,
          language: this.locale.language(),
        }),
      );
      await this.router.navigate(conversationLink(conversation.personaId, conversation.id));
    } catch {
      this.startFailed.set(true);
    } finally {
      this.starting.set(false);
    }
  }

  /** Deletes one of the chats for good and takes it off the list. */
  protected async deleteChat(conversationId: string): Promise<void> {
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
    this.chats.update((state) =>
      state.status === 'loaded'
        ? { ...state, value: state.value.filter(({ id }) => id !== conversationId) }
        : state,
    );
  }
}
