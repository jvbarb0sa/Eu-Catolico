# Eu Católico

Jogo narrativo para celular, em pé (9:16). Uma pessoa conversa com um anjo, descobre com qual personagem da Bíblia sua história se parece e joga a jornada dele.

Esta versão tem **uma cena só**, "O chamado" (Lc 5), para aprovar o visual antes de fazer as outras.

## Rodar

```bash
npm install
npm run dev
```

`npm test` confere as camadas, os tamanhos e o limite da paralaxe. `npm run build` gera `dist/`.

## Como a cena é feita

- `src/chamado.ts`: a cena em dados (camadas, profundidade, falas, ponto de toque).
- `src/motor.ts` e `src/shaders.ts`: planos pintados em profundidade, sem luz nem material 3D. O shader só mexe na pintura: respiração, pano, água, brilho da luz principal, LUT, vinheta e trama.
- `src/ui.ts`: pausa, losango e diálogo. `src/som.ts`: som ambiente.
- `public/arte/chamado/`: a arte. Os arquivos `-mov` são mapas de movimento (vermelho = água, verde = vento, azul = respiração).

Se faltar um arquivo de arte, a cena mostra uma placa cinza com o nome, o tamanho e se precisa de transparência. Nada é desenhado em código.

## Refazer a arte

Tudo roda na própria máquina, sem serviço pago. Os scripts pedem Python com `torch`, `diffusers`, `transformers`, `opencv-python` e `pymatting`.

1. `arte/pinta.py` pinta a cena e os fundos limpos. As pinturas prontas estão em `arte/chamado/pinturas/`.
2. `arte/chamado/camadas.py` separa a pintura em planos e nas peças do Pedro:

```bash
python arte/chamado/camadas.py arte/chamado/pinturas public/arte/chamado src/chamado.arte.ts
```

3. `arte/lut.py` aproxima as cores da pintura das cores das referências e grava `cor.cube`.

## Licenças

- Arte: gerada localmente com FLUX.2 [klein] 4B (Apache 2.0) e recortada com `arte/recorte.py`.
- Sons: `game-sound-effects` (CC0 1.0).
- Fontes: Alegreya e Alegreya Sans (SIL OFL 1.1).
