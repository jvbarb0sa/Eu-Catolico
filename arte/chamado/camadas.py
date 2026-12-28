"""Separa a pintura "O chamado" em planos e nas peças do boneco.

camadas.py pasta_das_pinturas saida/ medidas.ts

Usa da pasta: m1.png (arte), p1.png (sem Pedro nem cesto), p2.png (só a paisagem), olhos.png + rosto.json
(rosto de olhos fechados), m1-masc.png (máscara do Pedro) e po.png (partícula).

As coordenadas estão em milésimos da largura do primeiro enquadramento (x de 0 a 1000, y de 0 a 2000).
A pintura final é mais aberta: E, OX e OY levam um ao outro."""
import json
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).parent.parent))
from movimento import grava, mapa, rampa  # noqa: E402
from recorte import alinha, completa, fosco, le, poligono, salva  # noqa: E402

PASTA, SAIDA, MEDIDAS = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
arte = le(str(PASTA / "m1.png"))
H, W = arte.shape[:2]
T = (H, W)
K = W / 1000
E, OX, OY = 0.84, 79.1, 149.4
S = Path(SAIDA)
S.mkdir(parents=True, exist_ok=True)


def pol(pontos, suave=0.0):
    p = np.array(pontos, float)
    p[:, 0] = np.where(p[:, 0] >= 1005, 1400, np.where(p[:, 0] <= -10, -400, p[:, 0]))
    p[:, 1] = np.where(p[:, 1] >= 2003, 2800, p[:, 1])
    return poligono(T, (p * E + [OX, OY]) * K, suave * K)


def faixa_y(y0, y1):
    return rampa(T, (y0 * E + OY) * K, (y1 * E + OY) * K)


def cresce(m, n):
    e = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * int(abs(n) * K) + 1,) * 2)
    return (cv2.dilate if n > 0 else cv2.erode)((m > 0.5).astype(np.uint8), e).astype(float)


