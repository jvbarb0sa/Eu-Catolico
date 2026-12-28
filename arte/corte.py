"""Ferramentas comuns para separar uma pintura em planos e peças: recorte, preenchimento e gravação das camadas."""
from pathlib import Path

import cv2
import numpy as np

from movimento import grava, rampa
from recorte import completa, fosco, le, poligono, salva


def lume(im):
    return im @ np.array([0.3, 0.59, 0.11])


def mistura(a, b, m):
    return a * (1 - m[..., None]) + b * m[..., None]


class Corte:
    """Coordenadas em milésimos da largura da pintura; E, OX e OY levam as medidas de um estudo ao enquadramento final."""

    def __init__(self, arte, saida, E=1.0, OX=0.0, OY=0.0):
        self.H, self.W = arte.shape[:2]
        self.T, self.K = (self.H, self.W), self.W / 1000
        self.E, self.OX, self.OY = E, OX, OY
        self.S = Path(saida)
        self.S.mkdir(parents=True, exist_ok=True)
        self.medidas, self.prova = {}, np.zeros((self.H, self.W, 3))
        self.X, self.Y = np.meshgrid((np.arange(self.W) / self.K - OX) / E, (np.arange(self.H) / self.K - OY) / E)

    def pol(self, pontos, suave=0.0):
        p = np.array(pontos, float)
        return poligono(self.T, (p * self.E + [self.OX, self.OY]) * self.K, suave * self.K)

    def faixa_y(self, y0, y1):
        return rampa(self.T, (y0 * self.E + self.OY) * self.K, (y1 * self.E + self.OY) * self.K)

    def cresce(self, m, n):
        e = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * int(abs(n) * self.K) + 1,) * 2)
        return (cv2.dilate if n > 0 else cv2.erode)((m > 0.5).astype(np.uint8), e).astype(float)

    def borra(self, m, n):
        return cv2.GaussianBlur(m, (0, 0), n * self.K)

    def acha(self, im, dentro, fora, provavel=None, voltas=5):
        """a borda pintada do objeto, entre um miolo certo (dentro) e um limite (fora)"""
        g = np.full(self.T, cv2.GC_BGD, np.uint8)
        g[fora > 0.5] = cv2.GC_PR_BGD
        if provavel is not None:
            g[(provavel > 0.5) & (fora > 0.5)] = cv2.GC_PR_FGD
        g[dentro > 0.5] = cv2.GC_FGD
        cv2.grabCut((im * 255).astype(np.uint8)[..., ::-1].copy(), g, None, np.zeros((1, 65)), np.zeros((1, 65)), voltas, cv2.GC_INIT_WITH_MASK)
        return ((g == 1) | (g == 3)).astype(float)

    def maior(self, m):
        """só a maior mancha da máscara"""
        n, rot, est, _ = cv2.connectedComponentsWithStats((m > 0.5).astype(np.uint8))
        return (rot == 1 + np.argmax(est[1:, 4])).astype(float)

    def amplia(self, arq):
        return cv2.resize(le(str(arq)), (self.W, self.H), interpolation=cv2.INTER_CUBIC)

    def guarda(self, nome, rgb, a=None, mov=None, folga=6):
        """grava a camada recortada na sua área e confere a soma das camadas em repouso"""
        x0, y0, x1, y1 = 0, 0, self.W, self.H
        if a is not None:
            a = np.where(a < 0.012, 0, a)
            ys, xs = np.nonzero(a > 0)
            g = int(folga * self.K)
            x0, y0 = max(0, xs.min() - g) // 4 * 4, max(0, ys.min() - g) // 4 * 4
            x1, y1 = min(self.W, (xs.max() + g + 4) // 4 * 4), min(self.H, (ys.max() + g + 4) // 4 * 4)
            self.prova = self.prova * (1 - a[..., None]) + rgb * a[..., None]
            a = a[y0:y1, x0:x1]
        else:
            self.prova = rgb.copy()
        salva(str(self.S / f"{nome}.webp"), rgb[y0:y1, x0:x1], a)
        if mov is not None:
            grava(str(self.S / f"{nome}-mov.webp"), mov[y0:y1, x0:x1])
        self.medidas[nome] = {"area": [x0 / self.W, y0 / self.H, (x1 - x0) / self.W, (y1 - y0) / self.H], "largura": int(x1 - x0), "altura": int(y1 - y0)}
        print(nome, self.medidas[nome]["largura"], self.medidas[nome]["altura"], flush=True)

    def recorta(self, img, m, dentro, borda, folga=30):
        """recorte fino só na área do objeto, para não resolver a imagem inteira"""
        ys, xs = np.nonzero(m > 0.5)
        g = int(folga * self.K)
        x0, y0, x1, y1 = max(0, xs.min() - g), max(0, ys.min() - g), min(self.W, xs.max() + g), min(self.H, ys.max() + g)
        a, f = np.zeros(self.T), img.copy()
        aa, ff = fosco(img[y0:y1, x0:x1], m[y0:y1, x0:x1], max(1, int(dentro * self.K)), max(1, int(borda * self.K)))
        a[y0:y1, x0:x1] = aa
        f[y0:y1, x0:x1] = np.where(aa[..., None] > 0.02, ff, img[y0:y1, x0:x1])
        return a, f

    def preenche(self, img, placa, m, faixa=12):
        """troca o que está sob a máscara pela pintura limpa; numa faixa junto da borda, a própria pintura
        continua para dentro e se funde com ela, para as sombras e as cores não darem salto"""
        m = (m > 0.5).astype(np.uint8)
        d = cv2.distanceTransform(m, cv2.DIST_L2, 5)
        r = np.where((d > faixa * self.K)[..., None], placa, img)
        return completa(r, (m > 0) & (d <= faixa * self.K), 4)

    def casa(self, img, placa, m, ignora=None):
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
        return np.clip(mistura(img, placa + cv2.GaussianBlur(cheio, (0, 0), 3), self.borra(self.cresce(m, 1), 0.8)), 0, 1)

    def poeira(self, arq):
        """partícula pintada: o fundo escuro vira transparência"""
        po = cv2.resize(le(str(arq)), (64, 64), interpolation=cv2.INTER_AREA)
        pl = np.clip((lume(po) - 0.04) / 0.8, 0, 1)
        salva(str(self.S / "poeira.webp"), po / np.maximum(po.max(2, keepdims=True), 0.05), pl)

    def termina(self, arte, medidas_ts, pasta, autor):
        """grava as medidas para o jogo e confere a soma das camadas contra a pintura"""
        linhas = "".join(f"  '{n}': {{ area: [{', '.join(f'{v:g}' for v in m['area'])}], largura: {m['largura']}, altura: {m['altura']} }},\n" for n, m in self.medidas.items())
        Path(medidas_ts).write_text(f"/** gerado por {autor} */\nexport const mestre = {{ largura: {self.W}, altura: {self.H} }};\n"
                                    f"export const medidas: Record<string, {{ area: [number, number, number, number]; largura: number; altura: number }}> = {{\n{linhas}}};\n")
        erro = np.abs(self.prova - arte).mean(2)
        pior = [int(v / self.K) for v in np.unravel_index(np.argmax(self.borra(erro, 8)), self.T)][::-1]
        print("diferença média da soma das camadas:", round(float(erro.mean() * 255), 2), "de 255; pior área:", pior)
        salva(str(Path(pasta) / "prova.png"), self.prova)
        salva(str(Path(pasta) / "erro.png"), np.repeat(np.clip(erro * 5, 0, 1)[..., None], 3, 2))
