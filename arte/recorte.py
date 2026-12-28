"""Ferramentas de recorte das camadas pintadas. Só separa e completa pintura que já existe: não desenha nada."""
import cv2
import numpy as np
from pymatting import estimate_alpha_cf, estimate_foreground_ml


def le(p):
    return cv2.cvtColor(cv2.imread(p), cv2.COLOR_BGR2RGB).astype(np.float64) / 255.0


def alinha(img, base, fora):
    """corrige o pequeno desvio que a edição da pintura causa, medindo só onde nada mudou (fora = máscara 0/1)"""
    g = lambda x: cv2.cvtColor((x * 255).astype(np.uint8), cv2.COLOR_RGB2GRAY)
    m = np.eye(2, 3, dtype=np.float32)
    try:
        _, m = cv2.findTransformECC(g(base), g(img), m, cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), (fora * 255).astype(np.uint8), 5)
    except cv2.error:
        pass
    h, w = base.shape[:2]
    r = cv2.warpAffine(img, m, (w, h), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REFLECT)
    # iguala a cor, também só onde nada mudou
    f = fora > 0.5
    for c in range(3):
        a, b = r[..., c][f], base[..., c][f]
        k = np.clip(b.std() / (a.std() + 1e-6), 0.8, 1.25)
        r[..., c] = (r[..., c] - a.mean()) * k + b.mean()
    return np.clip(r, 0, 1)


def fosco(img, mascara, dentro=5, borda=7):
    """transparência fina da borda (cabelo, fios da rede) a partir de uma máscara dura"""
    m = (mascara > 0.5).astype(np.uint8)
    e = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * n + 1, 2 * n + 1))
    tri = np.full(m.shape, 0.5)
    tri[cv2.erode(m, e(dentro)) == 1] = 1
    tri[cv2.dilate(m, e(borda)) == 0] = 0
    a = estimate_alpha_cf(img, tri)
    a = np.clip((a - 0.06) / 0.88, 0, 1)
    return a, estimate_foreground_ml(img, a)


def completa(img, buraco, raio=5):
    """continua a pintura para dentro do buraco (0/1), para a paralaxe nunca mostrar um vazio"""
    u = cv2.inpaint((np.clip(img, 0, 1) * 255).astype(np.uint8), (buraco > 0.5).astype(np.uint8), raio, cv2.INPAINT_TELEA)
    return u.astype(np.float64) / 255.0


def poligono(tam, pontos, suave=0):
    m = np.zeros(tam, np.uint8)
    cv2.fillPoly(m, [np.round(np.array(pontos)).astype(np.int32)], 255, cv2.LINE_AA)
    m = m / 255.0
    return cv2.GaussianBlur(m, (0, 0), suave) if suave else m


def salva(p, rgb, a=None, q=92):
    im = (np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8)[..., ::-1]
    if a is not None:
        im = np.dstack([im, (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)])
    cv2.imwrite(p, im, [cv2.IMWRITE_WEBP_QUALITY, q])
