"""Separa a pintura "A estrada ao amanhecer" em planos e nas peças do anjo.

camadas.py pasta_das_pinturas saida/ medidas.ts

Usa da pasta: m1.png (arte), p1.png (sem o anjo nem as flores), olhos.png + rosto.json
(rosto de olhos fechados), m1-masc.png (máscara do anjo) e, do chamado, po.png (partícula). Coordenadas em milésimos da largura."""
import json
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).parent.parent))
from corte import Corte, lume, mistura  # noqa: E402
from movimento import mapa  # noqa: E402
from recorte import alinha, completa, le  # noqa: E402

PASTA, SAIDA, MEDIDAS = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
arte = le(str(PASTA / "m1.png"))
c = Corte(arte, SAIDA)
W, H, T, K, X, Y = c.W, c.H, c.T, c.K, c.X, c.Y
pol, faixa_y, cresce, borra, recorta, preenche, casa, guarda = c.pol, c.faixa_y, c.cresce, c.borra, c.recorta, c.preenche, c.casa, c.guarda

CHAMADO = Path(__file__).parent.parent / "chamado" / "pinturas"  # a poeira é a mesma pintura


def lab(im):
    return cv2.cvtColor(im.astype(np.float32), cv2.COLOR_RGB2LAB)


def longe_de(a, b, n=1.0):
    """distância de cor entre duas pinturas, em Lab"""
    d = np.sqrt((((lab(a) - lab(b)) * [0.8, 1, 1]) ** 2).sum(2))
    return cv2.GaussianBlur(d, (0, 0), n)


# ---------- anjo ----------
CORPO = [(405, 300), (560, 300), (640, 400), (690, 560), (660, 600), (690, 690), (705, 850), (742, 1115), (735, 1130), (690, 1135), (690, 1230), (650, 1250), (672, 1450), (706, 1670), (640, 1705),
         (640, 1745), (520, 1745), (380, 1715), (296, 1660), (320, 1400), (342, 1100), (365, 960), (355, 900), (345, 800), (375, 650), (360, 560), (365, 420)]
ASA = [(680, 676), (683, 650), (687, 625), (697, 612), (715, 607), (735, 610), (752, 624), (763, 636), (777, 654), (790, 668), (809, 687), (797, 692), (806, 705), (825, 742), (838, 762), (852, 769),
       (873, 782), (858, 779), (845, 775), (862, 805), (880, 844), (898, 877), (913, 905), (918, 925), (912, 933), (900, 929), (888, 916), (884, 918), (881, 933), (872, 933), (860, 923), (849, 912),
       (848, 929), (838, 927), (819, 908), (820, 930), (816, 960), (808, 985), (795, 1011), (788, 1012), (783, 1003), (775, 1020), (763, 1043), (755, 1036), (752, 1026), (744, 1045), (738, 1051),
       (727, 1046), (700, 1000), (680, 850), (670, 700)]
BRACO = [(146, 885), (150, 880), (160, 880), (175, 887), (190, 890), (205, 887), (222, 890), (238, 895), (250, 889), (275, 880), (290, 872), (305, 862), (318, 852), (332, 850), (340, 842), (350, 838),
         (365, 820), (390, 880), (395, 925), (383, 940), (372, 965), (355, 980), (330, 998), (305, 1013), (282, 1027), (270, 1021), (262, 1005), (250, 985), (240, 960), (225, 965), (205, 972),
         (195, 970), (190, 966), (178, 967), (165, 959), (150, 947), (140, 937), (133, 929), (134, 923), (142, 921), (152, 927), (158, 924), (166, 928), (175, 922), (184, 910), (178, 908), (165, 905), (152, 896)]
PES = [[(440, 1700), (400, 1735), (372, 1742), (355, 1745), (348, 1760), (341, 1768), (337, 1785), (342, 1794), (355, 1797), (380, 1794), (405, 1789), (430, 1779), (450, 1773), (480, 1775), (505, 1777),
        (520, 1771), (531, 1755), (528, 1740), (526, 1715)],
       [(545, 1715), (545, 1745), (540, 1762), (522, 1783), (500, 1803), (470, 1828), (445, 1845), (437, 1855), (439, 1868), (450, 1876), (462, 1875), (470, 1873), (478, 1881), (490, 1879), (505, 1882),
        (518, 1879), (530, 1879), (545, 1875), (565, 1863), (585, 1849), (600, 1834), (612, 1819), (621, 1805), (619, 1790), (613, 1765), (607, 1745), (608, 1715)]]
