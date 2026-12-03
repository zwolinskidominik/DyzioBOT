import { getModelForClass, index, modelOptions, prop } from '@typegoose/typegoose';

/**
 * Lista serwerów, na których jest bot - dla modułu „Serwery bota” w dashboardzie (tylko właściciel).
 * Źródłem jest pamięć bota (dane z gateway Discorda), więc zapis NIE kosztuje żadnych zapytań do API
 * Discorda. Wpis zostaje po wyjściu bota (`present: false`, `leftAt`), żeby było widać historię.
 */
@index({ guildId: 1 }, { unique: true })
@index({ present: 1, memberCount: -1 })
@modelOptions({ schemaOptions: { collection: 'bot_guilds', timestamps: true } })
export class BotGuild {
  @prop({ required: true, type: () => String })
  public guildId!: string;

  @prop({ required: true, type: () => String })
  public name!: string;

  /** Hash ikony z Discorda (null = brak ikony). */
  @prop({ type: () => String, default: null })
  public icon?: string | null;

  @prop({ required: true, type: () => Number, default: 0 })
  public memberCount!: number;

  @prop({ type: () => String })
  public ownerId?: string;

  /** Kiedy bot dołączył (z Discorda; przy powrocie - nowa data). */
  @prop({ type: () => Date, default: null })
  public joinedAt?: Date | null;

  @prop({ required: true, type: () => Boolean, default: true })
  public present!: boolean;

  @prop({ type: () => Date, default: null })
  public leftAt?: Date | null;
}

export const BotGuildModel = getModelForClass(BotGuild);
