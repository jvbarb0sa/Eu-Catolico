"""pinta.py modelo/ pedidos.json: pinta em lote, na própria máquina, sem serviço pago.

modelo/ é a pasta do FLUX.2 [klein] 4B (Apache 2.0). Cada pedido: {out, w, h, seed, prompt, refs?: [...], steps?: 4}.
Com {fonte, mascara} no lugar de refs, repinta só a parte branca da máscara. Pula o que já existe."""
import gc
import json
import os
import sys
import time

import torch
from diffusers import AutoencoderKLFlux2, Flux2KleinInpaintPipeline, Flux2KleinPipeline, Flux2Transformer2DModel
from PIL import Image
from transformers import AutoModelForCausalLM, AutoTokenizer

M, lista = sys.argv[1:3]
torch.set_grad_enabled(False)
pedidos = [p for p in json.load(open(lista)) if not os.path.exists(p["out"])]
abre = lambda a: Image.open(a).convert("RGB")

# o codificador de texto sai da memória antes de o pintor entrar
txt = AutoModelForCausalLM.from_pretrained(f"{M}/text_encoder", dtype=torch.bfloat16, low_cpu_mem_usage=True)
tok = AutoTokenizer.from_pretrained(f"{M}/tokenizer")
cod = Flux2KleinPipeline.from_pretrained(M, text_encoder=txt, tokenizer=tok, transformer=None, vae=None, torch_dtype=torch.bfloat16)
texto = {q: cod.encode_prompt(prompt=q)[0] for q in {p["prompt"] for p in pedidos}}
del cod, txt
gc.collect()

rede = Flux2Transformer2DModel.from_pretrained(f"{M}/transformer", torch_dtype=torch.bfloat16, low_cpu_mem_usage=True)
vae = AutoencoderKLFlux2.from_pretrained(f"{M}/vae", torch_dtype=torch.float32)
pinta = Flux2KleinPipeline.from_pretrained(M, text_encoder=None, tokenizer=tok, transformer=rede, vae=vae)
de, para = vae.decode, vae.encode
vae.decode = lambda z, *a, **k: de(z.float(), *a, **k)
vae.encode = lambda x, *a, **k: para(x.float(), *a, **k)
retoca = Flux2KleinInpaintPipeline(**pinta.components)

for p in pedidos:
    t = time.time()
    base = dict(prompt_embeds=texto[p["prompt"]], width=p["w"], height=p["h"], num_inference_steps=p.get("steps", 4), guidance_scale=1.0,
                generator=torch.Generator().manual_seed(p["seed"]))
    if "mascara" in p:
        r = retoca(image=abre(p["fonte"]), mask_image=Image.open(p["mascara"]).convert("L"), strength=1.0, **base)
    else:
        r = pinta(image=[abre(a) for a in p.get("refs", [])] or None, **base)
    r.images[0].save(p["out"])
    print(p["out"], f"{time.time() - t:.0f}s", flush=True)