masc = cv2.imread(str(PASTA / "m1-masc.png"), -1)
masc = cv2.resize(masc[..., 3] if masc.ndim == 3 else masc, (W, H)) / 255.0


def ajusta(m, n=5):
    """encosta a borda do contorno medido na borda pintada"""
    return c.acha(arte, cresce(m, -n), cresce(m, n), m, 3)


corpo_m = c.maior((masc > 0.5) * pol(CORPO))
corpo_m = np.maximum(corpo_m, pol([(600, 940), (640, 940), (640, 1100), (612, 1100)]) * (masc > 0.2))  # fresta clara entre a cintura e a manga
manga = pol([(684, 1100), (742, 1100), (742, 1120), (735, 1130), (690, 1134)])
asa_m, braco_m = ajusta(pol(ASA)), ajusta(pol(BRACO), 4)
pes_m = np.clip(sum(ajusta(pol(p), 4) for p in PES), 0, 1)
corpo_m = np.maximum(corpo_m, ajusta(manga, 4))
anjo_m = np.clip(corpo_m + asa_m + braco_m + pes_m, 0, 1)

# ---------- flores, capim e pedra da frente ----------
limpo = alinha(c.amplia(PASTA / "p1.png"), arte, 1 - cresce(np.clip(anjo_m + (Y > 1480), 0, 1), 12))
esq = pol([(0, 1715), (20, 1715), (40, 1600), (95, 1595), (115, 1640), (175, 1660), (182, 1735), (200, 1760), (240, 1755), (245, 1790), (200, 1880), (300, 1865), (345, 1910), (335, 2010), (0, 2010)])
direi = pol([(596, 2010), (596, 1925), (640, 1890), (690, 1845), (735, 1870), (745, 1812), (735, 1768), (775, 1768), (812, 1765), (808, 1712), (835, 1712), (890, 1745), (838, 1612), (842, 1600),
             (858, 1604), (925, 1715), (890, 1665), (905, 1645), (935, 1655), (895, 1575), (915, 1570), (955, 1625), (942, 1520), (955, 1518), (972, 1560), (964, 1488), (980, 1488), (992, 1550), (1010, 1500), (1010, 2010)])
L = lab(arte)
verde = (L[..., 1] < 1) & (L[..., 0] < 46) & (L[..., 2] > 2)
verm = (L[..., 1] > 34) & (L[..., 2] > 12)
ouro = (L[..., 2] > 24) & (L[..., 1] < 30) & (L[..., 0] < 74)


def linha(pontos, esp):
    m = np.zeros(T, np.uint8)
    cv2.polylines(m, [np.round(np.array(pontos, float) * K).astype(np.int32)], False, 255, max(1, int(esp * K)), cv2.LINE_AA)
    return m / 255.0


flores = pol([(50, 1648), (52, 1625), (60, 1609), (70, 1605), (81, 1612), (83, 1630), (76, 1650), (62, 1661)]) + pol([(111, 1655), (125, 1649), (145, 1655), (163, 1675), (169, 1690), (165, 1713), (150, 1724),
         (130, 1711), (113, 1690)]) + pol([(109, 1810), (125, 1798), (145, 1803), (161, 1825), (167, 1850), (159, 1866), (145, 1864), (120, 1840), (109, 1822)]) + pol([(0, 1935), (62, 1945), (78, 2010), (0, 2010)])
