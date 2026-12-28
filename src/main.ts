import '@fontsource/alegreya/500.css';
import '@fontsource/alegreya/700.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import './estilo.css';
import { Jogo } from './jogo.ts';
import { Motor } from './motor.ts';
import { Som } from './som.ts';
import { Interface } from './ui.ts';

const tela = document.getElementById('jogo')!, canvas = document.getElementById('cena') as HTMLCanvasElement, raiz = document.getElementById('ui')!;
const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;

const motor = new Motor(canvas, reduzido), som = new Som(), ui = new Interface(raiz, motor, som, reduzido);
const jogo = new Jogo(motor, ui, som, (f) => tela.style.setProperty('--carga', String(f)));

new ResizeObserver(() => motor.redimensiona()).observe(tela);
tela.addEventListener('pointermove', (e) => {
  const r = tela.getBoundingClientRect();
  motor.mira(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
});
tela.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') motor.mira(0, 0); });

const laco = (agora: number) => { requestAnimationFrame(laco); motor.quadroNovo(agora); ui.segue(); };
requestAnimationFrame(laco);
void jogo.comeca();
