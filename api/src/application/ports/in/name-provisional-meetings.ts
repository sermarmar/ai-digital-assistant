export interface NameProvisionalMeetingsUseCase {
  /** Devuelve a cuántas reuniones les ha puesto título. */
  execute(): Promise<number>;
}
