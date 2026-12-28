export const vertCamada = /* glsl */ `
uniform float uTempo, uCalma, uGiro, uFase, uSobe, uPano;
uniform vec2 uPivo, uTam;
uniform sampler2D uMov;
uniform vec4 uArea;
varying vec2 vUv;
void main(){
  vUv = uv;
  vec3 p = position;
  vec2 m = uArea.xy + vec2(uv.x, 1.0 - uv.y) * uArea.zw;         // posição na arte mestre
  vec4 mov = texture2D(uMov, uv);
  float t = uTempo;
  float resp = sin(t * 1.35 + uFase) * 0.5 + 0.5;                 // respiração, 4,6 s por ciclo
  resp = resp * resp * (3.0 - 2.0 * resp);
  // peito e ombros sobem; quanto mais longe dos pés, mais sobem
  p.y += uSobe * resp * uTam.y * uCalma * mov.b;
  p.x += (m.x - uPivo.x) * uSobe * 0.9 * resp * uTam.x * uCalma * mov.b;
  // giro da peça em torno do pivô
  float a = radians(uGiro) * (sin(t * 0.62 + uFase) + 0.35 * sin(t * 1.17 + uFase * 2.0)) * uCalma;
  vec2 c = vec2(uPivo.x - 0.5, 0.5 - uPivo.y) * uTam;
  vec2 q = p.xy - c;
  p.xy = c + vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a));
  // pano e folhas: onda que percorre a peça, presa onde o mapa é preto
  float onda = sin(t * 1.7 - m.y * 16.0 + m.x * 5.0) + 0.5 * sin(t * 2.9 - m.y * 27.0);
  p.x += mov.g * uPano * uTam.x * onda * uCalma;
  p.y += mov.g * uPano * 0.25 * uTam.y * cos(t * 1.7 - m.y * 14.0) * uCalma;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

export const fragCamada = /* glsl */ `
uniform sampler2D uMapa, uMov;
uniform float uTempo, uCalma, uOpaco, uPropria;
varying vec2 vUv;
float acaso(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float ruido(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(acaso(i), acaso(i + vec2(1.0, 0.0)), f.x), mix(acaso(i + vec2(0.0, 1.0)), acaso(i + 1.0), f.x), f.y);
}
void main(){
  vec4 mov = texture2D(uMov, vUv);
  vec2 u = vUv;
  // a água só desloca a própria pintura, em faixas horizontais
  float f = vUv.y * 260.0;
  u.x += mov.r * uCalma * 0.0022 * (sin(f + uTempo * 1.6) + 0.6 * sin(f * 0.43 - uTempo * 1.1));
  u.y += mov.r * uCalma * 0.0008 * sin(f * 0.7 + vUv.x * 40.0 + uTempo * 1.3);
  vec4 c = texture2D(uMapa, u);
  // cintila só onde o pintor já deixou brilho na água, cada ponto no seu tempo
  float brilho = smoothstep(0.74, 0.95, dot(c.rgb, vec3(0.3, 0.59, 0.11)));
  float fase = ruido(vUv * vec2(70.0, 190.0)) * 11.0;
  c.rgb += mov.r * brilho * 0.17 * uCalma * (sin(uTempo * 2.3 + fase) + 0.4 * sin(uTempo * 1.1 - fase * 0.7));
  c.rgb = 1.0 - (1.0 - c.rgb) * (1.0 - c.rgb * uPropria);   // a luz suave do anjo, enquanto o sol não vem
  c.a *= uOpaco;
  if (c.a < 0.004) discard;
  gl_FragColor = vec4(c.rgb * c.a, c.a);
}`;

export const vertTela = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** separa só o que a luz principal toca, para o brilho não vazar pela cena toda */
export const fragBrilho = /* glsl */ `
uniform sampler2D uCena; uniform vec3 uLuz; uniform float uAspecto; varying vec2 vUv;
void main(){
  vec3 c = texture2D(uCena, vUv).rgb;
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  float d = length((vUv - uLuz.xy) * vec2(uAspecto, 1.0));
  float perto = 1.0 - smoothstep(0.0, uLuz.z, d);
  gl_FragColor = vec4(c * smoothstep(0.70, 0.98, l) * perto, 1.0);
}`;

export const fragBorra = /* glsl */ `
uniform sampler2D uCena; uniform vec2 uPasso; varying vec2 vUv;
void main(){
  vec3 s = texture2D(uCena, vUv).rgb * 0.1964;
  s += (texture2D(uCena, vUv + uPasso * 1.41).rgb + texture2D(uCena, vUv - uPasso * 1.41).rgb) * 0.2969;
  s += (texture2D(uCena, vUv + uPasso * 3.29).rgb + texture2D(uCena, vUv - uPasso * 3.29).rgb) * 0.0945;
  s += (texture2D(uCena, vUv + uPasso * 5.18).rgb + texture2D(uCena, vUv - uPasso * 5.18).rgb) * 0.0104;
  gl_FragColor = vec4(s, 1.0);
}`;

export const fragFinal = /* glsl */ `
precision highp sampler3D;
uniform sampler2D uCena, uBrilho; uniform sampler3D uLut;
uniform float uForca, uLutN, uTemLut, uGraca, uDia; uniform vec2 uRes; varying vec2 vUv;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main(){
  vec3 c = texture2D(uCena, vUv).rgb;
  c = 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - clamp(texture2D(uBrilho, vUv).rgb * uForca * (0.35 + 0.65 * uDia), 0.0, 1.0)); // soma suave: não estoura nem muda a cor
  if (uTemLut > 0.5) c = texture(uLut, c * ((uLutN - 1.0) / uLutN) + 0.5 / uLutN).rgb;
  // antes do sol: tudo mais escuro, frio e baixo contraste; o céu perto do horizonte clareia primeiro
  vec3 noite = pow(c, vec3(1.32)) * vec3(0.36, 0.45, 0.68);
  c = mix(noite, c, clamp(uDia + (1.0 - uDia) * uDia * 0.6 * smoothstep(0.35, 0.95, dot(c, vec3(0.333))), 0.0, 1.0));
  c = mix(c, c * vec3(1.06, 1.0, 0.86) + vec3(0.05, 0.03, 0.0), uGraca);      // dourado, só nos momentos de graça
  vec2 q = vUv - 0.5; float v = smoothstep(0.42, 0.98, length(q * vec2(0.86, 1.0)) * 1.25);
  c *= mix(vec3(1.0), vec3(0.62, 0.66, 0.78), v * 0.55);                       // vinheta fria e suave
  vec2 px = vUv * uRes; float tela = (sin(px.x * 1.9) * sin(px.y * 1.9)) * 0.006 + (h(floor(px)) - 0.5) * 0.022;
  c += tela * (1.0 - abs(dot(c, vec3(0.333)) * 2.0 - 1.0) * 0.6);              // trama de tela
  gl_FragColor = vec4(c, 1.0);
}`;
