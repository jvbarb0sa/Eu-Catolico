# Eu Católico

Jogo narrativo para celular, em pé (9:16). Uma pessoa conversa com um anjo, descobre com qual personagem da Bíblia sua história se parece e joga a jornada dele.

O que já dá para jogar:

1. **A estrada ao amanhecer:** o anjo pergunta nome, idade e gênero, escuta um desabafo e faz as 7 perguntas. O sol sobe um pouco a cada resposta. No fim ele diz com qual personagem a história se parece.
2. **O chamado (Lc 5):** Pedro no cais, com a rede vazia.

As cenas são feitas uma por vez, e a próxima só começa quando o visual da anterior é aprovado.

## Rodar

```bash
npm install
npm run dev
```

`npm test` confere as camadas, os tamanhos, o limite da paralaxe, a conta das 7 perguntas (as 78.125 combinações) e as frases que acionam a ajuda. `npm run build` gera `dist/`.

## Como é feito

- `src/jogo.ts`: a ordem da partida e as falas do anjo.
- `src/perfil.ts`: as 7 perguntas, os pontos, o desempate e os 20 personagens.
- `src/cuidado.ts`: percebe, no próprio aparelho, sinais de risco, violência ou luto no desabafo.
- `src/diario.ts`: guarda o que a pessoa contou só no aparelho. O botão "Apagar tudo o que contei" fica na pausa.
- `src/estrada.ts` e `src/chamado.ts`: as cenas em dados (camadas, profundidade, luz, som).
- `src/motor.ts` e `src/shaders.ts`: planos pintados em profundidade, sem luz nem material 3D. O shader só mexe na pintura: respiração, pano, água, brilho da luz principal, LUT, vinheta e trama.
- `src/ui.ts`: fala, escolhas, escrita, ajuda e pausa. `src/som.ts`: som ambiente de cada cena.
- `public/arte/<cena>/`: a arte. Os arquivos `-mov` são mapas de movimento (vermelho = água, verde = vento, azul = respiração).

Se faltar um arquivo de arte, a cena mostra uma placa cinza com o nome, o tamanho e se precisa de transparência. Nada é desenhado em código.

## Antes de publicar

- Um padre precisa revisar todas as falas.
- Alguém da área de prevenção do suicídio precisa revisar a tela de ajuda (`AJUDA` em `src/ui.ts`) e as frases de `src/cuidado.ts`. Nenhuma lista de frases pega todos os casos, por isso a pausa sempre tem "Preciso de ajuda agora".
- Falta decidir a idade mínima do público e a tradução da Bíblia. Até lá, o jogo mostra só a referência das passagens.

## Refazer a arte

Tudo roda na própria máquina, sem serviço pago. Os scripts pedem Python com `torch`, `diffusers`, `transformers`, `opencv-python` e `pymatting`.

1. `arte/pinta.py` pinta a cena e os fundos limpos. As pinturas prontas estão em `arte/<cena>/pinturas/`.
2. `arte/<cena>/camadas.py` separa a pintura em planos e nas peças do personagem, com as ferramentas de `arte/corte.py`:

```bash
python arte/estrada/camadas.py arte/estrada/pinturas public/arte/estrada src/estrada.arte.ts
python arte/chamado/camadas.py arte/chamado/pinturas public/arte/chamado src/chamado.arte.ts
```

3. `arte/lut.py` aproxima as cores da pintura das cores das referências e grava `cor.cube`.

## Licenças

- Arte: gerada localmente com FLUX.2 [klein] 4B (Apache 2.0) e recortada com `arte/recorte.py`.
- Sons: `game-sound-effects` (CC0 1.0).
- Fontes: Alegreya e Alegreya Sans (SIL OFL 1.1).
