import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motivos, perguntas, personagens, proximos, vencedores, type Genero } from '../src/perfil.ts';

const todas = function* () { for (let n = 0; n < 5 ** 7; n++) yield Array.from({ length: 7 }, (_, q) => Math.floor(n / 5 ** q) % 5); };

test('cada personagem aparece 7 vezes nas respostas e tem ficha', () => {
  for (const lado of ['homens', 'mulheres'] as const) {
    const n = new Map<string, number>();
    for (const p of perguntas) for (const r of p.respostas) for (const x of r[lado]) n.set(x, (n.get(x) ?? 0) + 1);
    assert.equal(n.size, 10);
    for (const [nome, v] of n) { assert.equal(v, 7, nome); assert.ok(personagens[nome], nome); }
  }
});

test('equilíbrio do documento: homens de 9,1% a 10,3%, mulheres de 9,0% a 10,2%', () => {
  for (const [g, min, max] of [['homem', 9.05, 10.35], ['mulher', 8.95, 10.25]] as [Genero, number, number][]) {
    const n = new Map<string, number>(); let empates = 0;
    for (const r of todas()) { const v = vencedores(g, r); if (v.length > 1) empates++; for (const x of v) n.set(x, (n.get(x) ?? 0) + 1 / v.length); }
    const pct = [...n].map(([k, v]) => [k, (v / 5 ** 7) * 100] as const).sort((a, b) => a[1] - b[1]);
    assert.ok(pct[0][1] >= min && pct.at(-1)![1] <= max, `${g}: ${pct.map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ')}; empates ${empates}`);
  }
});

test('sempre há dois motivos e dois outros personagens próximos', () => {
  let i = 0;
  for (const r of todas()) {
    if (i++ % 37) continue;
    for (const g of ['homem', 'mulher'] as Genero[]) {
      const [v] = vencedores(g, r), outros = proximos(g, r, v);
      assert.equal(outros.length, 2); assert.ok(!outros.includes(v)); assert.equal(motivos(g, r, v).length, 2);
    }
  }
});
