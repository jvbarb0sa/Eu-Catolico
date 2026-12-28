import * as THREE from 'three';
import { LUTCubeLoader } from 'three/addons/loaders/LUTCubeLoader.js';
import type { Camada, Cena } from './cena.ts';
import { fragBorra, fragBrilho, fragCamada, fragFinal, vertCamada, vertTela } from './shaders.ts';

const DIST = 10; // distância da câmera ao plano do personagem
const FOV = 30;
const PARALAXE = 0.034; // deslocamento máximo da camada mais distante: 3,4% da largura da tela (limite da direção de arte: 4%)
const APROXIMA = 0.045; // avanço lento da câmera

const suave = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const vazio = () => pixel(0, 0, 0, 0);
function pixel(r: number, g: number, b: number, a: number) {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1);
  t.needsUpdate = true;
  return t;
}

/** arquivo em falta: placa cinza com nome, tamanho e transparência esperados */
function aviso(c: Camada): THREE.CanvasTexture {
  const w = 512, h = Math.round((512 * c.esperado.altura) / c.esperado.largura);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d')!;
  g.fillStyle = 'rgba(128,128,128,.55)'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#333'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = '#111'; g.font = '600 26px sans-serif'; g.textAlign = 'center';
  [`FALTA: ${c.arquivo}`, `${c.esperado.largura} × ${c.esperado.altura} px`, c.esperado.alfa ? 'com transparência' : 'sem transparência'].forEach((s, i) => g.fillText(s, w / 2, h / 2 + i * 36));
  return new THREE.CanvasTexture(cv);
}

export class Motor {
  faltando: string[] = [];
  private cena!: Cena;
  private r: THREE.WebGLRenderer;
  private cena3 = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  private mats: THREE.ShaderMaterial[] = [];
  private palpebras: THREE.ShaderMaterial[] = [];
  private asas: THREE.ShaderMaterial[] = [];
  private sol?: THREE.Mesh;
  private po?: { pontos: THREE.Points; vel: Float32Array; mat: THREE.ShaderMaterial };
  private rtCena!: THREE.WebGLRenderTarget;
  private rtA!: THREE.WebGLRenderTarget;
  private rtB!: THREE.WebGLRenderTarget;
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private cenaQuad = new THREE.Scene();
  private camQuad = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mBrilho: THREE.ShaderMaterial;
  private mBorra: THREE.ShaderMaterial;
  private mFinal: THREE.ShaderMaterial;
  private alvo = new THREE.Vector2();
  private atual = new THREE.Vector2();
  private inicio = performance.now();
  private antes = 0;
  private proxPiscada = 2.4;
  private w = 1;
  private h = 1;
  private altura = 1; // altura do mundo visível no plano do personagem
  private larguraMundo = 1;
  private quadro = { W: 1, H: 1, cx: 0, cy: 0 };
  private luzGraca = 0;
  private luzDia = 1;
  private asa = 1;
  /** só desenha com a cena inteira montada */
  private montada = false;
  pausado = false;
  /** 0..1: luz dourada dos momentos de graça */
  graca = 0;
  /** 0..1: quanto o sol já subiu, nas cenas que amanhecem */
  dia = 1;
  /** o anjo está escutando: as asas quase somem */
  escuta = false;

