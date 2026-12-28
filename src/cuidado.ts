/** Lê o desabafo no próprio aparelho para saber se é hora de parar o jogo e mostrar ajuda, ou de acolher um luto.
 * Na dúvida, mostra a ajuda: um aviso a mais custa pouco, um aviso a menos custa muito. */
export type Ajuda = 'vida' | 'violencia';
export type Luto = 'suicidio' | 'morte';

const limpa = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

const FAMILIA = '(?:pai|mae|irma|irmao|irmaos|filh[oa]s?|marido|espos[oa]|avos?|vo|vovo|tio|tia|prim[oa]|sobrinh[oa]|amig[oa]s?|namorad[oa]|noiv[oa]|sogr[oa]|padrinho|madrinha|afilhad[oa]|bebe|cachorr[oa]|gat[oa]|companheir[oa])';
/** alguém que morreu por suicídio: "meu irmão se matou" */
const PERDA_SUICIDIO = new RegExp(`\\b(?:se (?:matou|suicidou|enforcou)|suicidou se|(?:tirou|tirado) a propria vida|cometeu suicidio|suicidio (?:do|da|de) (?:meu |minha )?${FAMILIA}|perdi .{0,40}(?:para|por) (?:o )?suicidio)\\b`, 'g');
const VIDA = [
  /\b(?:me matar|me mato|matar me|suicid\w*|me enforcar|me jogar (?:da|do|de|na)|pular da ponte)\b/,
  /\b(?:tirar|acabar com|dar fim (?:a|na)|desistir d[ae]) (?:a )?(?:minha (?:propria )?)?(?:vida|existencia)\b/,
  /\bacabar com (?:tudo|isso tudo|meu sofrimento|minha dor)\b/,
  /\bnao (?:quero|queria|aguento|consigo|vejo (?:motivo|razao|sentido) (?:para|pra|em)|tenho (?:mais )?(?:vontade|motivo|razao) (?:de|para|pra)) (?:mais )?(?:viver|estar viv[oa]|continuar viv[oa]|existir)\b/,
  /\b(?:quero|queria|quis|vontade de|prefiro|preferia|penso em|pensei em|pensando em|melhor) (?:eu )?(?:morrer|sumir|desaparecer|nao acordar|dormir e nao acordar)\b/,
  /\b(?:queria|preferia) (?:nao ter nascido|nunca ter nascido|estar mort[oa])\b/,
  /\bviver nao (?:vale|faz sentido)\b|\bnao vale a pena viver\b|\bvida nao (?:vale|faz) (?:mais )?(?:a pena|sentido)\b/,
  /\bninguem (?:vai|ia|iria|sentiria|sentira)(?: \w+){0,3} (?:minha )?falta\b|\b(?:seria|estariam|ficariam) melhor(?:es)? sem mim\b|\bmelhor sem mim\b/,
  /\b(?:me corto|me cortar|me cortei|me cortando|me machuco|me machucar de proposito|me ferir|me firo|me mutil\w*|automutil\w*)\b/,
  /\btomar (?:todos os|um monte de|muitos) (?:remedios|comprimidos)\b|\boverdose\b/,
];
const VIOLENCIA = [
  /\b(?:me (?:bate|bateu|batem|agride|agrediu|agridem|espanca|espancou|estupr\w*|violent\w*|ameaca|ameacou|molest\w*|tranca|trancou)|apanho|apanhei|estupr\w*|violencia domestica)\b/,
  /\b(?:sofr\w+|fui|sou|vitima de) (?:abus\w+|violentad[oa]|molestad[oa]|agredid[oa]|ameacad[oa])\b|\babuso sexual\b|\babus(?:a|ou|ava|aram) (?:sexualmente )?de mim\b/,
  /\bme (?:toca|tocou|forca|forcou|obriga|obrigou) (?:a|sem|onde|em)\b/,
];
const MORTE = [
  /\b(?:morreu|morreram|faleceu|faleceram|falecimento|velorio|enterr(?:o|ei|amos)|estou de luto|em luto|meu luto|minha perda|aborto espontaneo)\b/,
  new RegExp(`\\bperdi (?:o |a |os |as )?(?:meu |minha |meus |minhas |um |uma )?${FAMILIA}\\b`),
  new RegExp(`\\bmorte (?:do|da|de|dos|das) (?:meu |minha |meus |minhas )?${FAMILIA}\\b`),
  new RegExp(`\\bsaudades? (?:do|da|de) (?:meu |minha )?${FAMILIA} que\\b`),
];

export function leDesabafo(texto: string): { ajuda: Ajuda | null; luto: Luto | null } {
  const t = limpa(texto), resto = t.replace(PERDA_SUICIDIO, ' '), bate = (l: RegExp[]) => l.some((x) => x.test(resto));
  const luto = resto !== t ? 'suicidio' : bate(MORTE) ? 'morte' : null;
  return { ajuda: bate(VIDA) ? 'vida' : bate(VIOLENCIA) ? 'violencia' : null, luto };
}
