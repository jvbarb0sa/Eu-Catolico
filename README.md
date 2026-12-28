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

## Licenças

- Arte: gerada localmente com FLUX.2 [klein] 4B (Apache 2.0) e recortada com `arte/recorte.py`.
- Sons: `game-sound-effects` (CC0 1.0).
- Fontes: Alegreya e Alegreya Sans (SIL OFL 1.1).
