"""Mapas de movimento em webp: vermelho = água, verde = vento em pano e folhas, azul = respiração."""
import cv2
import numpy as np


def mapa(tam, agua=None, vento=None, respira=None):
    h, w = tam
    z = np.zeros((h, w))
    canais = [z if c is None else np.clip(c, 0, 1) for c in (agua, vento, respira)]
    return np.dstack(canais)


def grava(p, m):
    h, w = m.shape[:2]
    im = cv2.resize((m * 255).astype(np.uint8), (w // 2, h // 2), interpolation=cv2.INTER_AREA)
    cv2.imwrite(p, im[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 90])


def rampa(tam, y0, y1):
    """0 acima de y0, 1 abaixo de y1 (ou ao contrário se y1 < y0)"""
    y = np.arange(tam[0])[:, None] * np.ones((1, tam[1]))
    t = np.clip((y - y0) / (y1 - y0), 0, 1)
    return t * t * (3 - 2 * t)
