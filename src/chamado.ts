import type { Camada, CenaDeOlhar, Peca } from './cena.ts';
import { medidas, mestre } from './chamado.arte.ts';

const camada = (nome: string, z: number, mais: Partial<Camada> = {}): Camada => {
  const m = medidas[nome];
  return { nome, arquivo: `${nome}.webp`, z, area: m.area, esperado: { largura: m.largura, altura: m.altura, alfa: nome !== 'ceu' }, ...mais };
};
const move = (nome: string) => ({ movimento: `${nome}-mov.webp` });
/** ponto medido no estudo do Pedro, levado ao enquadramento final, mais aberto (os números de arte/chamado/camadas.py) */
const ponto = (u: number, v: number): [number, number] => [u * 0.84, v * 0.84 + 0.0747];
/** as peças do Pedro respiram juntas; só o giro e o pano mudam */
const pedro = (nome: string, peca: Partial<Peca> = {}, mapa = nome): Camada =>
  camada(nome, 0, { ...move(mapa), peca: { pivo: ponto(0.45, 0.45), giro: 0, fase: 0, sobe: 0.0019, pano: 0.003, ...peca } });
const cabeca = { pivo: ponto(0.45, 0.3), giro: 0.5, pano: 0.0016 };

/** O chamado (Lc 5): Pedro no cais de Cafarnaum, depois de uma noite sem peixe. */
export const chamado: CenaDeOlhar = {
  id: 'chamado',
  descricao: 'Pedro no cais de Cafarnaum, ao sol da manhã, com a rede vazia nas mãos',
  mestre,
  foco: [0.48, 0.5],
  luz: { x: 0.24, y: 0.3, raio: 0.6, forca: 0.36 },
  lut: 'cor.cube',
  camadas: [
    camada('ceu', -14),
    camada('longe', -9, move('longe')),
    camada('barco', -5, { ...move('barco'), peca: { pivo: ponto(0.85, 0.49), giro: 0.5, fase: 1.3, sobe: 0.0018, pano: 0 } }),
    camada('cais', -0.8, move('cais')),
    pedro('pedro-manto', { pano: 0.005 }),
    pedro('pedro-corpo', { pano: 0.0018 }),
    pedro('pedro-rede', { pano: 0.0026 }),
    pedro('pedro-bracos', { pivo: ponto(0.45, 0.41), giro: 0.1 }),
    pedro('pedro-cabeca', cabeca),
    pedro('pedro-palpebras', { ...cabeca, pisca: true }),
    camada('frente', 1.6),
  ],
  particulas: { arquivo: 'poeira.webp', quantidade: 46, z: [-2, 2.4], tamanho: 1 },
  som: { lacos: { agua: 0.16, vento: 0.1 }, soltos: { onda1: 0.2, onda2: 0.2, gaivota1: 0.09 }, cada: [4, 9] },
  interacao: { x: 0.33, y: 0.566, rotulo: 'Olhar a rede vazia' },
  abertura: [
    { quem: 'Anjo', texto: 'Está vendo aquele homem? É Pedro. Passou a noite inteira no lago.' },
    { quem: 'Anjo', texto: 'Olhe o que ele tem nas mãos.' },
  ],
  resposta: [
    { quem: 'Pedro', texto: 'Nada. A noite toda, e nem um peixe.' },
    { quem: 'Anjo', texto: 'Daqui a pouco alguém vai pedir que ele lance a rede de novo. O que você faria no lugar dele?', graca: true },
  ],
};
