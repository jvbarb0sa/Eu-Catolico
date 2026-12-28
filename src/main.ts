import '@fontsource/alegreya/500.css';
import '@fontsource/alegreya/700.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import './estilo.css';
import { chamado } from './chamado.ts';
import { Motor } from './motor.ts';
import { Som } from './som.ts';
import { Interface } from './ui.ts';

const jogo = document.getElementById('jogo')!, canvas = document.getElementById('cena') as HTMLCanvasElement, raiz = document.getElementById('ui')!;
const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;

const motor = new Motor(canvas, chamado, reduzido);
const ui = new Interface(raiz, chamado, motor, new Som(), reduzido);

new ResizeObserver(() => motor.redimensiona()).observe(jogo);
jogo.addEventListener('pointermove', (e) => {
  const r = jogo.getBoundingClientRect();
  motor.mira(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
});
jogo.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') motor.mira(0, 0); });

await motor.carregar((f) => jogo.style.setProperty('--carga', String(f)));
ui.avisaFaltas(motor.faltando);
jogo.classList.add('pronto');
ui.comeca();

const laco = (agora: number) => { requestAnimationFrame(laco); motor.quadroNovo(agora); ui.segue(); };
requestAnimationFrame(laco);
