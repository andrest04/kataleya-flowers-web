export const CONNECTION_LOST_MESSAGE =
  'Se perdió la conexión. Comprueba si el cambio se guardó antes de repetirlo.';

export interface ConnectionFailure {
  success: false;
  error: string;
  code?: undefined;
  issues?: undefined;
}

export async function guardAction<T>(
  run: () => Promise<T>,
  message: string = CONNECTION_LOST_MESSAGE,
): Promise<T | ConnectionFailure> {
  try {
    return await run();
  } catch {
    return { success: false, error: message };
  }
}
