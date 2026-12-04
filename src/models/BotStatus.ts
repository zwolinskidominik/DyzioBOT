import { getModelForClass, modelOptions, prop, DocumentType } from '@typegoose/typegoose';

/**
 * Pojedynczy dokument (singleton, key='main') z ostatnim heartbeatem bota -
 * czytany przez dashboard, żeby pokazać status online + ping w nagłówku strony
 * głównej. Zapisywany cyklicznie z src/events/clientReady/botStatusHeartbeat.ts.
 */
export class BackupSnapshot {
  @prop({ type: () => Date, default: null })
  public lastSuccessAt?: Date | null;

  @prop({ type: () => Date, default: null })
  public lastPullAt?: Date | null;

  @prop({ type: () => Date, default: null })
  public lastErrorAt?: Date | null;

  @prop({ type: () => [String], default: [] })
  public problems!: string[];

  @prop({ type: () => Date })
  public checkedAt!: Date;
}

@modelOptions({ schemaOptions: { collection: 'botstatus' } })
export class BotStatus {
  @prop({ required: true, unique: true, type: () => String, default: 'main' })
  public key!: string;

  @prop({ required: true, type: () => Number })
  public ping!: number;

  @prop({ required: true, type: () => Date })
  public updatedAt!: Date;

  /** Start procesu bota - czas działania w Deezy HQ. */
  @prop({ type: () => Date })
  public startedAt?: Date;

  /** Ostatni odczyt stanu kopii zapasowych (backupMonitor) dla sekcji „Zdrowie”. */
  @prop({ type: () => BackupSnapshot, _id: false })
  public backup?: BackupSnapshot;
}

export const BotStatusModel = getModelForClass(BotStatus);
export type BotStatusDocument = DocumentType<BotStatus>;
