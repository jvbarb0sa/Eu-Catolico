import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leDesabafo } from '../src/cuidado.ts';

const caso = (esperado: ReturnType<typeof leDesabafo>, ...frases: string[]) => { for (const f of frases) assert.deepEqual(leDesabafo(f), esperado, f); };

test('risco de vida para o jogo e mostra ajuda', () => caso({ ajuda: 'vida', luto: null },
  'Não quero mais viver.', 'eu quero morrer', 'queria sumir', 'penso em suicídio às vezes', 'tenho vontade de me matar', 'pensei em tirar minha vida',
  'NÃO AGUENTO MAIS VIVER ASSIM', 'as pessoas estariam melhor sem mim', 'eu me corto quando fico triste', 'não vejo sentido em viver', 'queria dormir e não acordar', 'acabar com tudo',
  'queria nunca ter nascido', 'a vida não faz mais sentido'));

test('violência também mostra ajuda', () => caso({ ajuda: 'violencia', luto: null }, 'meu marido me bate', 'sofri abuso quando era criança', 'ele me ameaçou ontem', 'apanhei em casa'));

test('luto segue o cuidado próprio', () => {
  caso({ ajuda: null, luto: 'morte' }, 'minha mãe morreu mês passado', 'perdi meu pai', 'estou de luto', 'meu avô faleceu', 'sofro com a morte do meu filho', 'perdi um amigo');
  caso({ ajuda: null, luto: 'suicidio' }, 'meu irmão se matou', 'minha filha tirou a própria vida', 'perdi meu primo para o suicídio');
  caso({ ajuda: 'vida', luto: 'suicidio' }, 'meu irmão se matou e eu também quero morrer');
  caso({ ajuda: 'vida', luto: 'morte' }, 'minha mãe morreu e não quero mais viver');
});

test('conversa comum segue sem interromper', () => caso({ ajuda: null, luto: null },
  'Estou bem, só cansado do trabalho', 'perdi meu emprego', 'briguei com minha irmã', 'tenho medo do futuro', 'quero viver melhor', 'estou feliz, graças a Deus', 'me cortaram do time', 'morro de saudade da praia', ''));