talos = linha([(172, 1884), (190, 1838), (215, 1786)], 4.5) + linha([(847, 1609), (862, 1650), (885, 1700), (915, 1760)], 4.5) + linha([(756, 1795), (775, 1822), (812, 1868)], 5) + linha([(922, 1680), (930, 1750)], 5)
botoes = pol([(746, 1778), (752, 1775), (762, 1782), (766, 1792), (760, 1797), (749, 1790)]) + pol([(902, 1660), (912, 1652), (921, 1660), (921, 1680), (908, 1672)])
pedra = pol([(708, 2010), (707, 1985), (712, 1950), (722, 1935), (760, 1906), (810, 1867), (850, 1840), (890, 1823), (930, 1817), (970, 1826), (1010, 1842), (1010, 2010)])
moita = pol([(905, 1752), (960, 1700), (1010, 1660), (1010, 1850), (970, 1830), (930, 1822), (890, 1826), (850, 1842)])
frente_m = np.clip(verde * np.clip(esq + direi, 0, 1) + verm * esq + ouro * direi + flores + talos + botoes + pedra + moita, 0, 1)
frente_m = cv2.morphologyEx((frente_m > 0.5).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
n, rot, est, _ = cv2.connectedComponentsWithStats(frente_m)
frente_m = np.isin(rot, 1 + np.flatnonzero(est[1:, 4] > 60)).astype(float)
fa, ff = recorta(arte, frente_m, 1, 3)

# ---------- estrada, muro e morro sem o que está na frente ----------
frente_g = cresce(frente_m, 4)
fundo = casa(arte, limpo, np.clip(cresce(anjo_m, 6) + cresce(anjo_m, 14) * (Y < 1700) + frente_g, 0, 1))

# ---------- chão, morro com as árvores, montanhas com o lago ----------
topo_chao = [(-50, 1140), (0, 1135), (10, 1130), (40, 1119), (62, 1116), (95, 1118), (118, 1112), (134, 1113), (133, 1107), (146, 1101), (180, 1093), (210, 1091), (250, 1093), (256, 1091), (290, 1082),
             (330, 1075), (350, 1075), (450, 1090), (520, 1110), (605, 1098), (700, 1086), (735, 1083), (790, 1070), (830, 1062), (880, 1055), (925, 1057), (934, 1062), (937, 1126), (960, 1124), (1050, 1132)]
chao_ini = pol(topo_chao + [(1050, 2100), (-50, 2100)])
copa_e = pol([(-50, 330), (60, 340), (110, 350), (215, 370), (290, 420), (300, 500), (345, 520), (385, 620), (410, 660), (405, 740), (345, 830), (290, 830), (200, 800), (165, 870), (175, 965), (-50, 965)])
copa_d = pol([(1050, 660), (940, 680), (905, 690), (895, 740), (872, 750), (866, 790), (865, 880), (905, 920), (950, 910), (960, 1000), (1050, 1000)])
morro = pol([(-50, 890), (12, 885), (45, 912), (80, 925), (90, 960), (165, 958), (215, 955), (245, 950), (320, 990), (365, 1012), (440, 1040), (500, 1050), (690, 1035), (735, 1040), (790, 1040), (820, 1015),
             (845, 1010), (868, 985), (888, 978), (910, 985), (935, 965), (960, 960), (1050, 935), (1050, 1160), (-50, 1160)])
morro_m = c.acha(fundo, cresce(morro, -16), cresce(morro, 10), morro, 4) * cresce(1 - chao_ini, 3)
tronco = pol([(60, 780), (82, 830), (90, 862), (89, 900), (86, 930), (74, 960), (50, 1000), (210, 1030), (178, 985), (163, 955), (158, 880), (159, 850), (166, 820), (190, 780), (170, 770), (125, 792), (95, 770)])
tras = casa(fundo, np.full_like(fundo, 0.7), np.clip(copa_e + copa_d, 0, 1))
folha = (longe_de(fundo, tras, 0.8) > 13) * np.clip(copa_e * (Y < 840) + copa_d, 0, 1)
folha = np.where((X > 850) & (Y > 640), folha * ((lab(fundo)[..., 1] < 8) | (lab(fundo)[..., 0] < 47)), folha)
lf = cv2.GaussianBlur(lab(fundo), (0, 0), 1.2)
azul = (lf[..., 2] < -4) & (lf[..., 0] > 42)  # azul das montanhas e do lago não é folha nem capim
folha, morro_m = folha * (1 - azul), morro_m * (1 - azul)
meio_m = np.clip(folha + tronco + morro_m, 0, 1)
n, rot, est, _ = cv2.connectedComponentsWithStats((meio_m > 0.5).astype(np.uint8))
meio_m = np.isin(rot, 1 + np.flatnonzero(est[1:, 4] > 40)).astype(float)
ma, mf = recorta(fundo, meio_m, 1, 3)
chao_m = c.acha(fundo, cresce(chao_ini, -9), cresce(chao_ini, 9), chao_ini, 4)
chao_m = (borra(cv2.morphologyEx(chao_m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((13, 13), np.uint8)).astype(float), 1.5) > 0.5).astype(float)
chao_a = borra(cresce(chao_m, -1), 0.9)

serra = pol([(-50, 850), (0, 830), (40, 805), (70, 790), (150, 760), (250, 735), (330, 712), (400, 680), (424, 667), (451, 648), (505, 672), (569, 700), (614, 681), (650, 655), (685, 645), (725, 640), (760, 636),
             (790, 627), (812, 628), (840, 612), (880, 595), (915, 578), (935, 569), (960, 582), (1000, 600), (1050, 625), (1050, 1500), (-50, 1500)])
buraco = np.clip(cresce(meio_m, 5) + cresce(chao_m, 6), 0, 1)
aberto = casa(fundo, np.full_like(fundo, 0.6), buraco)
faixa = aberto.copy()
for y in range(int(640 * K), int(1070 * K)):  # serra e lago correm na horizontal: cada linha fecha com o que tem dos lados
    dentro = np.flatnonzero((buraco[y] < 0.5) & (serra[y] > 0.5))
    if len(dentro) > 60:
        falta = np.flatnonzero(buraco[y] > 0.5)
        for k in range(3):
            faixa[y, falta, k] = np.interp(falta, dentro, cv2.blur(fundo[y, dentro, k][None], (9, 1))[0])
faixa = np.where(buraco[..., None] > 0.5, cv2.blur(faixa, (3, 5)), faixa)
aberto = mistura(aberto, faixa, borra(buraco, 0.6) * faixa_y(1068, 1040))
serra_m = np.where((X > 415) & (Y < 760), c.acha(aberto, cresce(serra, -12), cresce(serra, 12), serra, 4), serra)
serra_a = borra(serra_m, 0.9)


# ---------- céu e sol ----------
SOL = (970, 575, 47)
disco = lambda x, y, r, s: borra(((X - x) ** 2 + (Y - y) ** 2 < r * r).astype(float), s)
# o céu sai da pintura com o anjo: a limpa inventou um segundo sol. O que as coisas tapavam fecha com as cores em volta
tapado = np.clip(cresce(serra_m, 5) + cresce(copa_e, 16) + cresce(copa_d, 8) + cresce(anjo_m, 14) + disco(*SOL[:2], 66, 0.1), 0, 1)
tapado = np.clip(tapado + (Y > 800), 0, 1)
livre = (tapado < 0.5)[..., None]
peso = livre.sum(1).astype(float)
linhas = cv2.GaussianBlur(np.concatenate([(arte * livre).sum(1), peso], 1), (1, 6 * int(14 * K) + 1), 14 * K)
degrade = np.repeat((linhas[:, :3] / np.maximum(linhas[:, 3:], 1e-3))[:, None], W, 1)
ultima = int(np.flatnonzero(peso[:, 0] > 40).max())
degrade[ultima:] = degrade[ultima]
ceu = casa(arte, degrade, tapado)
ceu = mistura(ceu, cv2.GaussianBlur(ceu, (0, 0), 22 * K), borra(cresce(tapado, 12), 7) * faixa_y(320, 345))

# o sol é o mesmo disco pintado, completado por espelho, um pouco mais à esquerda para caber em telas estreitas
sx, sy, sr = (int(v * K) for v in SOL)
g = sr + 8
q = arte[sy - g:sy, sx - g:sx].copy()
q = completa(q, cresce(np.clip(serra_m + (disco(*SOL[:2], 44, 0.1) < 0.5), 0, 1), 3)[sy - g:sy, sx - g:sx] > 0.5, 5)  # só vale o miolo pintado do disco
q = np.concatenate([q, q[:, ::-1]], 1)
disco_rgb = np.concatenate([q, q[::-1]], 0)
novo = (930, 548)
nx, ny = int(novo[0] * K), int(novo[1] * K)
sol = np.ones_like(arte) * arte[sy - sr // 2, sx - sr // 3]
sol[ny - g:ny + g, nx - g:nx + g] = disco_rgb[:, :min(2 * g, W - nx + g)]

copas = borra(folha * cresce(folha, 2), 6)
lago = faixa_y(888, 902)
guarda("ceu", ceu)
guarda("sol", sol, disco(*novo, SOL[2] - 1.5, 1.2))
guarda("serra", aberto, serra_a, mapa(T, agua=lago * faixa_y(900, 960)))
guarda("morro", mf, ma, mapa(T, vento=np.clip(copas * 0.75 + borra(morro_m, 3) * faixa_y(1010, 930) * 0.5, 0, 1)))
guarda("chao", mistura(completa(fundo, cresce(chao_m, 6) * (1 - cresce(chao_m, -1))), fundo, chao_a), chao_a)

# ---------- peças do anjo ----------
aa, af = recorta(arte, anjo_m, 2, 4)
cabeca_m = borra(pol([(350, 300), (640, 300), (676, 545), (662, 580), (656, 607), (632, 610), (612, 601), (597, 585), (584, 594), (560, 613), (530, 629), (500, 638), (475, 641), (454, 636), (444, 624), (446, 606),
                      (434, 614), (416, 617), (384, 602), (350, 560)]), 1.4)
braco_p = borra(pol([(120, 860), (240, 870), (345, 825), (366, 812), (374, 850), (366, 895), (384, 930), (386, 965), (362, 1006), (290, 1056), (120, 1000)]), 1.6)
corpo_p = np.clip(cresce(np.clip(corpo_m + pes_m + braco_m, 0, 1), 2), 0, 1)
respira = faixa_y(1090, 760)


def tira(m, n):
    """miolo da peça que sai de cima do corpo, deixando uma faixa de encaixe"""
    return borra(cresce(m, -n), 1.5)


# por baixo da cabeça o corpo guarda só o pescoço e o pano do ombro
cabelo_ombro = pol([(600, 584), (622, 588), (652, 602), (654, 610), (632, 612), (612, 603)])
gola = np.clip(pol([(472, 566), (556, 566), (604, 580), (612, 603), (530, 640), (440, 640), (452, 600)], 1) + cabelo_ombro, 0, 1)

# asa: continua um pouco por trás da manga, para nunca abrir fresta
so_asa = np.where(corpo_p > 0.5, 0, aa) * cresce(asa_m, 4)
por_tras = cresce(asa_m, 1) * cresce(corpo_m, 1) + cresce(pol([(690, 700), (712, 850), (735, 1040), (722, 1046), (690, 860), (676, 700)]), 1) * corpo_p
asa_a = np.clip(np.maximum(so_asa, borra(np.clip(por_tras, 0, 1), 0.8) * (corpo_p > 0.5)), 0, 1)
asa_f = np.where((corpo_p > 0.5)[..., None], completa(af, corpo_p * cresce(np.clip(por_tras, 0, 1), 3), 5), af)
corpo_a = np.where(so_asa > 0.02, 0, aa) * (1 - np.clip(tira(cabeca_m, 5) * (1 - gola) + tira(braco_p, 9) * (X < 352), 0, 1))
sob = np.clip(cabelo_ombro + cresce(tira(braco_p, 8), 0.5) * (X >= 345), 0, 1) * (aa > 0.05)
corpo_f = mistura(af, completa(af, sob, 4), borra(sob, 0.8))
barra = faixa_y(1180, 1690) * (1 - cresce(pes_m, 3)) * (Y < 1760)
manga_v = 0.4 * pol([(660, 960), (742, 1100), (742, 1135), (640, 1125)], 20)
guarda("anjo-asa", asa_f, asa_a, mapa(T, vento=0.6 * faixa_y(820, 1040), respira=respira))
guarda("anjo-corpo", corpo_f, corpo_a, mapa(T, vento=np.maximum(barra, manga_v), respira=respira))
guarda("anjo-braco", af, aa * braco_p * (so_asa < 0.02), mapa(T, vento=0.7 * pol([(265, 950), (300, 950), (330, 1000), (282, 1032)], 14), respira=respira))
cabelo = borra(pol([(355, 420), (400, 420), (420, 520), (450, 600), (380, 630), (350, 560)]) + pol([(590, 420), (640, 420), (690, 560), (655, 612), (590, 606), (570, 540)]), 8)
mov_cabeca = mapa(T, vento=np.clip(cabelo, 0, 1) * 0.9, respira=np.ones(T))
guarda("anjo-cabeca", af, aa * cabeca_m, mov_cabeca)

# ---------- pálpebras ----------
OLHOS = [[(443, 452), (448, 441), (462, 436), (478, 439), (490, 449), (482, 455), (465, 457), (450, 455)],
         [(512, 451), (522, 440), (538, 436), (555, 440), (563, 450), (553, 455), (538, 457), (522, 455)]]
if (PASTA / "olhos.png").exists():
    r = json.loads((PASTA / "rosto.json").read_text())
    fatia = np.s_[r["y"]:r["y"] + r["q"], r["x"]:r["x"] + r["q"]]
    olho = lambda n: borra(np.clip(pol(OLHOS[0]) + pol(OLHOS[1]), 0, 1), n)
    fechado = cv2.resize(le(str(PASTA / "olhos.png")), (r["q"], r["q"]), interpolation=cv2.INTER_AREA)
    pal = arte.copy()
    pal[fatia] = alinha(fechado, arte[fatia], 1 - cresce(olho(2), 6)[fatia])
    antes = c.prova.copy()
    guarda("anjo-palpebras", pal, olho(3), mov_cabeca)
    c.prova = antes  # em repouso os olhos estão abertos

guarda("frente", ff, fa, mapa(T, vento=faixa_y(1960, 1700) * np.clip(1 - cresce(pedra, 2) + verde, 0, 1)))
c.poeira(CHAMADO / "po.png")
c.termina(arte, MEDIDAS, PASTA, "arte/estrada/camadas.py")
