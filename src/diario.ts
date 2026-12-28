import type { Genero } from './perfil.ts';
/** O que a pessoa contou. Fica só neste aparelho e some com um botão. */
export type Idade = 'menor' | '18a29' | '30a49' | '50mais';
export interface Diario {
  nome?: string; idade?: Idade; genero?: Genero;
  /** texto vazio quer dizer "preferi não contar" */
  desabafo?: string;
  /** nome de quem partiu, quando a pessoa quis dizer */
  partiu?: string;
  respostas: number[];
  /** personagem que aceitou */
  escolhido?: string;
}
const CHAVE = 'eu-catolico.diario';

export function leDiario(): Diario {
  try {
    const d = JSON.parse(localStorage.getItem(CHAVE) ?? '') as Diario;
    if (d && Array.isArray(d.respostas) && d.respostas.length <= 7 && d.respostas.every((n) => Number.isInteger(n) && n >= 0 && n < 5)) return d;
  } catch { /* primeira vez, ou aparelho sem armazenamento: começa em branco */ }
  return { respostas: [] };
}
export function guarda(d: Diario) { try { localStorage.setItem(CHAVE, JSON.stringify(d)); } catch { /* segue só na memória */ } }
export function apagaTudo() { try { localStorage.removeItem(CHAVE); } catch { /* nada foi guardado */ } }
