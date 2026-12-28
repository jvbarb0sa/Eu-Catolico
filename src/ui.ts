import type { CenaDeOlhar, Fala } from './cena.ts';
import type { Ajuda } from './cuidado.ts';
import type { Motor } from './motor.ts';
import type { Som } from './som.ts';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe: string, texto = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); e.className = classe; if (texto) e.textContent = texto; return e;
}

/** Texto fixo. Precisa de revisão antes de publicar: padre e alguém da área de prevenção do suicídio. */
const AJUDA: Record<Ajuda, { titulo: string; texto: string; menor: string; numeros: { numero: string; nome: string; sobre: string }[] }> = {
  vida: {
    titulo: 'Vamos parar um pouco',
    texto: 'O que você contou é sério, e você não precisa carregar isso sem ninguém por perto. Ligue agora. Do outro lado tem gente pronta para ouvir. Depois, chame uma pessoa de confiança para ficar com você.',
    menor: 'O que você contou é sério, e você não precisa carregar isso sem ninguém por perto. Ligue agora. Do outro lado tem gente pronta para ouvir. Depois, conte para um adulto de confiança e peça que fique com você.',
    numeros: [
      { numero: '188', nome: 'CVV', sobre: 'Apoio emocional. Grátis, 24 horas' },
      { numero: '192', nome: 'SAMU', sobre: 'Se há perigo de vida agora' },
    ],
  },
  violencia: {
    titulo: 'Vamos parar um pouco',
    texto: 'O que você contou é sério, e a culpa não é sua. Existe ajuda. Fale também com alguém de confiança.',
    menor: 'O que você contou é sério, e a culpa não é sua. Existe ajuda. Conte também para um adulto de confiança.',
    numeros: [
      { numero: '190', nome: 'Polícia', sobre: 'Se há perigo agora' },
      { numero: '180', nome: 'Central da Mulher', sobre: 'Violência contra a mulher. Grátis, 24 horas' },
      { numero: '100', nome: 'Disque 100', sobre: 'Crianças, idosos e qualquer pessoa. Grátis, 24 horas' },
      { numero: '188', nome: 'CVV', sobre: 'Apoio emocional. Grátis, 24 horas' },
    ],
  },
};

export interface Opcao<T> { rotulo: string; valor: T; cheia?: boolean }

/** Peças da tela: fala, escolha, escrita, ajuda e pausa. Quem decide a ordem é a história, em jogo.ts. */
export class Interface {
  private pausa = el('button', 'pausa');
  private marca = el('button', 'marca');
  private painel = el('div', 'painel');
  private caixa = el('button', 'fala');
  private quem = el('span', 'quem');
  private texto = el('span', 'texto');
  private fonte = el('span', 'fonte');
  private volta = el('button', 'volta');
  private respostas = el('div', 'respostas');
  private menu = el('div', 'menu');
  private socorro = el('div', 'menu socorro');
  private bSom = el('button', 'opcao');
  private bMov = el('button', 'opcao');
  private bApaga = el('button', 'opcao');
  private olhar?: CenaDeOlhar;
  private toque: () => void = () => {};
  private desde = 0;
  menor = false;
  aoApagar: () => void = () => {};
  aoRecomecar: () => void = () => {};

