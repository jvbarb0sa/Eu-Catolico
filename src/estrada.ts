import type { Camada, Cena, Peca } from './cena.ts';
import { medidas, mestre } from './estrada.arte.ts';

const camada = (nome: string, z: number, mais: Partial<Camada> = {}): Camada => {
  const m = medidas[nome];
  return { nome, arquivo: `${nome}.webp`, z, area: m.area, esperado: { largura: m.largura, altura: m.altura, alfa: nome !== 'ceu' }, ...mais };
};
const move = (nome: string) => ({ movimento: `${nome}-mov.webp` });
/** as peças do anjo respiram juntas e têm luz suave própria */
const anjo = (nome: string, peca: Partial<Peca> = {}, mapa = nome): Camada =>
  camada(nome, 0, { ...move(mapa), peca: { pivo: [0.5, 0.47], giro: 0, fase: 0, sobe: 0.0018, pano: 0.003, propria: 1, ...peca } });
const cabeca = { pivo: [0.5, 0.305] as [number, number], giro: 0.45, pano: 0.0018 };

/** A estrada ao amanhecer: o anjo chega, escuta e revela. O sol sobe junto com as respostas. */
export const estrada: Cena = {
  id: 'estrada',
  descricao: 'Um anjo de túnica branca e pés descalços estende a mão numa estrada da Galileia, ao nascer do sol',
  mestre,
  foco: [0.54, 0.5],
  luz: { x: 0.93, y: 0.275, raio: 0.5, forca: 0.4 },
  lut: 'cor.cube',
  camadas: [
    camada('ceu', -14),
    camada('sol', -14, { nasce: 0.06 }),
    camada('serra', -9, move('serra')),
    camada('morro', -4, move('morro')),
    camada('chao', -0.8),
    anjo('anjo-asa', { pivo: [0.7, 0.34], giro: 0.7, pano: 0.0035, some: true }),
    anjo('anjo-corpo', { pano: 0.0035 }),
    anjo('anjo-braco', { pivo: [0.37, 0.45], giro: 0.5 }),
    anjo('anjo-cabeca', cabeca),
    anjo('anjo-palpebras', { ...cabeca, pisca: true }, 'anjo-cabeca'),
    camada('frente', 1.6, move('frente')),
  ],
  particulas: { arquivo: 'poeira.webp', quantidade: 40, z: [-2, 2.4], tamanho: 1 },
  amanhece: true,
  som: { lacos: { vento: 0.07 }, soltos: { passaro1: 0.12, passaro2: 0.1, passaro3: 0.12, galo: 0.05, ovelha: 0.05, folhas: 0.07 }, cada: [4, 9] },
};
