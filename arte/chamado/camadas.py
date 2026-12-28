"""Separa a pintura "O chamado" em planos e nas peças do boneco.

camadas.py pasta_das_pinturas saida/ medidas.ts

Usa da pasta: m1.png (arte), p1.png (sem Pedro nem cesto), p2.png (só a paisagem), olhos.png + rosto.json
(rosto de olhos fechados), m1-masc.png (máscara do Pedro) e po.png (partícula).

As coordenadas estão em milésimos da largura do primeiro enquadramento (Pedro em x 0 a 800).
A pintura final é mais aberta e vai de x 0 a 1190 e de y -178 a 2203: E, OX e OY levam um ao outro."""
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
E, OX, OY = 0.84, 0.0, 149.4
S = Path(SAIDA)
S.mkdir(parents=True, exist_ok=True)


def pol(pontos, suave=0.0):
    p = np.array(pontos, float)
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


def casa(img, placa, m, ignora=None):
    """põe a pintura limpa sob a máscara, levando para dentro dela a diferença de cor da borda, para não ficar halo"""
    m = (m > 0.5).astype(np.float64)
    v = 1 - m if ignora is None else (1 - m) * (ignora < 0.5)
    niveis, d = [], (img - placa) * v[..., None]
    while min(d.shape[:2]) > 4:
        niveis.append((d, v))
        d, v = cv2.pyrDown(d), cv2.pyrDown(v)
    cheio = d / np.maximum(v, 1e-4)[..., None]
    for d, v in reversed(niveis):
        sobe = cv2.resize(cheio, (d.shape[1], d.shape[0]), interpolation=cv2.INTER_LINEAR)
        c = np.clip(v, 0, 1)[..., None]
        cheio = d / np.maximum(v, 1e-4)[..., None] * c + sobe * (1 - c)
    return np.clip(mistura(img, placa + cv2.GaussianBlur(cheio, (0, 0), 3), borra(cresce(m, 1), 0.8)), 0, 1)


X, Y = np.meshgrid((np.arange(W) / K - OX) / E, (np.arange(H) / K - OY) / E)

# ---------- restos rosados na água ----------
lab0 = cv2.cvtColor(arte.astype(np.float32), cv2.COLOR_RGB2LAB)
rosa = pol([(885, 1450), (995, 1450), (995, 1500), (885, 1500)]) + pol([(1120, 1535), (1200, 1535), (1200, 1586), (1120, 1566)])
arte = completa(arte, cresce(rosa * (lab0[..., 1] > 1), 4), 6)

# ---------- Pedro inteiro ----------
masc = cv2.imread(str(PASTA / "m1-masc.png"), -1)
masc = cv2.resize(masc[..., 3] if masc.ndim == 3 else masc, (W, H)) / 255.0
limite = pol([(345, 350), (562, 350), (570, 540), (662, 580), (738, 700), (768, 850), (824, 1290), (816, 1378), (752, 1440), (712, 1432), (712, 1600), (755, 1740),
              (655, 1775), (650, 1800), (655, 1900), (-400, 1900), (-400, 1640), (150, 1640), (230, 1300), (270, 1060), (250, 800), (270, 700), (340, 570)])
corpo_m = ((masc > 0.5) & (limite > 0.5)).astype(float)
n, rot, est, _ = cv2.connectedComponentsWithStats(corpo_m.astype(np.uint8))
corpo_m = (rot == 1 + np.argmax(est[1:, 4])).astype(float)

# ---------- cesto ----------
cesto_lim = pol([(798, 1845), (806, 1792), (855, 1752), (925, 1728), (972, 1725), (980, 1695), (1005, 1672), (1045, 1660), (1098, 1678), (1135, 1730), (1158, 1782),
                 (1184, 1812), (1180, 1875), (1162, 1970), (1147, 2055), (1115, 2102), (1010, 2132), (935, 2124), (850, 2082), (826, 2015), (808, 1905)])
cesto_cer = pol([(825, 1830), (860, 1785), (930, 1755), (985, 1760), (1060, 1790), (1140, 1820), (1150, 1850), (1130, 1980), (1112, 2060), (1010, 2100), (945, 2095),
                 (875, 2055), (850, 1990), (835, 1900)])
