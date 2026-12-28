/** As 7 perguntas do anjo e a conta que leva a um personagem. Só regra e texto: nada de tela aqui. */
export type Genero = 'homem' | 'mulher';

export interface Resposta {
  /** o que o jogador lê: [homem, mulher] quando a palavra muda */
  texto: string | [string, string];
  /** como o anjo lembra a resposta depois: "você me contou que ..." */
  conta: string;
  homens: [string, string];
  mulheres: [string, string];
}
export interface Pergunta { texto: string; respostas: Resposta[] }

const r = (texto: Resposta['texto'], conta: string, h: string, m: string): Resposta =>
  ({ texto, conta, homens: h.split(', ') as [string, string], mulheres: m.split(', ') as [string, string] });

export const perguntas: Pergunta[] = [
  { texto: 'Quando as coisas apertam, o que você faz primeiro?', respostas: [
    r('Reajo na hora e penso depois', 'reage na hora e pensa depois', 'Pedro, Tiago', 'Judite, Samaritana'),
    r(['Fico quieto e observo', 'Fico quieta e observo'], 'fica em silêncio e observa', 'João, Tomé', 'Ester, Maria de Betânia'),
    r('Assumo tudo e cuido de todos', 'assume tudo e cuida de todos', 'José, Moisés', 'Marta, Débora'),
    r('Faço um plano e trabalho', 'faz um plano e trabalha', 'Mateus, Paulo', 'Lídia, Rute'),
    r('Preciso pôr para fora o que sinto', 'precisa pôr para fora o que sente', 'Davi, Jó', 'Ana, Maria Madalena'),
  ] },
  { texto: 'Do que você tem mais medo?', respostas: [
    r('De decepcionar quem confia em mim', 'tem medo de decepcionar quem confia em você', 'Pedro, Moisés', 'Marta, Débora'),
    r('De perder quem eu amo', 'tem medo de perder quem ama', 'João, Jó', 'Maria Madalena, Rute'),
    r(['De ser julgado e não compreendido', 'De ser julgada e não compreendida'], 'tem medo de que julguem sem compreender', 'Mateus, Davi', 'Samaritana, Maria de Betânia'),
    r('De apostar tudo e ter sido em vão', 'tem medo de apostar tudo e ter sido em vão', 'Tomé, Paulo', 'Ana, Lídia'),
    r('De não conseguir proteger os meus', 'tem medo de não conseguir proteger os seus', 'José, Tiago', 'Judite, Ester'),
  ] },
  { texto: 'O que mais pesa no seu coração hoje?', respostas: [
    r('Algo do meu passado', 'algo do passado ainda pesa', 'Pedro, Davi', 'Samaritana, Maria Madalena'),
    r('Uma perda ou uma dor sem explicação', 'uma dor sem explicação ainda pesa', 'Jó, João', 'Rute, Maria de Betânia'),
    r('Responsabilidade demais', 'carrega responsabilidade demais', 'José, Moisés', 'Marta, Débora'),
    r('Uma situação que não se resolve', 'vive uma situação que não se resolve', 'Tomé, Tiago', 'Ana, Judite'),
    r('Uma mudança que preciso fazer', 'precisa fazer uma mudança', 'Mateus, Paulo', 'Lídia, Ester'),
  ] },
  { texto: 'O que as pessoas mais elogiam em você?', respostas: [
    r('Coragem', 'as pessoas veem coragem em você', 'Davi, Tiago', 'Ester, Judite'),
    r('Lealdade', 'as pessoas veem lealdade em você', 'Pedro, João', 'Rute, Maria Madalena'),
    r('Inteligência para resolver', 'as pessoas confiam na sua inteligência', 'Mateus, Paulo', 'Débora, Lídia'),
    r('Sinceridade', 'as pessoas veem sinceridade em você', 'Tomé, Jó', 'Samaritana, Ana'),
    r('Calma e cuidado', 'as pessoas encontram calma e cuidado em você', 'José, Moisés', 'Marta, Maria de Betânia'),
  ] },
  { texto: 'Qual falha você reconhece em si?', respostas: [
    r('Falo ou ajo sem pensar', 'às vezes age antes de pensar', 'Pedro, Tiago', 'Samaritana, Judite'),
    r('Guardo tudo e não peço ajuda', 'guarda tudo e não pede ajuda', 'José, João', 'Ana, Maria de Betânia'),
    r(['Fico inseguro e preciso de garantias', 'Fico insegura e preciso de garantias'], 'sente insegurança e precisa de garantias', 'Moisés, Tomé', 'Ester, Maria Madalena'),
    r('Sou exigente e custo a ceder', 'é exigente e custa a ceder', 'Paulo, Jó', 'Marta, Débora'),
    r('Mergulho em algo e esqueço o resto', 'mergulha em algo e esquece o resto', 'Davi, Mateus', 'Lídia, Rute'),
  ] },
  { texto: 'O que mais aproxima você de Deus?', respostas: [
    r('Saber que posso recomeçar', 'se aproxima de Deus quando sabe que pode recomeçar', 'Pedro, Mateus', 'Maria Madalena, Lídia'),
    r('O silêncio e a oração', 'encontra Deus no silêncio e na oração', 'João, José', 'Maria de Betânia, Ana'),
    r('Cantar, agradecer e louvar', 'se aproxima de Deus cantando e agradecendo', 'Davi, Moisés', 'Débora, Judite'),
    r('Perguntar e tentar entender', 'se aproxima de Deus fazendo perguntas', 'Tomé, Jó', 'Samaritana, Ester'),
    r('Ajudar alguém', 'se aproxima de Deus quando ajuda alguém', 'Tiago, Paulo', 'Marta, Rute'),
  ] },
  { texto: 'Se Deus te pedisse algo difícil hoje, o que você diria?', respostas: [
    r('“Vou agora, mesmo sem saber como”', 'iria agora, mesmo sem saber como', 'Pedro, Davi', 'Rute, Judite'),
    r(['“Vou, mas não quero ir sozinho”', '“Vou, mas não quero ir sozinha”'], 'iria, se tivesse companhia', 'Moisés, Tiago', 'Ester, Maria Madalena'),
    r('“Primeiro me explica”', 'gosta de entender antes de dizer sim', 'Tomé, Jó', 'Samaritana, Marta'),
    r('“Faço, e ninguém precisa saber”', 'faria, sem ninguém precisar saber', 'José, João', 'Ana, Maria de Betânia'),
    r('“Largo tudo e vou até o fim”', 'largaria tudo e iria até o fim', 'Paulo, Mateus', 'Lídia, Débora'),
  ] },
];

