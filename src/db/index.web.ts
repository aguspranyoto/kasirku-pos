// Web stub — expo-sqlite tidak didukung di web export (wa-sqlite.wasm).
export function getDb(): never {
  throw new Error('SQLite hanya tersedia di native');
}

export async function initDb(): Promise<void> {
  return;
}
