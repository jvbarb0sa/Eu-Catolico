import type { Cena, Fala } from './cena.ts';
import type { Motor } from './motor.ts';
import type { Som } from './som.ts';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe: string, texto = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); e.className = classe; if (texto) e.textContent = texto; return e;
}

export class Interface {
  private pausa = el('button', 'pausa');
  private marca = el('button', 'marca');
  private caixa = el('button', 'fala');
  private quem = el('span', 'quem');
  private texto = el('span', 'texto');
  private menu = el('div', 'menu');
  private bSom = el('button', 'opcao');
  private bMov = el('button', 'opcao');
  private fila: Fala[] = [];
  private depois: () => void = () => {};
  private vista = false;

  constructor(raiz: HTMLElement, private cena: Cena, private motor: Motor, private som: Som, private reduzido: boolean) {
    this.pausa.setAttribute('aria-label', 'Pausar'); this.pausa.append(el('i', ''), el('i', ''));
    this.marca.setAttribute('aria-label', cena.interacao.rotulo); this.marca.append(el('i', '')); this.marca.hidden = true;
    this.caixa.hidden = true; this.caixa.append(this.quem, this.texto, el('i', 'segue')); this.caixa.setAttribute('aria-live', 'polite');
    this.montaMenu();
    raiz.append(this.marca, this.caixa, this.pausa, this.menu);

    // resposta visual já no toque (pointerdown), sem esperar o clique
    raiz.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest('button'); void this.som.acorda();
      if (!b) return;
      b.classList.add('tocado'); this.som.toca('toque', 0.35); navigator.vibrate?.(8);
      setTimeout(() => b.classList.remove('tocado'), 180);
    });
    this.pausa.onclick = () => this.pausar(true);
    this.caixa.onclick = () => this.avanca();
    this.marca.onclick = () => {
      this.marca.hidden = true; this.som.toca('rede', 0.7);
      this.conversa(cena.resposta, () => { this.motor.graca = 0; this.vista = true; this.mostraMarca(); });
    };
    addEventListener('keydown', (e) => { if (e.key === 'Escape') this.pausar(!!this.menu.hidden); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pausar(true); });
  }

  private montaMenu() {
    this.menu.hidden = true; this.menu.setAttribute('role', 'dialog'); this.menu.setAttribute('aria-label', 'Pausa');
    const volta = el('button', 'opcao cheia', 'Continuar'), de_novo = el('button', 'opcao', 'Rever a cena');
    volta.onclick = () => this.pausar(false);
    de_novo.onclick = () => { this.pausar(false); this.comeca(); };
    this.bSom.onclick = () => { this.som.liga(!this.som.ligado); this.rotulos(); };
    this.bMov.onclick = () => { this.reduzido = !this.reduzido; this.motor.reduz(this.reduzido); this.rotulos(); };
    const grupo = el('div', 'grupo'); grupo.append(el('h2', '', 'Pausa'), volta, this.bSom, this.bMov, de_novo);
    this.menu.append(grupo); this.rotulos();
  }

  private rotulos() {
    this.bSom.textContent = this.som.ligado ? 'Desligar o som' : 'Ligar o som';
    this.bMov.textContent = this.reduzido ? 'Ligar o movimento' : 'Reduzir o movimento';
  }

  private pausar(v: boolean) {
    if (v === !this.menu.hidden) return;
    this.menu.hidden = !v; this.motor.pausado = v; this.som.dorme(v);
    (v ? this.menu.querySelector<HTMLElement>('.cheia')! : this.pausa).focus({ preventScroll: true });
  }

  comeca() {
    this.marca.hidden = true; this.vista = false; this.motor.recomeca();
    this.conversa(this.cena.abertura, () => this.mostraMarca());
  }

  private mostraMarca() { this.marca.hidden = false; this.marca.classList.toggle('vista', this.vista); }

  private conversa(falas: Fala[], depois: () => void) { this.fila = [...falas]; this.depois = depois; this.avanca(); }

  private avanca() {
    const f = this.fila.shift();
    if (!f) { this.caixa.hidden = true; this.depois(); return; }
    this.caixa.hidden = false; this.quem.textContent = f.quem; this.texto.textContent = f.texto;
    this.motor.graca = f.graca ? 1 : 0;
    this.texto.classList.remove('entra'); void this.texto.offsetWidth; this.texto.classList.add('entra');
  }

  /** o losango acompanha a pintura */
  segue() {
    if (this.marca.hidden) return;
    const p = this.motor.naTela(this.cena.interacao.x, this.cena.interacao.y);
    this.marca.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`;
  }

  avisaFaltas(l: string[]) { if (l.length) console.warn('Arte em falta em public/arte/' + this.cena.id + ':\n' + l.join('\n')); }
}