export interface Personagem { nome: string; /** "de Pedro", "da Samaritana" */ de: string; com: string; lembra: string; passagens: string }
const p = (nome: string, lembra: string, passagens: string, artigo = ''): Personagem =>
  ({ nome, de: artigo ? `d${artigo} ${nome}` : `de ${nome}`, com: artigo ? `com ${artigo} ${nome}` : `com ${nome}`, lembra, passagens });

export const personagens: Record<string, Personagem> = Object.fromEntries([
  p('Pedro', 'Ele também prometeu, caiu e achou que tinha acabado.', 'Lc 5 · Mt 14 · Jo 21'),
  p('João', 'Ele também sentia muito e quase não falava. Quando os outros fugiram, ficou.', 'Jo 13 · Jo 19 a 21'),
  p('Tiago', 'Ele também tinha um fogo por dentro e precisou aprender para onde ele aponta.', 'Mc 3,17 · Lc 9,51-56 · Mc 10,35-45'),
  p('Tomé', 'Ele também precisou ver para crer. E não foi deixado para trás.', 'Jo 11,16 · Jo 20,24-29'),
  p('Mateus', 'Ele também tinha uma vida difícil de largar. Um dia ouviu um chamado e se levantou da mesa.', 'Mt 9,9-13'),
  p('Paulo', 'Ele também tinha pressa e certeza do caminho, até uma luz mudar o rumo.', 'At 9 · At 27'),
  p('José', 'Ele também cuidava de todos e quase nunca dizia o que pesava.', 'Mt 1 e 2'),
  p('Davi', 'Ele também foi corajoso, errou feio e voltou para Deus com o coração inteiro.', '1Sm 16 e 17 · 2Sm 12 · Sl 51 (50)'),
  p('Moisés', 'Ele também achava que não era capaz. Foi chamado mesmo assim.', 'Ex 3 e 4 · Ex 14 · Ex 17,8-13'),
  p('Jó', 'Ele também sofreu sem entender o porquê e disse a Deus tudo o que sentia.', 'Jó 1 e 2 · Jó 38 a 42'),
  p('Rute', 'Ela também precisou recomeçar e não largou a mão de quem amava.', 'Rt 1 a 4'),
  p('Ester', 'Ela também teve medo. E falou na hora certa.', 'Est 4 a 7'),
  p('Marta', 'Ela também fazia tudo por todos, até aprender a parar.', 'Lc 10,38-42 · Jo 11'),
  p('Maria de Betânia', 'Ela também sentia fundo, falava pouco e sabia escutar.', 'Lc 10,38-42 · Jo 12,1-8'),
  p('Maria Madalena', 'Ela também amava com força e não desistiu de procurar.', 'Lc 8,2 · Jo 20,1-18'),
  p('Samaritana', 'Ela também carregava feridas e evitava as pessoas, até uma conversa no poço.', 'Jo 4,4-42', 'a'),
  p('Ana', 'Ela também esperou por muito tempo e derramou a alma diante de Deus.', '1Sm 1 e 2'),
  p('Débora', 'Ela também carregava a confiança de muita gente.', 'Jz 4 e 5'),
  p('Judite', 'Ela também ficou firme quando todos desanimavam.', 'Jt 8 a 16'),
  p('Lídia', 'Ela também trabalhava sem parar, e um dia abriu o coração e a casa.', 'At 16,11-15.40'),
].map((x) => [x.nome, x]));

