import type { Cena, CenaDeOlhar, Fala } from './cena.ts';
import { chamado } from './chamado.ts';
import { leDesabafo } from './cuidado.ts';
import { apagaTudo, guarda, leDiario, type Idade } from './diario.ts';
import { estrada } from './estrada.ts';
import type { Motor } from './motor.ts';
import { motivos, perguntas, personagens, proximos, textoDaResposta, vencedores } from './perfil.ts';
import type { Som } from './som.ts';
import type { Interface } from './ui.ts';

const anjo = (texto: string, mais: Partial<Fala> = {}): Fala => ({ quem: 'Anjo', texto, ...mais });

/** A ordem da partida: abertura, conversa, revelação e a jornada. */
export class Jogo {
  private d = leDiario();
  private aberta?: Cena;
  /** cada recomeço troca o número; a história antiga para na próxima fala */
  private vez = 0;

  constructor(private motor: Motor, private ui: Interface, private som: Som, private progresso: (f: number) => void) {
    ui.aoRecomecar = () => { void this.comeca(); };
    ui.aoApagar = () => { apagaTudo(); this.d = { respostas: [] }; void this.comeca(); };
  }

  async comeca() {
    const vez = ++this.vez, vale = () => vez === this.vez;
    this.disse = false;
    this.ui.some();
    await this.abre(estrada);
    for (const parte of [this.abertura, this.conversa, this.revelacao]) { if (!vale()) return; await parte.call(this, vale); }
  }

  /** escurece, troca a pintura e clareia */
  private async abre(cena: Cena) {
    if (this.aberta !== cena) {
      this.ui.tela(false);
      if (this.aberta) await new Promise((r) => setTimeout(r, 900));
      this.aberta = cena;
      await this.motor.carregar(cena, this.progresso);
      if (this.motor.faltando.length) console.warn(`Arte em falta em public/arte/${cena.id}:\n${this.motor.faltando.join('\n')}`);
    }
    this.som.ambiente(cena.som); this.motor.recomeca(); this.motor.dia = cena.amanhece ? this.sol() : 1;
    this.ui.tela(true);
    await new Promise((r) => setTimeout(r, 700));
  }

  /** o sol sobe um pouco a cada resposta: é o único marcador de progresso */
  private sol() { return 0.12 + (this.d.respostas.length / perguntas.length) * 0.7; }
  private salva() { guarda(this.d); this.ui.menor = this.d.idade === 'menor'; }

  private async abertura(vale: () => boolean) {
    const { d, ui } = this; this.salva();
    if (d.nome && d.idade && d.genero) {
      const de_novo = await ui.escolhe(anjo(`${d.nome}, que bom ver você na estrada outra vez.`), [{ rotulo: 'Continuar de onde parei', valor: false, cheia: true }, { rotulo: 'Começar uma conversa nova', valor: true }]);
      if (vale() && de_novo) { this.d = { nome: d.nome, idade: d.idade, genero: d.genero, respostas: [] }; this.salva(); this.motor.dia = this.sol(); }
      return;
    }
    await ui.diz(anjo('Paz para você. Ainda está escuro, mas o sol já vem.')); if (!vale()) return;
    const nome = await ui.escreve(anjo('Como você se chama?'), { rotulo: 'Seu nome', envia: 'Pronto', maximo: 24 }); if (!vale()) return;
    d.nome = nome!;
    d.idade = await ui.escolhe<Idade>(anjo(`${d.nome}, quantos anos você tem?`), [{ rotulo: 'Até 17', valor: 'menor' }, { rotulo: '18 a 29', valor: '18a29' }, { rotulo: '30 a 49', valor: '30a49' }, { rotulo: '50 ou mais', valor: '50mais' }]); if (!vale()) return;
    d.genero = await ui.escolhe(anjo('Homem ou mulher?'), [{ rotulo: 'Homem', valor: 'homem' as const }, { rotulo: 'Mulher', valor: 'mulher' as const }]); if (!vale()) return;
    this.salva();
    if (await ui.escolhe(anjo('Vamos andando?'), [{ rotulo: 'E você, como se chama?', valor: true }, { rotulo: 'Vamos', valor: false, cheia: true }]) && vale())
      await ui.diz(anjo('Meu nome não importa. Eu vim caminhar com você.'));
  }

  private async conversa(vale: () => boolean) {
    const { ui, motor } = this, d = this.d;
    motor.escuta = true; // as asas quase somem até a revelação
    if (d.desabafo === undefined) {
      const t = await ui.escreve(anjo('Que bom que você veio. Antes de caminhar, me conta como você está?'), { rotulo: 'Escreva como quiser', envia: 'Contar', pula: 'Agora não', longo: true, nota: 'Fica só neste aparelho. Você pode apagar na pausa.', maximo: 1200 });
      if (!vale()) return;
      d.desabafo = t ?? ''; this.salva();
      if (t) await this.acolhe(t, vale); else await ui.diz(anjo('Tudo bem. Quando quiser falar, eu escuto.'));
      if (!vale()) return;
    }
    while (d.respostas.length < perguntas.length) {
      const q = d.respostas.length, p = perguntas[q];
      if (q === 3 && !this.disse) { this.disse = true; await ui.diz(anjo('Guardo isso com cuidado. Olhe, o sol está nascendo.')); if (!vale()) return; }
      const r = await ui.escolhe({ quem: '', texto: p.texto }, p.respostas.map((x, valor) => ({ rotulo: textoDaResposta(x, d.genero!), valor })), q ? -1 : undefined);
      if (!vale()) return;
      if (r < 0) d.respostas.pop(); else d.respostas.push(r);
      this.salva(); motor.dia = this.sol();
    }
  }
  private disse = false;

