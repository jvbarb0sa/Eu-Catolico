import type { Ambiente } from './cena.ts';
/** Som ambiente e retorno de toque. Só começa depois do primeiro toque, como o iPhone exige. */
const base = `${import.meta.env.BASE_URL}som/`;

export class Som {
  private ctx?: AudioContext;
  private geral?: GainNode;
  private fundo?: GainNode;
  private buf = new Map<string, Promise<AudioBuffer | null>>();
  private relogio = 0;
  private cena?: Ambiente;
  private tocando: AudioBufferSourceNode[] = [];
  ligado = true;

  acorda() {
    if (this.ctx) { void this.ctx.resume(); return; }
    try {
      this.ctx = new AudioContext();
      this.geral = this.ctx.createGain(); this.geral.gain.value = this.ligado ? 1 : 0; this.geral.connect(this.ctx.destination);
      void this.pega('toque');
      if (this.cena) this.ambiente(this.cena);
    } catch { /* sem som o jogo continua inteiro */ }
  }

  private pega(n: string) {
    let b = this.buf.get(n);
    if (!b) this.buf.set(n, b = fetch(`${base}${n}.mp3`).then((r) => r.arrayBuffer()).then((a) => this.ctx!.decodeAudioData(a)).catch(() => null));
    return b;
  }

  /** troca o som de fundo com a cena: o antigo some enquanto o novo entra */
  ambiente(a: Ambiente) {
    this.cena = a;
    const c = this.ctx; if (!c) return;
    clearTimeout(this.relogio);
    const velho = this.fundo, fontes = this.tocando;
    velho?.gain.setTargetAtTime(0, c.currentTime, 0.6); setTimeout(() => { fontes.forEach((f) => f.stop()); velho?.disconnect(); }, 3500);
    const novo = (this.fundo = c.createGain()); novo.gain.value = 0; novo.gain.setTargetAtTime(1, c.currentTime + 0.2, 1.1); novo.connect(this.geral!);
    this.tocando = [];
    for (const [n, vol] of Object.entries(a.lacos)) void this.pega(n).then((b) => {
      if (!b || this.fundo !== novo) return;
      const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = vol; s.connect(g).connect(novo); s.start(); this.tocando.push(s);
    });
    this.agenda();
  }

  /** sons soltos da cena, em intervalos irregulares */
  private agenda() {
    clearTimeout(this.relogio);
    const a = this.cena; if (!a || !this.ctx) return;
    const nomes = Object.keys(a.soltos), [min, max] = a.cada;
    this.relogio = window.setTimeout(() => { const n = nomes[Math.floor(Math.random() * nomes.length)]; if (n) this.toca(n, a.soltos[n], this.fundo); this.agenda(); }, (min + Math.random() * (max - min)) * 1000);
  }

  toca(n: string, vol = 0.5, saida = this.geral) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    void this.pega(n).then((b) => {
      if (!b || !this.ctx || !saida) return;
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
      s.buffer = b; g.gain.value = vol; s.connect(g).connect(saida); s.start();
    });
  }

  liga(v: boolean) { this.ligado = v; if (this.geral && this.ctx) this.geral.gain.setTargetAtTime(v ? 1 : 0, this.ctx.currentTime, 0.08); }
  dorme(v: boolean) { if (!this.ctx) return; void (v ? this.ctx.suspend() : this.ctx.resume()); clearTimeout(this.relogio); if (!v) this.agenda(); }
}