  constructor(private raiz: HTMLElement, private motor: Motor, private som: Som, private reduzido: boolean) {
    this.pausa.setAttribute('aria-label', 'Pausar'); this.pausa.append(el('i', ''), el('i', ''));
    this.marca.append(el('i', '')); this.marca.hidden = true;
    this.volta.setAttribute('aria-label', 'Voltar à pergunta anterior'); this.volta.append(el('i', '')); this.volta.hidden = true;
    this.caixa.append(this.quem, this.texto, this.fonte, el('i', 'segue')); this.caixa.setAttribute('aria-live', 'polite');
    this.painel.append(this.caixa, this.volta, this.respostas); this.painel.hidden = true;
    this.socorro.hidden = true; this.socorro.setAttribute('role', 'dialog'); this.socorro.setAttribute('aria-label', 'Ajuda');
    this.montaMenu();
    raiz.append(this.marca, this.painel, this.pausa, this.menu, this.socorro);

    // resposta visual já no toque (pointerdown), sem esperar o clique
    raiz.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest('button, a'); void this.som.acorda();
      if (!b || b.classList.contains('quieta')) return;
      b.classList.add('tocado'); this.som.toca('toque', 0.35); navigator.vibrate?.(8);
      setTimeout(() => b.classList.remove('tocado'), 180);
    });
    this.pausa.onclick = () => this.pausar(true);
    this.caixa.onclick = () => this.toque();
    this.marca.onclick = () => { this.marca.hidden = true; this.toque(); };
    addEventListener('keydown', (e) => { if (e.key === 'Escape') this.pausar(!!this.menu.hidden); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pausar(true); });
    // o teclado do celular não pode cobrir a caixa de escrever
    const vv = window.visualViewport;
    const sobe = () => raiz.style.setProperty('--teclado', `${vv ? Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) : 0}px`);
    vv?.addEventListener('resize', sobe); vv?.addEventListener('scroll', sobe);
  }

  private montaMenu() {
    this.menu.hidden = true; this.menu.setAttribute('role', 'dialog'); this.menu.setAttribute('aria-label', 'Pausa');
    const volta = el('button', 'opcao cheia', 'Continuar'), de_novo = el('button', 'opcao', 'Voltar ao começo'), ajuda = el('button', 'opcao', 'Preciso de ajuda agora');
    volta.onclick = () => this.pausar(false);
    de_novo.onclick = () => { this.pausar(false); this.aoRecomecar(); };
    ajuda.onclick = () => { this.menu.hidden = true; void this.ajuda('vida', true).then(() => this.pausar(false, true)); };
    this.bSom.onclick = () => { this.som.liga(!this.som.ligado); this.rotulos(); };
    this.bMov.onclick = () => { this.reduzido = !this.reduzido; this.motor.reduz(this.reduzido); this.rotulos(); };
    this.bApaga.onclick = () => {
      if (!this.bApaga.classList.contains('certeza')) { this.bApaga.classList.add('certeza'); this.bApaga.textContent = 'Toque de novo para apagar'; return; }
      this.pausar(false); this.aoApagar();
    };
    const grupo = el('div', 'grupo'); grupo.append(el('h2', '', 'Pausa'), volta, this.bSom, this.bMov, de_novo, this.bApaga, ajuda);
    this.menu.append(grupo); this.rotulos();
  }

  private rotulos() {
    this.bSom.textContent = this.som.ligado ? 'Desligar o som' : 'Ligar o som';
    this.bMov.textContent = this.reduzido ? 'Ligar o movimento' : 'Reduzir o movimento';
    this.bApaga.classList.remove('certeza'); this.bApaga.textContent = 'Apagar tudo o que contei';
  }

  private pausar(v: boolean, forca = false) {
    if (!this.socorro.hidden || (v === !this.menu.hidden && !forca)) return;
    this.menu.hidden = !v; this.motor.pausado = v; this.som.dorme(v); this.rotulos();
    if (v) (document.activeElement as HTMLElement | null)?.blur();
    (v ? this.menu.querySelector<HTMLElement>('.cheia')! : this.pausa).focus({ preventScroll: true });
  }

  /** o jogo para e só volta quando a pessoa quiser */
  ajuda(tipo: Ajuda, pedida = false): Promise<void> {
    const a = AJUDA[tipo], grupo = el('div', 'grupo');
    this.motor.pausado = true; this.som.dorme(true);
    grupo.append(el('h2', '', pedida ? 'Você não precisa enfrentar isso sem ajuda' : a.titulo), el('p', '', pedida ? 'Ligue agora. Do outro lado tem gente pronta para ouvir. Chame também uma pessoa de confiança para ficar com você.' : this.menor ? a.menor : a.texto));
    a.numeros.forEach((n, i) => {
      const l = el('a', `ligar${i ? '' : ' cheia'}`); l.href = `tel:${n.numero}`; l.setAttribute('aria-label', `Ligar para ${n.nome}, ${n.numero}. ${n.sobre}`);
      const t = el('span', ''); t.append(el('b', '', n.nome), el('small', '', n.sobre)); l.append(t, el('strong', '', n.numero)); grupo.append(l);
    });
    const segue = el('button', 'opcao', 'Voltar ao jogo quando eu quiser'); grupo.append(segue);
    this.socorro.replaceChildren(grupo); this.socorro.hidden = false; this.socorro.scrollTop = 0; grupo.querySelector('a')!.focus({ preventScroll: true });
    return new Promise((ok) => { segue.onclick = () => { this.socorro.hidden = true; this.motor.pausado = false; this.som.dorme(false); ok(); }; });
  }

  private poe(quem: string, texto: string, fonte = '') {
    this.painel.hidden = false; this.volta.hidden = true; this.respostas.replaceChildren(); this.respostas.className = 'respostas'; this.toque = () => {};
    this.quem.textContent = quem; this.quem.hidden = !quem; this.texto.textContent = texto; this.fonte.textContent = fonte; this.fonte.hidden = !fonte;
    this.texto.classList.remove('entra'); void this.texto.offsetWidth; this.texto.classList.add('entra');
    this.desde = performance.now();
  }
  /** evita que um toque duplo responda a pergunta seguinte sem querer */
  private cedo() { return performance.now() - this.desde < 260; }

  /** uma fala; segue com um toque na caixa */
  diz(f: Fala): Promise<void> {
    this.poe(f.quem, f.texto, f.fonte); this.caixa.classList.remove('quieta'); this.caixa.disabled = false; this.motor.graca = f.graca ? 1 : 0;
    return new Promise((ok) => { this.toque = () => { if (!this.cedo()) ok(); }; });
  }

  /** pergunta com botões; `volta` mostra o caminho para a pergunta anterior */
  escolhe<T>(f: Fala, opcoes: Opcao<T>[], volta?: T): Promise<T> {
    this.poe(f.quem, f.texto, f.fonte); this.caixa.classList.add('quieta'); this.caixa.disabled = true; this.motor.graca = f.graca ? 1 : 0;
    if (opcoes.length === 2 && opcoes.every((o) => o.rotulo.length < 11)) this.respostas.classList.add('lado');
    return new Promise((ok) => {
      let foi = false; const vai = (v: T) => { if (foi || this.cedo()) return; foi = true; setTimeout(() => ok(v), 130); };
      for (const o of opcoes) { const b = el('button', `resposta${o.cheia ? ' cheia' : ''}`, o.rotulo); b.onclick = () => vai(o.valor); this.respostas.append(b); }
      if (volta !== undefined) { this.volta.hidden = false; this.volta.onclick = () => vai(volta); }
    });
  }

  /** a pessoa escreve; devolve null se preferir não dizer */
  escreve(f: Fala, c: { rotulo: string; envia: string; pula?: string; longo?: boolean; nota?: string; maximo: number }): Promise<string | null> {
    this.poe(f.quem, f.texto, f.fonte); this.caixa.classList.add('quieta'); this.caixa.disabled = true; this.motor.graca = 0;
    const campo = c.longo ? el('textarea', 'campo longo') : el('input', 'campo');
    campo.maxLength = c.maximo; campo.setAttribute('aria-label', c.rotulo); campo.placeholder = c.rotulo; campo.autocomplete = 'off'; campo.id = 'campo';
    if (campo instanceof HTMLInputElement) { campo.autocapitalize = 'words'; campo.spellcheck = false; campo.enterKeyHint = 'done'; }
    const envia = el('button', 'resposta cheia', c.envia), linha = el('div', 'linha');
    this.respostas.append(campo); if (c.nota) this.respostas.append(el('p', 'nota', c.nota));
    if (c.pula) linha.append(el('button', 'resposta', c.pula)); linha.append(envia); this.respostas.append(linha);
    return new Promise((ok) => {
      const manda = () => {
        const v = campo.value.trim().replace(/[ \t]+/g, ' ');
        if (!v) { campo.classList.remove('falta'); void campo.offsetWidth; campo.classList.add('falta'); campo.focus({ preventScroll: true }); return; }
        campo.blur(); ok(v);
      };
      envia.onclick = manda;
      campo.addEventListener('keydown', (e) => { const k = e as KeyboardEvent; if (k.key === 'Enter' && !c.longo) { k.preventDefault(); manda(); } });
      if (c.pula) (linha.firstElementChild as HTMLButtonElement).onclick = () => { campo.blur(); ok(null); };
    });
  }

  /** o losango sobre a pintura; `vista` quando a pessoa já tocou nele */
  espera(cena: CenaDeOlhar, vista: boolean): Promise<void> {
    this.some(); this.olhar = cena; this.marca.setAttribute('aria-label', cena.interacao.rotulo); this.marca.hidden = false; this.marca.classList.toggle('vista', vista);
    return new Promise((ok) => { this.toque = ok; });
  }

  some() { this.painel.hidden = true; this.marca.hidden = true; this.motor.graca = 0; this.toque = () => {}; }

  /** o losango acompanha a pintura */
  segue() {
    if (this.marca.hidden || !this.olhar) return;
    const p = this.motor.naTela(this.olhar.interacao.x, this.olhar.interacao.y);
    this.marca.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`;
  }

  tela(v: boolean) { this.raiz.parentElement!.classList.toggle('pronto', v); }
}
