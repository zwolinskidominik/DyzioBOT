import { getModelForClass, index, modelOptions, prop } from '@typegoose/typegoose';

/**
 * Zgłoszenia do zespołu Deezy (skrzynka w Deezy HQ): z widżetu „Pomoc” na deezy.cc albo komendy
 * /feedback. Każde zgłoszenie to wątek wiadomości użytkownik ↔ właściciel bota.
 */

export const FEEDBACK_CATEGORIES = ['bug', 'suggestion', 'question', 'abuse', 'privacy'] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export const FEEDBACK_STATUSES = ['new', 'open', 'resolved'] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export const FEEDBACK_TEXT_MAX = 2000;

export class FeedbackMessage {
  @prop({ required: true, enum: ['user', 'owner'], type: () => String })
  public author!: 'user' | 'owner';

  @prop({ required: true, type: () => String })
  public text!: string;

  @prop({ required: true, type: () => Date })
  public at!: Date;
}

@index({ userId: 1, createdAt: -1 })
@index({ status: 1, updatedAt: -1 })
@modelOptions({ schemaOptions: { collection: 'feedback_threads', timestamps: true } })
export class FeedbackThread {
  @prop({ required: true, type: () => String })
  public userId!: string;

  @prop({ required: true, type: () => String })
  public username!: string;

  @prop({ required: true, enum: ['web', 'discord'], type: () => String })
  public source!: 'web' | 'discord';

  @prop({ required: true, enum: FEEDBACK_CATEGORIES, type: () => String })
  public category!: FeedbackCategory;

  /** Serwer, którego dotyczy zgłoszenie (z /feedback albo wybrany w widżecie). */
  @prop({ type: () => String, default: null })
  public guildId?: string | null;

  /** Język odpowiedzi do użytkownika (DM). */
  @prop({ required: true, enum: ['pl', 'en'], type: () => String, default: 'pl' })
  public lang!: 'pl' | 'en';

  @prop({ required: true, enum: FEEDBACK_STATUSES, type: () => String, default: 'new' })
  public status!: FeedbackStatus;

  @prop({ type: () => [FeedbackMessage], _id: false, default: [] })
  public messages!: FeedbackMessage[];

  @prop({ type: () => Boolean, default: true })
  public unreadForOwner!: boolean;

  @prop({ type: () => Boolean, default: false })
  public unreadForUser!: boolean;

  /** Notatka widoczna tylko dla właściciela. */
  @prop({ type: () => String, default: '' })
  public ownerNote!: string;
}

export const FeedbackThreadModel = getModelForClass(FeedbackThread);