im8 = (arte * 255).astype(np.uint8)[..., ::-1].copy()
g = np.full(T, cv2.GC_BGD, np.uint8)
g[cesto_lim > 0.5] = cv2.GC_PR_BGD
g[cesto_cer > 0.5] = cv2.GC_FGD
cv2.grabCut(im8, g, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
cesto_m = ((g == 1) | (g == 3)).astype(float)
ca, cf = recorta(arte, cesto_m, 2, 4)

# ---------- cenário sem o que está na frente ----------
pilha = pol([(-400, 1640), (180, 1640), (230, 1300), (270, 1060), (480, 1060), (560, 1500), (640, 1890), (-400, 1890)])
frente_tudo = np.clip(cresce(corpo_m, 9) + pilha + cresce(cesto_lim, 4), 0, 1)
parado = 1 - cresce(frente_tudo, 14)
limpo = alinha(amplia("p1.png"), arte, parado)

# ---------- Pedro: fios da rede ----------
escuro = lume(arte)
claro = cv2.morphologyEx(escuro, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * int(11 * K) + 1,) * 2))
fios = np.clip((claro - escuro - 0.05) / (0.42 * claro + 1e-3), 0, 1)
rede_lim = borra(pol([(296, 1072), (345, 1078), (455, 1084), (470, 1150), (520, 1330), (590, 1600), (640, 1780), (620, 1850), (560, 1880), (180, 1890), (-400, 1810),
                      (-400, 1680), (50, 1640), (150, 1650), (185, 1580), (215, 1440), (240, 1260), (280, 1090)]), 3)

perna = pol([(326, 1062), (710, 1062), (715, 1330), (712, 1440), (712, 1600), (755, 1750), (640, 1775), (605, 1640), (575, 1470), (565, 1392), (480, 1365), (480, 1460), (462, 1560),
             (456, 1690), (440, 1695), (300, 1715), (270, 1700), (275, 1650), (370, 1605), (360, 1345), (326, 1310)])
