import type { Camada, Cena, Peca } from './cena.ts';
import { medidas, mestre } from './chamado.arte.ts';

const camada = (nome: string, z: number, mais: Partial<Camada> = {}): Camada => {
  const m = medidas[nome];
  return { nome, arquivo: `${nome}.webp`, z, area: m.area, esperado: { largura: m.largura, altura: m.altura, alfa: nome !== 'ceu' }, ...mais };
};
const move = (nome: string) => ({ movimento: `${nome}-mov.webp` });
/** as peças do Pedro respiram juntas; só o giro e o pano mudam */
const pedro = (nome: string, peca: Partial<Peca> = {}, mapa = nome): Camada =>
  camada(nome, 0, { ...move(mapa), peca: { pivo: [0.45, 0.45], giro: 0, fase: 0, sobe: 0.0022, pano: 0.003, ...peca } });
const cabeca = { pivo: [0.45, 0.3] as [number, number], giro: 0.5, pano: 0.0016 };

/** O chamado (Lc 5): Pedro no cais de Cafarnaum, depois de uma noite sem peixe. */
export const chamado: Cena = {
  id: 'chamado',
  mestre,
  foco: [0.5, 0.5],
  luz: { x: 0.2, y: 0.12, raio: 0.7, forca: 0.42 },
  lut: 'cor.cube',
  camadas: [
    camada('ceu', -14),
    camada('longe', -9, move('longe')),
    camada('barco', -5, { ...move('barco'), peca: { pivo: [0.85, 0.49], giro: 0.5, fase: 1.3, sobe: 0.0018, pano: 0 } }),
    camada('cais', -0.8, move('cais')),
    pedro('pedro-manto', { pano: 0.005 }),
    pedro('pedro-corpo', { pano: 0.0018 }),
    pedro('pedro-rede', { pano: 0.0026 }),
    pedro('pedro-bracos', { pivo: [0.45, 0.41], giro: 0.1 }),
    pedro('pedro-cabeca', cabeca),
    pedro('pedro-palpebras', { ...cabeca, pisca: true }),
    camada('frente', 1.6),
  ],
  particulas: { arquivo: 'poeira.webp', quantidade: 46, z: [-2, 2.4], tamanho: 1 },
  interacao: { x: 0.39, y: 0.585, rotulo: 'Olhar a rede vazia' },
  abertura: [
    { quem: 'Anjo', texto: 'Está vendo aquele homem? É Pedro. Passou a noite inteira no lago.' },
    { quem: 'Anjo', texto: 'Olhe o que ele tem nas mãos.' },
  ],
  resposta: [
    { quem: 'Pedro', texto: 'Nada. A noite toda, e nem um peixe.' },
    { quem: 'Anjo', texto: 'Daqui a pouco alguém vai pedir que ele lance a rede de novo. O que você faria no lugar dele?', graca: true },
  ],
};
