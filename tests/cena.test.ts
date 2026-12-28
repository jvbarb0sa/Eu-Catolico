import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { chamado } from '../src/chamado.ts';

const pasta = new URL(`../public/arte/${chamado.id}/`, import.meta.url);

/** largura, altura e alfa lidos do cabeçalho do WebP */
function webp(arq: string) {
  const b = readFileSync(new URL(arq, pasta)), tipo = b.toString('latin1', 12, 16);
  if (tipo === 'VP8X') return { largura: b.readUIntLE(24, 3) + 1, altura: b.readUIntLE(27, 3) + 1, alfa: (b[20] & 16) !== 0 };
  if (tipo === 'VP8L') { const n = b.readUInt32LE(21); return { largura: (n & 0x3fff) + 1, altura: ((n >> 14) & 0x3fff) + 1, alfa: (n >>> 28 & 1) === 1 }; }
  return { largura: b.readUInt16LE(26) & 0x3fff, altura: b.readUInt16LE(28) & 0x3fff, alfa: false };
}

test('a cena tem de 5 a 7 camadas pintadas, ordenadas do fundo para a frente', () => {
  // as peças do boneco ficam no mesmo plano; as partículas são o último
  const n = new Set(chamado.camadas.map((c) => c.z)).size + 1;
  assert.ok(n >= 5 && n <= 7, `${n} planos`);
  const z = chamado.camadas.map((c) => c.z);
  assert.deepEqual(z, [...z].sort((a, b) => a - b));
});

test('toda arte existe, com o tamanho e a transparência combinados', () => {
  for (const c of chamado.camadas) {
    assert.ok(existsSync(new URL(c.arquivo, pasta)), `falta ${c.arquivo}`);
    assert.deepEqual(webp(c.arquivo), c.esperado, c.arquivo);
    if (c.movimento) assert.ok(existsSync(new URL(c.movimento, pasta)), `falta ${c.movimento}`);
  }
  for (const a of [chamado.lut, chamado.particulas.arquivo]) assert.ok(existsSync(new URL(a, pasta)), `falta ${a}`);
});

test('paralaxe abaixo de 4% da largura da tela', () => {
  const p = Number(/PARALAXE = ([\d.]+)/.exec(readFileSync(new URL('../src/motor.ts', import.meta.url), 'utf8'))![1]);
  assert.ok(p < 0.04, String(p));
  // o plano da frente anda no sentido contrário e também respeita o limite
  const zs = chamado.camadas.map((c) => c.z), longe = Math.max(...zs.map(Math.abs)), perto = Math.max(...zs);
  assert.ok((p * (10 + longe) / longe) * (10 / (10 - perto) - 1) < 0.04);
});

test('Jesus não fala nem é jogável nesta cena, e nenhuma fala diz "você é"', () => {
  for (const f of [...chamado.abertura, ...chamado.resposta]) {
    assert.ok(['Anjo', 'Pedro'].includes(f.quem));
    assert.doesNotMatch(f.texto, /você é/i);
  }
});
