"""lut.py pintura.png saida.cube forca ref1 [ref2...]: aproxima a cor da pintura da cor da referência.
Casa a curva de luz e, para cada família de cor (azuis, ocres, verdes...), o tom e a saturação médios em Lab.
Grava uma LUT 3D de 25 pontos."""
import sys

import cv2
import numpy as np

N = 25
FAMILIAS = np.arange(0, 360, 30)


def lab(rgb):
    return cv2.cvtColor(rgb.astype(np.float32), cv2.COLOR_RGB2LAB)


def le(p):
    im = cv2.cvtColor(cv2.imread(p), cv2.COLOR_BGR2RGB)
    return lab(cv2.resize(im, (256, 456), interpolation=cv2.INTER_AREA) / 255.0).reshape(-1, 3)


def polar(x):
    return np.hypot(x[:, 1], x[:, 2]), np.degrees(np.arctan2(x[:, 2], x[:, 1])) % 360


def gira(d):
    return (d + 180) % 360 - 180


def main():
    pintura, saida, forca, *refs = sys.argv[1:]
    a, b, k = le(pintura), np.concatenate([le(r) for r in refs]), float(forca)
    q = np.linspace(0, 100, 21)
    g = np.linspace(0, 1, N, dtype=np.float32)
    azul, verde, verm = np.meshgrid(g, g, g, indexing="ij")
    c = lab(np.stack([verm, verde, azul], -1).reshape(-1, 1, 3)).reshape(-1, 3)
    luz = np.interp(c[:, 0], np.percentile(a[:, 0], q), np.percentile(b[:, 0], q))
    (ca, ha), (cb, hb), (cc, hc) = polar(a), polar(b), polar(c)
    peso, giro, ganho = 1e-3, 0.0, 1e-3
    for f in FAMILIAS:
        w = lambda h, s: np.exp(-((gira(h - f) / 22.0) ** 2)) * np.clip(s / 12.0, 0, 1)
        wa, wb, wc = w(ha, ca), w(hb, cb), w(hc, cc)
        if wa.sum() < 300 or wb.sum() < 300:
            continue
        dg = np.clip((gira(hb - f) * wb).sum() / wb.sum() - (gira(ha - f) * wa).sum() / wa.sum(), -14, 14)
        s = np.clip(((cb * wb).sum() / wb.sum()) / ((ca * wa).sum() / wa.sum()), 0.85, 1.6)
        peso, giro, ganho = peso + wc, giro + wc * dg, ganho + wc * s
        print(f"tom {f:3d}: giro {dg:+.1f}, saturação x{s:.2f}")
    h = np.radians(hc + k * giro / peso)
    s = cc * (1 + k * (ganho / peso - 1))
    r = np.stack([c[:, 0] + k * np.clip(luz - c[:, 0], -14, 14), s * np.cos(h), s * np.sin(h)], 1)
    rgb = np.clip(cv2.cvtColor(r.reshape(-1, 1, 3).astype(np.float32), cv2.COLOR_LAB2RGB).reshape(-1, 3), 0, 1)
    with open(saida, "w") as f:
        f.write(f'TITLE "Eu Catolico"\nLUT_3D_SIZE {N}\n')
        f.writelines("%.5f %.5f %.5f\n" % tuple(x) for x in rgb)


main()