/** ordem do desempate: pergunta 3, depois 7, 5, 2, 1 e 4 */
const DESEMPATE = [2, 6, 4, 1, 0, 3];
const par = (g: Genero, q: number, i: number) => perguntas[q].respostas[i][g === 'homem' ? 'homens' : 'mulheres'];

/** quem venceu. Com mais de um nome, o empate continua e o jogador escolhe. */
export function vencedores(g: Genero, respostas: number[]): string[] {
  const pontos = placar(g, respostas), max = Math.max(...pontos.values());
  return desempata(g, respostas, [...pontos].filter(([, n]) => n === max).map(([nome]) => nome));
}

function desempata(g: Genero, respostas: number[], nomes: string[]) {
  for (const q of DESEMPATE) {
    const resta = nomes.filter((n) => par(g, q, respostas[q]).includes(n));
    if (resta.length) nomes = resta;
    if (nomes.length === 1) break;
  }
  return nomes;
}

function placar(g: Genero, respostas: number[]) {
  const pontos = new Map<string, number>();
  respostas.forEach((i, q) => par(g, q, i).forEach((n) => pontos.set(n, (pontos.get(n) ?? 0) + 1)));
  return pontos;
}

/** os outros dois personagens mais próximos de quem foi revelado */
export function proximos(g: Genero, respostas: number[], fora: string): string[] {
  const pontos = placar(g, respostas); pontos.delete(fora);
  const saida: string[] = [];
  while (saida.length < 2 && pontos.size) {
    const max = Math.max(...pontos.values());
    const [n] = desempata(g, respostas, [...pontos].filter(([, v]) => v === max).map(([nome]) => nome));
    saida.push(n); pontos.delete(n);
  }
  return saida;
}

/** as duas respostas que mais explicam o resultado, na voz do anjo */
export function motivos(g: Genero, respostas: number[], nome: string): string[] {
  return [4, 2, 6, 1, 0, 3, 5].filter((q) => par(g, q, respostas[q]).includes(nome)).slice(0, 2).map((q) => perguntas[q].respostas[respostas[q]].conta);
}

export function textoDaResposta(x: Resposta, g: Genero) { return typeof x.texto === 'string' ? x.texto : x.texto[g === 'homem' ? 0 : 1]; }
