/** Descrição de uma cena 2.5D: só dados. Nenhuma arte é desenhada em código. */
export interface Camada {
  nome: string;
  /** arquivo dentro de public/arte/<cena>/ */
  arquivo: string;
  /** profundidade: 0 é o plano do personagem, negativo é mais longe da câmera */
  z: number;
  /** recorte da arte mestre ocupado pela camada, em 0..1 (x, y a partir do topo, largura, altura) */
  area?: [number, number, number, number];
  /** canais do mapa de movimento: R água, G balanço ao vento, B respiração */
  movimento?: string;
  /** peça do personagem */
  peca?: Peca;
  /** tamanho e transparência esperados, usados no aviso de arquivo em falta */
  esperado: { largura: number; altura: number; alfa: boolean };
}

export interface Peca {
  /** ponto de giro em 0..1 da arte mestre */
  pivo: [number, number];
  /** amplitude do giro, em graus */
  giro: number;
  /** defasagem da respiração, em radianos */
  fase: number;
  /** quanto o peito levanta, em fração da altura da arte */
  sobe: number;
  /** quanto a borda livre balança, em fração da largura da arte */
  pano: number;
  /** pálpebras: só aparecem ao piscar */
  pisca?: boolean;
}

export interface Fala {
  quem: string;
  texto: string;
  /** a luz dourada cresce nesta fala */
  graca?: boolean;
}

export interface Cena {
  id: string;
  /** tamanho da arte mestre, em pixels */
  mestre: { largura: number; altura: number };
  /** ponto da arte (0..1) que nunca pode sair da tela */
  foco: [number, number];
  /** luz principal, em 0..1 da arte mestre: só ela gera brilho */
  luz: { x: number; y: number; raio: number; forca: number };
  lut: string;
  camadas: Camada[];
  particulas: { arquivo: string; quantidade: number; z: [number, number]; tamanho: number };
  interacao: { x: number; y: number; rotulo: string };
  abertura: Fala[];
  resposta: Fala[];
}
