import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import type { Cena } from '../src/cena.ts';
import { chamado } from '../src/chamado.ts';
import { estrada } from '../src/estrada.ts';
import { perguntas, personagens } from '../src/perfil.ts';

const cenas: Cena[] = [estrada, chamado];
const pasta = (c: Cena) => new URL(`../public/arte/${c.id}/`, import.meta.url);

/** largura, altura e alfa lidos do cabeçalho do WebP */
function webp(arq: URL) {
  const b = readFileSync(arq), tipo = b.toString('latin1', 12, 16);
  if (tipo === 'VP8X') return { largura: b.readUIntLE(24, 3) + 1, altura: b.readUIntLE(27, 3) + 1, alfa: (b[20] & 16) !== 0 };
  if (tipo === 'VP8L') { const n = b.readUInt32LE(21); return { largura: (n & 0x3fff) + 1, altura: ((n >> 14) & 0x3fff) + 1, alfa: (n >>> 28 & 1) === 1 }; }
  return { largura: b.readUInt16LE(26) & 0x3fff, altura: b.readUInt16LE(28) & 0x3fff, alfa: false };
}

for (const cena of cenas) {
  test(`${cena.id}: de 5 a 7 camadas pintadas, ordenadas do fundo para a frente`, () => {
    // as peças do boneco ficam no mesmo plano; as partículas são o último
    const n = new Set(cena.camadas.map((c) => c.z)).size + 1;
    assert.ok(n >= 5 && n <= 7, `${n} planos`);
    const z = cena.camadas.map((c) => c.z);
    assert.deepEqual(z, [...z].sort((a, b) => a - b));
  });

  test(`${cena.id}: toda arte existe, com o tamanho e a transparência combinados`, () => {
    const p = pasta(cena);
    for (const c of cena.camadas) {
      assert.ok(existsSync(new URL(c.arquivo, p)), `falta ${c.arquivo}`);
      assert.deepEqual(webp(new URL(c.arquivo, p)), c.esperado, c.arquivo);
      if (c.movimento) assert.ok(existsSync(new URL(c.movimento, p)), `falta ${c.movimento}`);
    }
    for (const a of [cena.lut, cena.particulas.arquivo]) assert.ok(existsSync(new URL(a, p)), `falta ${a}`);
    for (const n of [...Object.keys(cena.som.lacos), ...Object.keys(cena.som.soltos)]) assert.ok(existsSync(new URL(`../public/som/${n}.mp3`, import.meta.url)), `falta som ${n}`);
  });

  test(`${cena.id}: paralaxe abaixo de 4% da largura da tela`, () => {
    const p = Number(/PARALAXE = ([\d.]+)/.exec(readFileSync(new URL('../src/motor.ts', import.meta.url), 'utf8'))![1]);
    assert.ok(p < 0.04, String(p));
    // o plano da frente anda no sentido contrário e também respeita o limite
    const zs = cena.camadas.map((c) => c.z), longe = Math.max(...zs.map(Math.abs)), perto = Math.max(...zs);
    assert.ok((p * (10 + longe) / longe) * (10 / (10 - perto) - 1) < 0.04);
  });
}

test('Jesus não fala nem é jogável, e nada diz "você é"', () => {
  for (const f of [...chamado.abertura, ...chamado.resposta]) assert.ok(['Anjo', 'Pedro'].includes(f.quem));
  assert.ok(!Object.keys(personagens).some((n) => ['Jesus', 'Maria'].includes(n)));
  const textos = ['jogo', 'chamado', 'perfil', 'ui'].map((a) => readFileSync(new URL(`../src/${a}.ts`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')).join('\n');
  assert.doesNotMatch(textos, /você é/i);
});

test('o anjo não tem sexo: nenhuma fala dele usa palavra marcada', () => {
  const jogo = readFileSync(new URL('../src/jogo.ts', import.meta.url), 'utf8');
  for (const [, fala] of jogo.matchAll(/anjo\(([`'][^`']*[`'])/g)) assert.doesNotMatch(fala, /\b(obrigad[oa]|estou (?:pront|content|fel)\w*[oa])\b/i);
  assert.equal(perguntas.length, 7);
});
