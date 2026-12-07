# -*- coding: utf-8 -*-
"""교과서 그림 다시 만들기: python src/make_figs.py (hs2b 폴더에서)"""
import fitz, json, sys, os
from PIL import Image
sys.path.insert(0, "src"); from figs_spec import FIGS; from clean_teacher import clean
d = fitz.open(r"C:\Users\강현\Downloads\948573886-동아출판-22개정-고등-한국사2-선생님교과서-전체.pdf")
d2 = fitz.open(d.name)  # 그림 퀴즈용: 그림 속 캡션(▲ …)까지 지운 판
os.makedirs("img/q", exist_ok=True)
def strip_captions(pg, box):
    for b in pg.get_text("blocks"):
        r = fitz.Rect(b[:4]); t = b[4].strip()
        if r.intersects(box):  # 그림 퀴즈용: 그림 안의 글자(캡션·제목 딱지)를 모두 지워 정답이 보이지 않게
            pg.add_redact_annot(r)
    pg.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE, graphics=fitz.PDF_REDACT_LINE_ART_NONE)
done2 = set()
done, out, cnt, total = set(), [], {}, 0
for p, box, l, after, cap in FIGS:
    pg = d[p - 1]
    if p not in done: clean(pg); done.add(p)
    r = fitz.Rect(*box) & pg.rect
    pix = pg.get_pixmap(matrix=fitz.Matrix(3, 3), clip=r)
    im = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
    if im.width > 1400: im = im.resize((1400, round(im.height * 1400 / im.width)), Image.LANCZOS)
    cnt[p] = cnt.get(p, 0) + 1; name = f"img/p{p}_{cnt[p]}.jpg"
    im.save(name, quality=80, optimize=True, progressive=True); total += os.path.getsize(name)
    pg2 = d2[p - 1]
    if p not in done2: clean(pg2); done2.add(p)
    strip_captions(pg2, r)
    pix2 = pg2.get_pixmap(matrix=fitz.Matrix(3, 3), clip=r)
    im2 = Image.frombytes("RGB", (pix2.width, pix2.height), pix2.samples)
    if im2.width > 1400: im2 = im2.resize((1400, round(im2.height * 1400 / im2.width)), Image.LANCZOS)
    im2.thumbnail((900, 900)); im2.save(name.replace("img/", "img/q/"), quality=76, optimize=True, progressive=True)
    out.append({"l": l, "after": after, "src": name, "cap": cap, "p": p, "w": im.width, "h": im.height, "pw": round(r.width)})
open("figs.js", "w", encoding="utf-8").write("/* 교과서 그림 (src/make_figs.py로 생성) */\nwindow.FIGS = " + json.dumps(out, ensure_ascii=False, indent=0) + ";\n")
print(len(out), "figs", round(total / 1e6, 2), "MB")
