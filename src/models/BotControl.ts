import { getModelForClass, index, modelOptions, prop } from '@typegoose/typegoose';

/**
 * Dane panelu właściciela (deezy.cc/admin, „Deezy HQ”). Wszystkie kolekcje są globalne dla bota
 * (nie należą do jednego serwera), zapisuje je bot albo panel właściciela.
 */

export class MaintenanceSettings {
  @prop({ type: () => Boolean, default: false })
  public enabled!: boolean;

  /** Własny komunikat (pusty = domyślny z i18n). */
  @prop({ type: () => String, default: '' })
  public message!: string;
}

/** Ustawienia całego bota - jeden dokument `key: 'main'`. */
@modelOptions({ schemaOptions: { collection: 'bot_settings', timestamps: true } })
export class BotSettings {
  @prop({ required: true, unique: true, type: () => String, default: 'main' })
  public key!: string;

  @prop({ type: () => MaintenanceSettings, _id: false, default: () => ({ enabled: false, message: '' }) })
  public maintenance!: MaintenanceSettings;
}

export const BotSettingsModel = getModelForClass(BotSettings);

export const BLACKLIST_TYPES = ['guild', 'user'] as const;
export type BlacklistType = (typeof BLACKLIST_TYPES)[number];

/** Czarna lista: zablokowany serwer (bot go opuszcza) albo użytkownik (bot go ignoruje). */
@index({ type: 1, targetId: 1 }, { unique: true })
@modelOptions({ schemaOptions: { collection: 'bot_blacklist', timestamps: true } })
export class BotBlacklist {
  @prop({ required: true, enum: BLACKLIST_TYPES, type: () => String })
  public type!: BlacklistType;

  @prop({ required: true, type: () => String })
  public targetId!: string;

  @prop({ type: () => String, default: '' })
  public reason!: string;

  @prop({ type: () => String })
  public addedBy?: string;
}

export const BotBlacklistModel = getModelForClass(BotBlacklist);

/** Liczba użyć komend dzień po dniu - bez serwerów i użytkowników (tylko nazwa komendy). */
@index({ day: 1, command: 1 }, { unique: true })
@modelOptions({ schemaOptions: { collection: 'command_usage_daily' } })
export class CommandUsageDaily {
  /** YYYY-MM-DD (UTC). */
  @prop({ required: true, type: () => String })
  public day!: string;

  @prop({ required: true, type: () => String })
  public command!: string;

  @prop({ required: true, type: () => Number, default: 0 })
  public count!: number;
}

export const CommandUsageDailyModel = getModelForClass(CommandUsageDaily);

/** Błędy bota zgrupowane po „odcisku” komunikatu (ten sam błąd × N zamiast N wpisów). */
@index({ fingerprint: 1 }, { unique: true })
@index({ lastAt: -1 })
@modelOptions({ schemaOptions: { collection: 'bot_errors' } })
export class BotErrorGroup {
  @prop({ required: true, type: () => String })
  public fingerprint!: string;

  @prop({ required: true, type: () => String })
  public message!: string;

  @prop({ type: () => String })
  public stack?: string;

  @prop({ required: true, type: () => Number, default: 0 })
  public count!: number;

  @prop({ required: true, type: () => Date })
  public firstAt!: Date;

  @prop({ required: true, type: () => Date })
  public lastAt!: Date;
}

export const BotErrorGroupModel = getModelForClass(BotErrorGroup);
