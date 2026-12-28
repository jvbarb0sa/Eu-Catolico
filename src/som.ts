/** Som ambiente e retorno de toque. Só começa depois do primeiro toque, como o iPhone exige. */
const base = `${import.meta.env.BASE_URL}som/`;
const ARQ = ['onda1', 'onda2', 'agua', 'vento', 'gaivota1', 'gaivota2', 'toque', 'rede'] as const;
type Nome = (typeof ARQ)[number];

export class Som {
  private ctx?: AudioContext;
  private geral?: GainNode;
  private buf = new Map<Nome, AudioBuffer>();
  private relogio = 0;
  ligado = true;

  async acorda() {
    if (this.ctx) { void this.ctx.resume(); return; }
    try {
      const ctx = (this.ctx = new AudioContext());
      this.geral = ctx.createGain(); this.geral.gain.value = this.ligado ? 1 : 0; this.geral.connect(ctx.destination);
      await Promise.all(ARQ.map(async (n) => { const r = await fetch(`${base}${n}.mp3`); if (r.ok) this.buf.set(n, await ctx.decodeAudioData(await r.arrayBuffer())); }));
      this.laco('agua', 0.16); this.laco('vento', 0.1);
      this.agenda();
    } catch { /* sem som o jogo continua inteiro */ }
  }

  private laco(n: Nome, vol: number) {
    const b = this.buf.get(n); if (!b || !this.ctx) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = b; s.loop = true; g.gain.value = 0; g.gain.linearRampToValueAtTime(vol, this.ctx.currentTime + 3);
    s.connect(g).connect(this.geral!); s.start();
  }

  private agenda() {
    this.toca(Math.random() < 0.5 ? 'onda1' : 'onda2', 0.2);
    if (Math.random() < 0.35) this.toca(Math.random() < 0.5 ? 'gaivota1' : 'gaivota2', 0.09);
    this.relogio = window.setTimeout(() => this.agenda(), 4500 + Math.random() * 3500);
  }

  toca(n: Nome, vol = 0.5) {
    const b = this.buf.get(n); if (!b || !this.ctx || this.ctx.state !== 'running') return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = b; g.gain.value = vol; s.connect(g).connect(this.geral!); s.start();
  }

  liga(v: boolean) { this.ligado = v; if (this.geral && this.ctx) this.geral.gain.setTargetAtTime(v ? 1 : 0, this.ctx.currentTime, 0.08); }
  dorme(v: boolean) { if (!this.ctx) return; void (v ? this.ctx.suspend() : this.ctx.resume()); clearTimeout(this.relogio); if (!v) this.agenda(); }
}