  constructor(canvas: HTMLCanvasElement, private reduzido: boolean) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; // a pintura já vem pronta: nada de conversão nem luz
    this.r.toneMapping = THREE.NoToneMapping;
    this.r.autoClear = false;
    const m = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
      new THREE.ShaderMaterial({ vertexShader: vertTela, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    this.mBrilho = m(fragBrilho, { uCena: { value: null }, uLuz: { value: new THREE.Vector3() }, uAspecto: { value: 1 } });
    this.mBorra = m(fragBorra, { uCena: { value: null }, uPasso: { value: new THREE.Vector2() } });
    this.mFinal = m(fragFinal, { uCena: { value: null }, uBrilho: { value: null }, uLut: { value: null }, uForca: { value: 0 }, uLutN: { value: 2 }, uTemLut: { value: 0 }, uGraca: { value: 0 }, uDia: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) } });
    this.cenaQuad.add(this.quad);
    this.cam.position.z = DIST;
    this.altura = 2 * DIST * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  }

  /** troca de cena: solta a arte anterior da memória e monta a nova */
  async carregar(cena: Cena, progresso: (f: number) => void) {
    this.solta();
    this.cena = cena; this.r.domElement.setAttribute('aria-label', cena.descricao);
    this.mFinal.uniforms.uForca.value = cena.luz.forca;
    this.dia = this.luzDia = cena.amanhece ? 0 : 1;
    const base = `${import.meta.env.BASE_URL}arte/${this.cena.id}/`;
    const tl = new THREE.TextureLoader();
    let feitos = 0;
    const total = this.cena.camadas.length + 2;
    const conta = () => progresso(++feitos / total);
    const pega = async (arq: string) => {
      const t = await tl.loadAsync(base + arq);
      t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      return t;
    };
    const texs = await Promise.all(this.cena.camadas.map(async (c) => {
      let mapa: THREE.Texture;
      try { mapa = await pega(c.arquivo); } catch { this.faltando.push(`${c.arquivo} (${c.esperado.largura}×${c.esperado.altura}, ${c.esperado.alfa ? 'com' : 'sem'} alfa)`); mapa = aviso(c); }
      const mov = c.movimento ? await pega(c.movimento).catch(vazio) : vazio();
      conta();
      return { mapa, mov };
    }));
    this.cena.camadas.forEach((c, i) => this.monta(c, i, texs[i].mapa, texs[i].mov));
    try {
      const lut = await new LUTCubeLoader().loadAsync(base + this.cena.lut);
      this.mFinal.uniforms.uLut.value = lut.texture3D;
      this.mFinal.uniforms.uLutN.value = lut.size;
      this.mFinal.uniforms.uTemLut.value = 1;
    } catch { this.faltando.push(`${this.cena.lut} (LUT .cube)`); this.mFinal.uniforms.uLut.value = lutNeutra(); }
    conta();
    try { this.particulas(await pega(this.cena.particulas.arquivo)); } catch { this.faltando.push(`${this.cena.particulas.arquivo} (partícula, com alfa)`); }
    conta();
    this.montada = true;
    this.redimensiona();
  }

  private solta() {
    this.montada = false;
    for (const o of [...this.cena3.children]) {
      const m = o as THREE.Mesh;
      this.cena3.remove(m); m.geometry.dispose();
      const mat = m.material as THREE.ShaderMaterial;
      for (const u of ['uMapa', 'uMov']) (mat.uniforms[u]?.value as THREE.Texture | undefined)?.dispose();
      mat.dispose();
    }
    (this.mFinal.uniforms.uLut.value as THREE.Texture | null)?.dispose();
    this.mFinal.uniforms.uTemLut.value = 0;
    this.mats = []; this.palpebras = []; this.asas = []; this.sol = undefined; this.po = undefined; this.faltando = [];
  }

  /** a arte mestre cobre a tela com folga para a paralaxe; cada camada é escalada para casar com ela na posição de repouso */
  private monta(c: Camada, ordem: number, mapa: THREE.Texture, mov: THREE.Texture) {
    const [ax, ay, aw, ah] = c.area ?? [0, 0, 1, 1];
    const p = c.peca;
    const mat = new THREE.ShaderMaterial({
      vertexShader: vertCamada, fragmentShader: fragCamada, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        uMapa: { value: mapa }, uMov: { value: mov }, uTempo: { value: 0 }, uCalma: { value: this.reduzido ? 0 : 1 }, uOpaco: { value: p?.pisca ? 0 : 1 },
        uArea: { value: new THREE.Vector4(ax, ay, aw, ah) }, uTam: { value: new THREE.Vector2(1, 1) }, uPivo: { value: new THREE.Vector2(...(p?.pivo ?? [0.5, 0.5])) },
        uGiro: { value: p?.giro ?? 0 }, uFase: { value: p?.fase ?? 0 }, uSobe: { value: p?.sobe ?? 0 }, uPano: { value: p?.pano ?? 0.0035 }, uPropria: { value: 0 },
      },
    });
    const g = new THREE.PlaneGeometry(1, 1, p ? 40 : 24, p ? 64 : 40);
    const o = new THREE.Mesh(g, mat);
    o.renderOrder = ordem; o.position.z = c.z; o.frustumCulled = false;
    o.userData = { area: [ax, ay, aw, ah], z: c.z }; mat.userData.propria = p?.propria ?? 0;
    this.cena3.add(o); this.mats.push(mat);
    if (p?.pisca) this.palpebras.push(mat);
    if (p?.some) this.asas.push(mat);
    if (c.nasce) { this.sol = o; o.userData.nasce = c.nasce; }
  }

  private particulas(tex: THREE.Texture) {
    const n = this.cena.particulas.quantidade;
    const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), dado = new Float32Array(n * 2);
    const [z0, z1] = this.cena.particulas.z;
    for (let i = 0; i < n; i++) {
      pos.set([(Math.random() - 0.5) * 6, (Math.random() - 0.5) * 7, z0 + Math.random() * (z1 - z0)], i * 3);
      vel.set([0.05 + Math.random() * 0.1, 0.015 + Math.random() * 0.05, (Math.random() - 0.5) * 0.04], i * 3);
      dado.set([0.35 + Math.random() * 0.65, Math.random() * 6.28], i * 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('dado', new THREE.BufferAttribute(dado, 2));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uMapa: { value: tex }, uTempo: { value: 0 }, uTam: { value: 1 } },
      vertexShader: `attribute vec2 dado; uniform float uTempo,uTam; varying float vA; void main(){ vec4 v=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*v; gl_PointSize=uTam*dado.x/-v.z; vA=dado.x*(0.45+0.55*sin(uTempo*0.9+dado.y)); }`,
      fragmentShader: `uniform sampler2D uMapa; varying float vA; void main(){ vec4 c=texture2D(uMapa,gl_PointCoord); gl_FragColor=vec4(c.rgb*c.a*max(vA,0.0)*0.55,1.0); }`,
    });
    const pontos = new THREE.Points(g, mat);
    pontos.renderOrder = 999; pontos.frustumCulled = false;
    this.cena3.add(pontos);
    pontos.visible = !this.reduzido;
    this.po = { pontos, vel, mat };
  }

  redimensiona() {
    if (!this.montada) return;
    const cv = this.r.domElement;
    this.w = cv.clientWidth || innerWidth; this.h = cv.clientHeight || innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.r.setPixelRatio(dpr); this.r.setSize(this.w, this.h, false);
    const pw = Math.round(this.w * dpr), ph = Math.round(this.h * dpr);
    this.cam.aspect = this.w / this.h; this.cam.updateProjectionMatrix();
    for (const t of [this.rtCena, this.rtA, this.rtB]) t?.dispose();
    this.rtCena = new THREE.WebGLRenderTarget(pw, ph, { depthBuffer: false });
    this.rtA = new THREE.WebGLRenderTarget(pw >> 2, ph >> 2, { depthBuffer: false });
    this.rtB = this.rtA.clone();
    this.mFinal.uniforms.uRes.value.set(pw, ph);
    // cobre a tela + folga
    const { largura, altura } = this.cena.mestre, asp = largura / altura, larg = this.altura * this.cam.aspect, folga = 1 + PARALAXE * 2;
    let H = this.altura * 1.03, W = H * asp;
    if (W < larg * folga) { W = larg * folga; H = W / asp; }
    this.larguraMundo = larg;
    const sobraX = (W - larg) / 2 - larg * PARALAXE, sobraY = (H - this.altura) / 2;
    const [fx, fy] = this.cena.foco;
    const cx = THREE.MathUtils.clamp((0.5 - fx) * W, -Math.max(0, sobraX), Math.max(0, sobraX));
    const cy = THREE.MathUtils.clamp((fy - 0.5) * H, -Math.max(0, sobraY), Math.max(0, sobraY));
    this.quadro = { W, H, cx, cy };
    for (const o of this.cena3.children) {
      if (!(o instanceof THREE.Mesh)) continue;
      const [ax, ay, aw, ah] = o.userData.area as number[], k = (DIST - o.userData.z) / DIST;
      o.scale.setScalar(1);
      o.geometry.dispose();
      const seg = (o.geometry as THREE.PlaneGeometry).parameters;
      o.geometry = new THREE.PlaneGeometry(aw * W, ah * H, seg.widthSegments, seg.heightSegments);
      const desloca = new Float32Array(o.geometry.attributes.position.array), n = desloca.length / 3;
      const ox = (ax + aw / 2 - 0.5) * W, oy = (0.5 - ay - ah / 2) * H;
      for (let i = 0; i < n; i++) { desloca[i * 3] += ox; desloca[i * 3 + 1] += oy; }
      o.geometry.setAttribute('position', new THREE.BufferAttribute(desloca, 3));
      o.scale.setScalar(k);
      o.position.set(cx * k, cy * k, o.userData.z);
      (o.material as THREE.ShaderMaterial).uniforms.uTam.value.set(W, H);
    }
    if (this.po) this.po.mat.uniforms.uTam.value = ph * 0.02 * this.cena.particulas.tamanho * (DIST / this.altura) * 3;
    const l = this.naTela(this.cena.luz.x, this.cena.luz.y);
    this.mBrilho.uniforms.uLuz.value.set(l.x / this.w, 1 - l.y / this.h, this.cena.luz.raio);
    this.mBrilho.uniforms.uAspecto.value = this.cam.aspect;
  }

  /** ponto da arte (0..1) em pixels de tela, para posicionar a interface sobre a pintura */
  naTela(u: number, v: number) {
    const { W, H, cx, cy } = this.quadro;
    const x = (u - 0.5) * W + cx, y = (0.5 - v) * H + cy, k = DIST / this.cam.position.z;
    return { x: (0.5 + (x * k) / this.larguraMundo) * this.w, y: (0.5 - (y * k) / this.altura) * this.h };
  }

  /** movimento reduzido: respiração, vento, água, câmera e partículas param */
  reduz(v: boolean) {
    this.reduzido = v;
    for (const m of this.mats) m.uniforms.uCalma.value = v ? 0 : 1;
    if (this.po) this.po.pontos.visible = !v;
  }

  /** recomeça o avanço da câmera */
  recomeca() { this.inicio = performance.now(); this.antes = 0; this.proxPiscada = 2.4; this.graca = 0; this.escuta = false; }

  mira(x: number, y: number) { this.alvo.set(THREE.MathUtils.clamp(x, -1, 1), THREE.MathUtils.clamp(y, -1, 1)); }

  quadroNovo(agora: number) {
    if (!this.montada) return;
    const t = (agora - this.inicio) / 1000, dt = Math.min(0.05, t - this.antes); this.antes = t;
    if (this.pausado) return;
    // câmera: avanço lento com entrada e saída suaves, mais um balanço mínimo
    const ida = this.reduzido ? 0 : suave(Math.min(1, t / 14)) * APROXIMA;
    this.atual.lerp(this.alvo, 1 - Math.exp(-dt * 2.6));
    const zMax = Math.max(...this.cena.camadas.map((c) => Math.abs(c.z)));
    const passo = this.reduzido ? 0 : (PARALAXE * this.larguraMundo * (DIST + zMax)) / zMax;
    this.cam.position.set((this.atual.x * 0.7 + Math.sin(t * 0.23) * 0.3) * passo, (this.atual.y * 0.3 + Math.sin(t * 0.31) * 0.12) * passo * 0.35, DIST * (1 - ida));
    // o plano do personagem fica parado na tela; só os outros planos deslizam em volta dele
    this.cam.updateProjectionMatrix();
    const e = this.cam.projectionMatrix.elements;
    e[8] = (-this.cam.position.x * e[0]) / this.cam.position.z; e[9] = (-this.cam.position.y * e[5]) / this.cam.position.z;
    this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert();
    for (const m of this.mats) { m.uniforms.uTempo.value = t; m.uniforms.uPropria.value = m.userData.propria * (1 - this.luzDia); }
    if (this.palpebras.length) {
      if (t > this.proxPiscada + 0.22) this.proxPiscada = t + 2.6 + Math.random() * 3.4;
      const f = (t - this.proxPiscada) / 0.22, op = f > 0 && f < 1 ? Math.min(1, Math.sin(f * Math.PI) * 1.9) : 0;
      for (const m of this.palpebras) m.uniforms.uOpaco.value = this.reduzido ? 0 : op;
    }
    if (this.sol) this.sol.position.y = (this.quadro.cy - this.sol.userData.nasce * (1 - this.luzDia) * this.quadro.H) * this.sol.scale.x;
    if (this.asas.length) {
      this.asa += ((this.escuta ? 0.24 : 1) - this.asa) * (1 - Math.exp(-dt * 1.8));
      for (const m of this.asas) m.uniforms.uOpaco.value = this.asa;
    }
    if (this.po) {
      const a = this.po.pontos.geometry.attributes.position, p = a.array as Float32Array;
      for (let i = 0; i < p.length; i += 3) {
        p[i] += (this.po.vel[i] + Math.sin(t * 0.7 + i) * 0.03) * dt; p[i + 1] += (this.po.vel[i + 1] + Math.cos(t * 0.5 + i) * 0.03) * dt; p[i + 2] += this.po.vel[i + 2] * dt;
        if (p[i] > 3.2) p[i] = -3.2;
        if (p[i + 1] > 3.6) p[i + 1] = -3.6;
      }
      a.needsUpdate = true; this.po.mat.uniforms.uTempo.value = t;
    }
    const r = this.r, passa = (m: THREE.ShaderMaterial, alvo: THREE.WebGLRenderTarget | null) => { this.quad.material = m; r.setRenderTarget(alvo); r.render(this.cenaQuad, this.camQuad); };
    r.setRenderTarget(this.rtCena); r.setClearColor(0x14263a, 1); r.clear(); r.render(this.cena3, this.cam);
    this.mBrilho.uniforms.uCena.value = this.rtCena.texture; passa(this.mBrilho, this.rtA);
    for (let i = 0; i < 3; i++) {
      const e = i + 1;
      this.mBorra.uniforms.uCena.value = this.rtA.texture; this.mBorra.uniforms.uPasso.value.set(e / this.rtA.width, 0); passa(this.mBorra, this.rtB);
      this.mBorra.uniforms.uCena.value = this.rtB.texture; this.mBorra.uniforms.uPasso.value.set(0, e / this.rtA.height); passa(this.mBorra, this.rtA);
    }
    this.mFinal.uniforms.uCena.value = this.rtCena.texture; this.mFinal.uniforms.uBrilho.value = this.rtA.texture;
    this.luzGraca += (this.graca - this.luzGraca) * (1 - Math.exp(-dt * 1.6)); this.mFinal.uniforms.uGraca.value = this.luzGraca;
    this.luzDia += (this.dia - this.luzDia) * (1 - Math.exp(-dt * 0.7)); this.mFinal.uniforms.uDia.value = this.luzDia;
    passa(this.mFinal, null);
  }
}

function lutNeutra() {
  const d = new Uint8Array(2 * 2 * 2 * 4);
  for (let i = 0; i < 8; i++) d.set([(i & 1) * 255, ((i >> 1) & 1) * 255, ((i >> 2) & 1) * 255, 255], i * 4);
  const t = new THREE.Data3DTexture(d, 2, 2, 2);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