  /** risco vem antes de qualquer outra coisa; depois, o luto */
  private async acolhe(texto: string, vale: () => boolean) {
    const { ui } = this, { ajuda, luto } = leDesabafo(texto);
    if (ajuda) { await ui.ajuda(ajuda); if (!vale()) return; await ui.diz(anjo('Eu continuo aqui. Vamos sem pressa, só até onde você quiser.')); if (!vale()) return; }
    if (!luto) { if (!ajuda) await ui.diz(anjo('Eu ouvi você. Não precisa ter tudo resolvido para caminhar.')); return; }
    const nome = await ui.escreve(anjo('Que dor grande. Como se chama quem partiu?'), { rotulo: 'O nome', envia: 'Contar', pula: 'Prefiro não dizer', maximo: 24 }); if (!vale()) return;
    if (nome) { this.d.partiu = nome; this.salva(); }
    if (luto === 'suicidio') {
      await ui.diz(anjo(`Deus conhece o coração de ${nome ?? 'quem partiu'} até onde ninguém mais vê. Ninguém precisa perder a esperança na misericórdia dele.`, { fonte: 'Catecismo, 2282 e 2283' })); if (!vale()) return;
      await ui.diz(anjo('E se a dor apertar, não fique só com ela. O CVV atende no 188, de graça, a qualquer hora.')); if (!vale()) return;
    }
    const reza = await ui.escolhe(anjo(`Quer rezar por ${nome ?? 'essa pessoa'} comigo?`), [{ rotulo: 'Quero rezar', valor: true, cheia: true }, { rotulo: 'Agora não', valor: false }]); if (!vale()) return;
    if (reza) await ui.diz(anjo(`Senhor, entrego ${nome ?? 'essa pessoa'} à tua misericórdia. Fica comigo na saudade. Amém.`, { graca: true }));
    else await ui.diz(anjo('Tudo bem. A oração pode esperar por você.'));
  }

  private async revelacao(vale: () => boolean): Promise<void> {
    const { ui, motor } = this, d = this.d, g = d.genero!, ele = g === 'homem' ? 'ele' : 'ela';
    motor.dia = 1; motor.escuta = false;
    let nome = d.escolhido;
    if (!nome) {
      const v = vencedores(g, d.respostas); if (v.length === 1) nome = v[0];
      else { nome = await ui.escolhe(anjo('Sua história lembra a de mais de uma pessoa. Quem você quer conhecer primeiro?'), v.slice(0, 4).map((n) => ({ rotulo: n, valor: n }))); if (!vale()) return; }
    }
    const achado = nome;
    for (;;) {
      const p = personagens[nome], [m1, m2] = motivos(g, d.respostas, nome);
      const conta = m1 ? `${d.nome}, você me contou que ${m1}${m2 ? ` e que ${m2}` : ''}.` : `${d.nome}, há outro caminho perto do seu.`;
      await ui.diz(anjo(conta)); if (!vale()) return;
      const vai = await ui.escolhe(anjo(`Sua história me lembra a ${p.de}. ${p.lembra} Quer caminhar com ${ele}?`, { fonte: p.passagens, graca: true }), [{ rotulo: `Caminhar ${p.com}`, valor: true, cheia: true }, { rotulo: g === 'homem' ? 'Ver outros dois' : 'Ver outras duas', valor: false }]);
      if (!vale()) return;
      if (vai) break;
      const outros = proximos(g, d.respostas, achado).map((n) => (n === nome ? achado : n));
      nome = await ui.escolhe(anjo(g === 'homem' ? 'Estes dois também têm um caminho perto do seu.' : 'Estas duas também têm um caminho perto do seu.'), [...outros.map((n) => ({ rotulo: n, valor: n })), { rotulo: `Voltar ${personagens[nome].com.replace(/^com /, 'para ')}`, valor: nome }]);
      if (!vale()) return;
    }
    d.escolhido = nome; this.salva();
    if (nome !== 'Pedro') {
      const p = personagens[nome];
      const ver = await ui.escolhe(anjo(`O caminho ${p.de} ainda está sendo pintado. Enquanto isso, quer conhecer Pedro?`), [{ rotulo: 'Conhecer Pedro', valor: true, cheia: true }, { rotulo: 'Escolher outro caminho', valor: false }]);
      if (!vale()) return;
      if (!ver) { d.escolhido = undefined; this.salva(); return this.revelacao(vale); }
    }
    await this.observa(chamado, vale);
  }

  /** cena de olhar: falas, um toque na pintura e mais falas */
  private async observa(cena: CenaDeOlhar, vale: () => boolean) {
    this.ui.some(); await this.abre(cena); if (!vale()) return;
    for (const f of cena.abertura) { await this.ui.diz(f); if (!vale()) return; }
    for (let vista = false; ; vista = true) {
      await this.ui.espera(cena, vista); if (!vale()) return;
      this.som.toca('rede', 0.7);
      for (const f of cena.resposta) { await this.ui.diz(f); if (!vale()) return; }
    }
  }
}
