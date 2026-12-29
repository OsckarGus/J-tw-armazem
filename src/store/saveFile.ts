import type { GameState } from '../types';
import { validateSave } from '../game/state';

export type SaveFileResult = { ok: true; data: Partial<GameState>; name: string } | { ok: false; error: string };

/** Lê e valida um arquivo de save exportado (.json). Não altera o estado do jogo. */
export async function readSaveFile(file: File): Promise<SaveFileResult> {
  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    return { ok: false, error: 'Arquivo não é um JSON válido.' };
  }
  const err = validateSave(data);
  return err ? { ok: false, error: err } : { ok: true, data: data as Partial<GameState>, name: file.name };
}

/** Resumo legível para o jogador confirmar que é o save certo. */
export function describeSave(data: Partial<GameState>): string {
  const alive = (data.heroes ?? []).filter((h) => h.alive).length;
  const name = data.master?.name ?? 'Mestre';
  const level = data.master?.level ?? 1;
  const floor = data.tower?.bestCleared ?? 0;
  return `${name} · Nv. ${level} · ${alive} herói(s) vivo(s) · Torre: andar ${floor}`;
}