dentro = pol([(352, 1100), (690, 1100), (700, 1330), (590, 1390), (470, 1350), (440, 1420), (455, 1560), (440, 1660), (310, 1700), (300, 1675), (392, 1620), (396, 1560), (385, 1450), (384, 1350), (345, 1300)])
g = np.full(T, cv2.GC_BGD, np.uint8)
g[cresce(perna, 10) > 0.5] = cv2.GC_PR_BGD
g[perna > 0.5] = cv2.GC_PR_FGD
g[dentro > 0.5] = cv2.GC_FGD
sem = completa(arte, cresce((fios > 0.2).astype(float) * rede_lim, 1), 4)  # a mesma pintura sem os fios, para o contorno sair limpo
cv2.grabCut((sem * 255).astype(np.uint8)[..., ::-1].copy(), g, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
perna = cv2.morphologyEx(((g == 1) | (g == 3)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
perna = cv2.morphologyEx(perna, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25))).astype(float)
corpo_m = np.maximum(corpo_m, perna)
fio_m = np.where(rede_lim > 0.5, np.maximum(cresce((fios > 0.22).astype(float), 2), cresce(perna, 2)), 0)
sem_fios = completa(arte, fio_m, 4)
atras = np.clip(cresce(corpo_m * (1 - (rede_lim > 0.5)), 3) + cresce(perna, 3) + cresce(cesto_m, 3), 0, 1)
fundo = preenche(mistura(arte, sem_fios, borra(fio_m, 0.7)), limpo, atras)

# ---------- cais e pilar: pedra quente contra água e céu frios ----------
pilar = [(-400, -400), (900, -400), (495, -177), (428, -142), (350, -92), (300, -30), (250, 45), (218, 95), (205, 145), (196, 215), (236, 235), (237, 278), (215, 292), (196, 316),
         (193, 1130), (226, 1145), (238, 1175), (240, 1333)]
piso = [(240, 1333), (365, 1369), (500, 1397), (585, 1432), (700, 1472), (745, 1474), (800, 1490), (870, 1520), (915, 1537), (935, 1533), (1000, 1553), (1100, 1576), (1190, 1597),
        (1400, 1648), (1400, 2700), (-400, 2700)]
cais_ini = pol(pilar + piso)
lab = cv2.cvtColor(fundo.astype(np.float32), cv2.COLOR_RGB2LAB)
g = np.where(cais_ini > 0.5, cv2.GC_PR_FGD, cv2.GC_PR_BGD).astype(np.uint8)
g[cresce(cais_ini, -13) > 0.5] = cv2.GC_FGD
g[cresce(cais_ini, 13) < 0.5] = cv2.GC_BGD
g[(lab[..., 2] < -12) & (g == cv2.GC_PR_FGD)] = cv2.GC_PR_BGD
cv2.grabCut((fundo * 255).astype(np.uint8)[..., ::-1].copy(), g, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
cais_m = cv2.morphologyEx(((g == 1) | (g == 3)).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
cais_m = cv2.morphologyEx(cais_m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))).astype(float)
cais_m = (borra(cais_m, 2) > 0.5).astype(float)
cais_a = borra(cresce(cais_m, -1), 0.9)

# ---------- barco ----------
barco_lim = pol([(822, 405), (845, 405), (886, 565), (936, 505), (958, 508), (936, 630), (930, 650), (985, 870), (1008, 900), (1008, 935), (990, 985), (940, 1008),
                 (850, 1022), (740, 1026), (712, 1020), (655, 880), (655, 852), (700, 845), (752, 712), (795, 580), (815, 478)])
barco_cer = np.clip(pol([(838, 455), (870, 600), (880, 700), (908, 655), (906, 850), (752, 855), (800, 700), (822, 562)]) + pol([(880, 585), (893, 585), (894, 930), (881, 930)]) +
                    pol([(684, 880), (752, 895), (810, 920), (870, 935), (960, 893), (988, 912), (965, 975), (910, 993), (738, 1000), (705, 950)]), 0, 1)
im8 = (fundo * 255).astype(np.uint8)[..., ::-1].copy()
g = np.full(T, cv2.GC_BGD, np.uint8)
g[barco_lim > 0.5] = cv2.GC_PR_BGD
g[barco_cer > 0.5] = cv2.GC_FGD
g[pol([(930, 740), (938, 730), (970, 850), (955, 850)]) + pol([(918, 780), (922, 760), (940, 845), (926, 848)]) > 0.5] = cv2.GC_BGD  # penhasco entre a vela e o cabo
cv2.grabCut(im8, g, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
barco_m = ((g == 1) | (g == 3)).astype(float) * barco_lim
barco_a, barco_f = recorta(fundo, barco_m, 2, 4)
barco_a *= cresce(barco_lim, 3)

# ---------- paisagem aberta por trás do barco, do pilar e do cais ----------
casco = pol([(650, 850), (760, 868), (1012, 880), (1012, 990), (940, 1016), (850, 1032), (735, 1034), (695, 1000)])
tapa = np.clip(cresce(barco_m, 6) + cresce(cais_m, 18) + casco * cresce(corpo_m, 4), 0, 1)
aberto = alinha(amplia("p2.png"), arte, (1 - cresce(np.clip(tapa + frente_tudo, 0, 1), 10)) * (Y < 1300))
# sob o casco a paisagem aberta tem pedras; ali vale a água de logo abaixo
sob_casco = pol([(640, 955), (1000, 955), (1000, 1045), (640, 1045)], 6) * (X < 1000)
aberto = mistura(aberto, np.roll(aberto, -int(95 * E * K), 0), sob_casco)
mar = casa(arte, limpo, cresce(np.maximum(corpo_m, rede_lim > 0.5), 5), cresce(cais_m, 8))
longe_rgb = casa(mar, aberto, tapa)

# ---------- céu e montanhas / vila e lago ----------
vila = [(210, 876), (211, 862), (222, 790), (236, 756), (262, 735), (292, 717), (350, 706), (430, 668), (475, 618), (545, 608), (560, 560), (585, 552), (600, 548), (600, 512),
        (640, 495), (642, 452), (650, 450), (656, 490), (668, 458), (690, 450), (688, 412), (682, 410), (725, 396), (714, 352), (775, 328), (812, 343), (812, 290), (821, 240), (830, 285),
        (896, 258), (957, 283), (962, 240), (977, 185), (992, 270), (1050, 255), (1060, 215), (1072, 203), (1092, 250), (1128, 256), (1125, 215), (1145, 205), (1172, 215), (1170, 262),
        (1400, 275), (1400, 876)]
vila_m = pol(vila)
azul = (lab[..., 2] < -7) & (lab[..., 0] > 52)
borda = cresce(vila_m, 12) - cresce(vila_m, -12)
vila_m = np.where((borda > 0.5) & (Y < 600) & (X > 540), 1.0 - azul, vila_m)
n, rot, est, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(vila_m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)))
vila_m = (rot == 1 + np.argmax(est[1:, 4])).astype(float)
va, vf = recorta(longe_rgb, vila_m, 2, 4)
va[Y > 560] = np.maximum(va, cresce(vila_m, -2))[Y > 560]
lago = faixa_y(862, 867)
longe_a = np.maximum(va, lago)
longe_f = np.where(((va > 0.02) & (va < 0.98) & (Y < 862))[..., None], vf, longe_rgb)
buraco = (cresce((longe_a > 0.02).astype(float), 2) > 0.5) & (Y < 1000)
p = 4
peq = cv2.resize(longe_rgb, (W // p, H // p), interpolation=cv2.INTER_AREA)
bp = cv2.resize(buraco.astype(np.uint8), (W // p, H // p), interpolation=cv2.INTER_NEAREST)
ceu = mistura(longe_rgb, cv2.resize(completa(peq, cv2.dilate(bp, np.ones((3, 3))), 4), (W, H), interpolation=cv2.INTER_CUBIC), borra(buraco.astype(float), 1.2))

margem = pol([(1005, 850), (1030, 960), (1040, 1010), (995, 1060), (968, 1180), (962, 1340), (970, 1400), (1000, 1455), (1060, 1490), (1190, 1525), (1400, 1530), (1400, 850)], 6)
agua = lago * faixa_y(884, 946) * (1 - margem)
brisa = pol([(1005, 580), (1050, 525), (1100, 570), (1150, 530), (1400, 560), (1400, 780), (1120, 790), (1060, 805), (1010, 770)], 14)  # copa da oliveira
guarda("ceu", ceu)
guarda("longe", longe_f, longe_a, mapa(T, agua=agua, vento=brisa))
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
bracos_lim = np.clip(pol([(255, 800), (365, 848), (358, 880), (358, 930), (350, 985), (378, 1010), (400, 1030), (400, 1085), (355, 1118), (290, 1105), (262, 960)]) +
                     pol([(590, 885), (640, 842), (722, 845), (728, 925), (700, 955), (645, 988), (565, 1020), (515, 1050), (492, 1088), (462, 1122), (398, 1118), (366, 1085), (362, 1020), (425, 1000),
                          (490, 965), (560, 925)]), 0, 1)
bracos_m = borra(np.clip(cresce(pele * bracos_lim, 1), 0, 1), 1.2)
cabeca_m = borra(pol([(345, 350), (562, 350), (564, 480), (549, 555), (531, 562), (522, 590), (508, 618), (480, 640), (452, 652), (425, 642), (405, 612), (396, 595), (390, 565), (345, 510)]), 1.6)
manto_m = borra(pol([(728, 700), (738, 735), (762, 850), (785, 1000), (824, 1290), (816, 1378), (752, 1440), (706, 1330), (690, 1160), (660, 1030), (680, 980), (715, 950), (722, 840)]), 1.6)


def tira(m, n):
    """miolo da peça que sai de cima do corpo, deixando uma faixa de encaixe"""
    return borra(cresce(m, -n), 1.5)


respira = faixa_y(1090, 800)
corpo_a = np.where((rede_lim > 0.5) & (Y > 1086), borra(perna, 1.0), np.maximum(pa, borra(cresce(perna, -3), 1)))
so_ar = tira(cabeca_m, 9) * (Y < 575) + tira(manto_m, 9) * (X > 690)
corpo_a = corpo_a * (1 - np.clip(so_ar, 0, 1))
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
olho = lambda n: borra(np.clip(pol([(396, 500), (412, 490), (436, 492), (443, 508), (420, 518), (400, 512)]) + pol([(456, 496), (472, 486), (492, 486), (500, 498), (478, 510), (460, 506)]), 0, 1), n)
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
