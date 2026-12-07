# -*- coding: utf-8 -*-
"""선생님용 PDF 페이지에서 교사용 주석(분홍·파랑 글자, 반투명 흰 상자, 예시 답안 딱지, 파란 연결선)을 지운다."""
import fitz, statistics
PINK, BLUE = 0xe0048c, 0x689e
def rgb(c): return tuple(round(x, 2) for x in c) if c else None
def near(c, hexv, tol=.08):
    if not c: return False
    t = ((hexv >> 16) & 255) / 255, ((hexv >> 8) & 255) / 255, (hexv & 255) / 255
    return all(abs(a - b) < tol for a, b in zip(c, t))
def clean(pg):
    spans = []
    for b in pg.get_text("dict")["blocks"]:
        for l in b.get("lines", []):
            for s in l["spans"]:
                spans.append(s)
    teach = [fitz.Rect(s["bbox"]) for s in spans if s["color"] in (PINK, BLUE)]
    kill = []
    for dr in pg.get_drawings():
        r = dr["rect"]; f = dr.get("fill"); c = dr.get("color"); op = dr.get("fill_opacity") or 1
        if near(f, PINK) or near(c, PINK) or near(c, BLUE) or near(f, BLUE):
            kill.append(r); continue
        if f and min(f) > .9 and op < 1 and any(r.intersects(t) for t in teach):
            kill.append(r)
    # 분홍 딱지 위 흰 글자(예시 답안·활동 안내 등)
    badges = [r for r in kill]
    for s in spans:
        if s["color"] == 0xffffff and any(fitz.Rect(s["bbox"]).intersects(b) for b in badges):
            teach.append(fitz.Rect(s["bbox"]))
    for r in kill: pg.add_redact_annot(r + (-.5, -.5, .5, .5))
    pg.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE, graphics=fitz.PDF_REDACT_LINE_ART_REMOVE_IF_COVERED, text=fitz.PDF_REDACT_TEXT_NONE)
    for r in teach: pg.add_redact_annot(r)
    pg.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE, graphics=fitz.PDF_REDACT_LINE_ART_NONE)