def corta(semente, dentro, fora):
    """acha a borda pintada do objeto entre um miolo certo (dentro) e um limite (fora)"""
    m = np.full(T, cv2.GC_BGD, np.uint8)
    m[fora > 0.5] = cv2.GC_PR_BGD
    m[(semente > 0.5) & (fora > 0.5)] = cv2.GC_PR_FGD
    m[dentro > 0.5] = cv2.GC_FGD
    im = (arte * 255).astype(np.uint8)[..., ::-1].copy()
    cv2.grabCut(im, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
    return ((m == 1) | (m == 3)).astype(float)


def lume(im):
    return im @ np.array([0.3, 0.59, 0.11])


def amplia(nome):
    return cv2.resize(le(str(PASTA / nome)), (W, H), interpolation=cv2.INTER_CUBIC)


def mistura(a, b, m):
    return a * (1 - m[..., None]) + b * m[..., None]


def borra(m, n):
    return cv2.GaussianBlur(m, (0, 0), n * K)


medidas = {}
prova = np.zeros((H, W, 3))


def guarda(nome, rgb, a=None, mov=None, folga=6):
    """grava a camada recortada na sua área e confere a soma das camadas em repouso"""
    global prova
    x0, y0, x1, y1 = 0, 0, W, H
    if a is not None:
        a = np.where(a < 0.012, 0, a)
        ys, xs = np.nonzero(a > 0)
        g = int(folga * K)
        x0, y0 = max(0, xs.min() - g) // 4 * 4, max(0, ys.min() - g) // 4 * 4
        x1, y1 = min(W, (xs.max() + g + 4) // 4 * 4), min(H, (ys.max() + g + 4) // 4 * 4)
        prova = prova * (1 - a[..., None]) + rgb * a[..., None]
        a = a[y0:y1, x0:x1]
    else:
        prova = rgb.copy()
    salva(str(S / f"{nome}.webp"), rgb[y0:y1, x0:x1], a)
    if mov is not None:
        grava(str(S / f"{nome}-mov.webp"), mov[y0:y1, x0:x1])
    medidas[nome] = {"area": [x0 / W, y0 / H, (x1 - x0) / W, (y1 - y0) / H], "largura": int(x1 - x0), "altura": int(y1 - y0)}
    print(nome, medidas[nome]["largura"], medidas[nome]["altura"], flush=True)


def recorta(img, m, dentro, borda, folga=30):
    """recorte fino só na área do objeto, para não resolver a imagem inteira"""
    ys, xs = np.nonzero(m > 0.5)
    g = int(folga * K)
    x0, y0, x1, y1 = max(0, xs.min() - g), max(0, ys.min() - g), min(W, xs.max() + g), min(H, ys.max() + g)
    a, f = np.zeros(T), img.copy()
    aa, ff = fosco(img[y0:y1, x0:x1], m[y0:y1, x0:x1], max(1, int(dentro * K)), max(1, int(borda * K)))
    a[y0:y1, x0:x1] = aa
    f[y0:y1, x0:x1] = np.where(aa[..., None] > 0.02, ff, img[y0:y1, x0:x1])
    return a, f


def preenche(img, placa, m, faixa=12):
    """troca o que está sob a máscara pela pintura limpa; numa faixa junto da borda, a própria pintura
    continua para dentro e se funde com ela, para as sombras e as cores não darem salto"""
    m = (m > 0.5).astype(np.uint8)
    d = cv2.distanceTransform(m, cv2.DIST_L2, 5)
    r = np.where((d > faixa * K)[..., None], placa, img)
    return completa(r, (m > 0) & (d <= faixa * K), 4)


X, Y = np.meshgrid((np.arange(W) / K - OX) / E, (np.arange(H) / K - OY) / E)

# ---------- Pedro inteiro ----------
masc = cv2.imread(str(PASTA / "m1-masc.png"), -1)
masc = cv2.resize(masc[..., 3] if masc.ndim == 3 else masc, (W, H)) / 255.0
limite = pol([(345, 350), (545, 350), (560, 540), (640, 570), (720, 700), (752, 850), (805, 1280), (738, 1418), (700, 1410), (700, 1600), (745, 1740),
              (650, 1770), (640, 1880), (0, 1880), (0, 1640), (150, 1640), (230, 1300), (270, 1060), (250, 800), (270, 700), (340, 570)])
corpo_m = ((masc > 0.5) & (limite > 0.5)).astype(float)
n, rot, est, _ = cv2.connectedComponentsWithStats(corpo_m.astype(np.uint8))
corpo_m = (rot == 1 + np.argmax(est[1:, 4])).astype(float)

# ---------- cesto ----------
cesto_lim = pol([(730, 1590), (860, 1575), (872, 1510), (905, 1470), (950, 1455), (1010, 1465), (1010, 2003), (925, 1995), (870, 1970), (812, 1930), (766, 1868), (742, 1770), (728, 1660)])
cesto_cer = pol([(765, 1640), (800, 1650), (880, 1670), (900, 1610), (1010, 1590), (1010, 1960), (935, 1950), (880, 1928), (828, 1890), (792, 1830), (772, 1760)])
im8 = (arte * 255).astype(np.uint8)[..., ::-1].copy()
g = np.full(T, cv2.GC_BGD, np.uint8)
g[cesto_lim > 0.5] = cv2.GC_PR_BGD
g[cesto_cer > 0.5] = cv2.GC_FGD
cv2.grabCut(im8, g, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
cesto_m = ((g == 1) | (g == 3)).astype(float)
ca, cf = recorta(arte, cesto_m, 2, 4)

# ---------- cenário sem o que está na frente ----------
pilha = pol([(0, 1640), (180, 1640), (230, 1300), (270, 1060), (480, 1060), (560, 1500), (640, 1880), (0, 1880)])
frente_tudo = np.clip(cresce(corpo_m, 9) + pilha + cresce(cesto_lim, 4), 0, 1)
parado = 1 - cresce(frente_tudo, 14)
limpo = alinha(amplia("p1.png"), arte, parado)

# ---------- Pedro: fios da rede ----------
escuro = lume(arte)
claro = cv2.morphologyEx(escuro, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * int(11 * K) + 1,) * 2))
fios = np.clip((claro - escuro - 0.05) / (0.42 * claro + 1e-3), 0, 1)
rede_lim = borra(pol([(296, 1072), (345, 1078), (455, 1084), (470, 1150), (520, 1330), (590, 1600), (640, 1780), (620, 1850), (560, 1880), (180, 1890), (-10, 1800),
                      (-10, 1680), (50, 1640), (150, 1650), (185, 1580), (215, 1440), (240, 1260), (280, 1090)]), 3)

perna = pol([(326, 1062), (690, 1062), (700, 1300), (690, 1440), (690, 1600), (745, 1750), (640, 1770), (605, 1640), (570, 1470), (560, 1370), (478, 1345), (462, 1480), (455, 1660),
             (440, 1680), (300, 1712), (270, 1690), (300, 1640), (370, 1600), (360, 1345), (326, 1310)])
perna *= cresce(corpo_m, 3)
fio_m = np.where(rede_lim > 0.5, np.maximum(cresce((fios > 0.22).astype(float), 2), cresce(perna, 2)), 0)
sem_fios = completa(arte, fio_m, 4)
atras = np.clip(cresce(corpo_m * (1 - (rede_lim > 0.5)), 3) + cresce(perna, 3) + cresce(cesto_m, 3), 0, 1)
fundo = preenche(mistura(arte, sem_fios, borra(fio_m, 0.7)), limpo, atras)

# ---------- cais e pilar: pedra quente contra água e céu frios ----------
pilar = [(-20, -20), (248, -20), (216, 60), (200, 110), (192, 185), (196, 206), (235, 221), (237, 278), (206, 309), (192, 313), (191, 1105), (226, 1117), (238, 1140), (238, 1310)]
piso = [(238, 1308), (300, 1330), (367, 1355), (500, 1396), (578, 1413), (700, 1455), (745, 1453), (800, 1475), (885, 1508), (945, 1521), (1010, 1535), (1010, 2010), (-20, 2010)]
cais_ini = pol(pilar + piso)
lab = cv2.cvtColor(fundo.astype(np.float32), cv2.COLOR_RGB2LAB)
quente = (lab[..., 2] > 4).astype(float)
faixa = cresce(cais_ini, 9) - cresce(cais_ini, -9)
cais_m = np.where(faixa > 0.5, quente, cais_ini)
cais_m = cv2.morphologyEx(cais_m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
cais_m = cv2.morphologyEx(cais_m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)).astype(float)
cais_a = borra(cresce(cais_m, -1), 0.9)

# ---------- barco ----------
barco_lim = pol([(810, 402), (838, 405), (878, 572), (928, 502), (948, 513), (926, 640), (972, 850), (995, 885), (995, 925), (970, 990), (925, 1008), (748, 1012),
                 (728, 1012), (676, 860), (690, 835), (745, 700), (785, 570), (806, 470)])
barco_cer = np.clip(pol([(826, 440), (862, 600), (872, 700), (900, 645), (898, 850), (735, 855), (782, 700), (812, 560)]) + pol([(865, 600), (879, 600), (880, 930), (866, 930)]) +
                    pol([(700, 866), (738, 885), (800, 912), (860, 938), (950, 885), (978, 905), (955, 970), (900, 985), (738, 988)]), 0, 1)
im8 = (fundo * 255).astype(np.uint8)[..., ::-1].copy()
g = np.full(T, cv2.GC_BGD, np.uint8)
g[barco_lim > 0.5] = cv2.GC_PR_BGD
g[barco_cer > 0.5] = cv2.GC_FGD
g[pol([(912, 650), (930, 700), (966, 860), (945, 868), (904, 850)]) > 0.5] = cv2.GC_BGD  # penhasco entre a vela e o cabo
cv2.grabCut(im8, g, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
barco_m = ((g == 1) | (g == 3)).astype(float) * barco_lim
barco_a, barco_f = recorta(fundo, barco_m, 2, 4)
barco_a *= cresce(barco_lim, 3)

# ---------- paisagem aberta por trás do barco, do pilar e do cais ----------
tapa = np.clip(cresce(barco_m, 5) + cresce(cais_m, 3), 0, 1)
aberto = alinha(amplia("p2.png"), arte, (1 - cresce(np.clip(tapa + frente_tudo, 0, 1), 10)) * (Y < 1300))
longe_rgb = preenche(fundo, aberto, tapa, 16)

# ---------- céu e montanhas / vila e lago ----------
vila = [(210, 862), (211, 846), (222, 775), (236, 738), (252, 737), (266, 727), (292, 709), (350, 698), (430, 660), (475, 610), (545, 600), (552, 556), (590, 547), (584, 510),
        (624, 490), (631, 447), (645, 490), (656, 456), (676, 452), (676, 410), (668, 412), (702, 400), (698, 353), (760, 327), (799, 337), (799, 285), (811, 237), (819, 280), (885, 258),
        (946, 274), (949, 225), (963, 176), (976, 262), (1010, 264), (1010, 862)]
vila_m = pol(vila)
azul = (lab[..., 2] < -7) & (lab[..., 0] > 52)
borda = cresce(vila_m, 12) - cresce(vila_m, -12)
vila_m = np.where((borda > 0.5) & (Y < 600) & (X > 540), 1.0 - azul, vila_m)
n, rot, est, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(vila_m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)))
vila_m = (rot == 1 + np.argmax(est[1:, 4])).astype(float)
va, vf = recorta(longe_rgb, vila_m, 2, 4)
va[Y > 560] = np.maximum(va, cresce(vila_m, -2))[Y > 560]
lago = faixa_y(846, 851)
longe_a = np.maximum(va, lago)
longe_f = np.where(((va > 0.02) & (va < 0.98) & (Y < 846))[..., None], vf, longe_rgb)
buraco = (cresce((longe_a > 0.02).astype(float), 2) > 0.5) & (Y < 1000)
p = 4
peq = cv2.resize(longe_rgb, (W // p, H // p), interpolation=cv2.INTER_AREA)
bp = cv2.resize(buraco.astype(np.uint8), (W // p, H // p), interpolation=cv2.INTER_NEAREST)
ceu = mistura(longe_rgb, cv2.resize(completa(peq, cv2.dilate(bp, np.ones((3, 3))), 4), (W, H), interpolation=cv2.INTER_CUBIC), borra(buraco.astype(float), 1.2))

agua = lago * faixa_y(866, 930)
guarda("ceu", ceu)
guarda("longe", longe_f, longe_a, mapa(T, agua=agua))
guarda("barco", barco_f, barco_a, mapa(T, respira=np.ones(T)))

rede_pilar = borra(pol([(100, 230), (125, 230), (140, 420), (172, 640), (160, 740), (120, 765), (75, 740), (55, 640), (45, 590), (55, 545), (90, 480)]), 8) * faixa_y(260, 700)
guarda("cais", mistura(completa(fundo, cresce(cais_m, 6) * (1 - cresce(cais_m, -1))), fundo, cais_a), cais_a, mapa(T, vento=rede_pilar))

pa, pf = recorta(arte, corpo_m, 3, 5)
rede_a = fios * rede_lim
# dentro da rede só valem os fios, as pedras e a pilha; a perna fica na peça do corpo
rede_a = np.maximum(rede_a, np.where(rede_lim > 0.5, pa * (1 - cresce(perna, 2)), 0))

# ---------- peças ----------
hsv = cv2.cvtColor(arte.astype(np.float32), cv2.COLOR_RGB2HSV)
pele = ((hsv[..., 0] < 32) & (hsv[..., 1] > 0.45) & (hsv[..., 2] > 0.2)).astype(np.uint8)
pele = cv2.morphologyEx(cv2.morphologyEx(pele, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)).astype(float)
bracos_lim = np.clip(pol([(255, 780), (362, 790), (362, 830), (348, 880), (350, 940), (372, 985), (398, 1008), (398, 1070), (345, 1098), (285, 1080), (270, 960)]) +
                     pol([(590, 868), (640, 826), (702, 818), (708, 905), (690, 935), (640, 968), (560, 1000), (512, 1030), (490, 1068), (460, 1104), (400, 1094), (366, 1062), (362, 1000), (425, 985), (490, 952), (560, 908)]), 0, 1)
bracos_m = borra(np.clip(cresce(pele * bracos_lim, 1), 0, 1), 1.2)
cabeca_m = borra(pol([(345, 350), (550, 350), (552, 470), (538, 548), (519, 556), (512, 588), (496, 615), (470, 634), (445, 641), (420, 632), (403, 607), (394, 588), (380, 545), (345, 500)]), 1.6)
manto_m = borra(pol([(712, 700), (722, 735), (748, 850), (770, 1000), (805, 1280), (728, 1415), (684, 1305), (660, 1150), (640, 1010), (662, 960), (700, 930), (703, 820)]), 1.6)


def tira(m, n):
    """miolo da peça que sai de cima do corpo, deixando uma faixa de encaixe"""
    return borra(cresce(m, -n), 1.5)


respira = faixa_y(1090, 800)
corpo_a = pa * (1 - np.where(rede_lim > 0.5, 1 - cresce(perna, 1), 0) * (Y > 1086))
so_ar = tira(cabeca_m, 9) * (Y < 575) + tira(manto_m, 9) * (X > 690)
corpo_a = corpo_a * (1 - np.clip(so_ar, 0, 1))
lab_arte = cv2.cvtColor(arte.astype(np.float32), cv2.COLOR_RGB2LAB)
frio = borra(cresce(cv2.morphologyEx((lab_arte[..., 2] < 2).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), 1), 1)
corpo_a = corpo_a * (1 - frio * (rede_lim > 0.5) * (X < 365) * (Y < 1320))  # água entre os fios não é corpo
sob = np.clip(cresce(rede_a * (Y > 1086) > 0.18, 2) + cresce(tira(bracos_m, 8), 0) + cresce(tira(cabeca_m, 8), 0) * (Y >= 560), 0, 1) * (pa > 0.05)
corpo_f = mistura(pf, completa(pf, sob, 4), borra(sob, 0.8))
vento_corpo = 0.35 * pol([(540, 1000), (640, 1000), (690, 1300), (480, 1320)], 30) * (1 - bracos_m)
guarda("pedro-manto", mistura(completa(pf, tira(bracos_m, 1) * manto_m), pf, 1 - tira(bracos_m, 0)), pa * manto_m, mapa(T, vento=faixa_y(860, 1380), respira=respira))
guarda("pedro-corpo", corpo_f, corpo_a, mapa(T, vento=vento_corpo, respira=respira))
guarda("pedro-rede", arte, rede_a, mapa(T, vento=faixa_y(1090, 1330) * faixa_y(1690, 1420), respira=respira))
guarda("pedro-bracos", pf, pa * bracos_m, mapa(T, respira=respira))
cabelo = borra(pol([(345, 350), (550, 350), (552, 500), (530, 500), (510, 440), (450, 460), (395, 440), (380, 500), (345, 500)]), 8)
mov_cabeca = mapa(T, vento=cabelo * 0.8, respira=np.ones(T))
guarda("pedro-cabeca", pf, pa * cabeca_m, mov_cabeca)

# ---------- pálpebras ----------
r = json.loads((PASTA / "rosto.json").read_text())
fechado = cv2.resize(le(str(PASTA / "olhos.png")), (r["q"], r["q"]), interpolation=cv2.INTER_AREA)
base = arte[r["y"]:r["y"] + r["q"], r["x"]:r["x"] + r["q"]]
olho = lambda n: borra(np.clip(pol([(395, 494), (412, 488), (432, 494), (433, 508), (414, 516), (396, 509)]) + pol([(452, 492), (469, 486), (487, 491), (488, 505), (470, 512), (453, 507)]), 0, 1), n)
rec = lambda m: m[r["y"]:r["y"] + r["q"], r["x"]:r["x"] + r["q"]]
fechado = alinha(fechado, base, 1 - cresce(rec(olho(2)), 6))
pal = arte.copy()
pal[r["y"]:r["y"] + r["q"], r["x"]:r["x"] + r["q"]] = fechado
antes = prova.copy()
guarda("pedro-palpebras", pal, olho(3), mov_cabeca)
prova = antes  # em repouso os olhos estão abertos

# ---------- cesto, no plano da frente ----------
guarda("frente", cf, ca * cresce(cesto_lim, 3))

po = cv2.resize(le(str(PASTA / "po.png")), (64, 64), interpolation=cv2.INTER_AREA)
pl = np.clip((lume(po) - 0.04) / 0.8, 0, 1)
salva(str(S / "poeira.webp"), po / np.maximum(po.max(2, keepdims=True), 0.05), pl)

linhas = "".join(f"  '{n}': {{ area: [{', '.join(f'{v:g}' for v in m['area'])}], largura: {m['largura']}, altura: {m['altura']} }},\n" for n, m in medidas.items())
Path(MEDIDAS).write_text(f"/** gerado por arte/chamado/camadas.py */\nexport const mestre = {{ largura: {W}, altura: {H} }};\n"
                         f"export const medidas: Record<string, {{ area: [number, number, number, number]; largura: number; altura: number }}> = {{\n{linhas}}};\n")
erro = np.abs(prova - arte).mean(2)
print("diferença média da soma das camadas:", round(float(erro.mean() * 255), 2), "de 255; pior área:", [int(v / K) for v in np.unravel_index(np.argmax(borra(erro, 8)), T)][::-1])
salva(str(PASTA / "prova.png"), prova)
salva(str(PASTA / "erro.png"), np.repeat(np.clip(erro * 5, 0, 1)[..., None], 3, 2))
