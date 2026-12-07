(() => {
  "use strict";
  const LESSONS = window.LESSONS, CHAPTERS = window.CHAPTERS, EXTRA = window.QUIZ;
  const $ = (s, r = document) => r.querySelector(s);
  const main = $("#main");
  const byId = Object.fromEntries(LESSONS.map(l => [l.id, l]));
  const chOf = id => CHAPTERS.find(c => c.id === id);

  /* ── 저장소 (실패해도 동작) ── */
  const store = {
    get(k, d) { try { const v = localStorage.getItem("hs2b-" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem("hs2b-" + k, JSON.stringify(v)); } catch {} }
  };

  /* ── 테마 · 가리기 ── */
  const root = document.documentElement;
  const theme = store.get("theme", null);
  if (theme) root.dataset.theme = theme;
  $("#themeBtn").addEventListener("click", () => {
    const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    root.dataset.theme = dark ? "light" : "dark";
    store.set("theme", root.dataset.theme);
  });
  const censorBtn = $("#censorBtn");
  function setCensor(on) {
    document.body.classList.toggle("censor", on);
    censorBtn.setAttribute("aria-pressed", String(on));
    document.querySelectorAll(".term.open").forEach(t => t.classList.remove("open"));
    store.set("censor", on);
  }
  censorBtn.addEventListener("click", () => setCensor(!document.body.classList.contains("censor")));
  setCensor(store.get("censor", false));

  /* 핵심 용어 클릭 → 가리기 모드에서 펼치기 */
  main.addEventListener("click", e => {
    const t = e.target.closest(".term");
    if (t && document.body.classList.contains("censor")) t.classList.toggle("open");
    const b = e.target.closest(".blank");
    if (b) b.classList.add("open");
  });
  main.addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches(".term,.blank")) { e.preventDefault(); e.target.click(); }
  });

  /* ── 텍스트 처리 ── */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = s => String(s ?? "").replace(/\[\[(.+?)\]\]/g, '<span class="term" tabindex="0">$1</span>');
  const plain = s => String(s).replace(/\[\[(.+?)\]\]/g, "$1").replace(/<[^>]+>/g, "");

  /* ── 차트 ── */
  const PAL = ["var(--c1)", "var(--c2)", "var(--c3)", "var(--c4)", "var(--c5)"];
  const nf = n => Number(n).toLocaleString("ko-KR");
  function legend(names) { return `<div class="legend">${names.map((n, i) => `<span><i style="background:${PAL[i]}"></i>${esc(n)}</span>`).join("")}</div>`; }

  function barsChart(b) {
    if (b.series.length === 1) { // 가로 막대 (값 차이가 큰 경우)
      const max = Math.max(...b.data[0]);
      return `<div class="hval">${b.cats.map((c, i) => `<div class="lab">${esc(c)}</div><div><div class="track"><div class="fill" style="width:${Math.max(1, b.data[0][i] / max * 100)}%"></div></div><span class="v">${nf(b.data[0][i])}${b.unit ? " " + esc(b.unit) : ""}</span></div>`).join("")}</div>`;
    }
    const W = 640, H = 240, pl = 44, pb = 34, pt = 18, n = b.cats.length, s = b.series.length;
    const max = Math.max(...b.data.flat()) * 1.12;
    const gw = (W - pl) / n, bw = Math.min(26, (gw - 14) / s);
    const y = v => pt + (H - pt - pb) * (1 - v / max);
    let g = "";
    for (let k = 0; k <= 4; k++) { const v = max / 4 * k, yy = y(v); g += `<line x1="${pl}" x2="${W}" y1="${yy}" y2="${yy}" stroke="var(--line)" stroke-width="1"/><text x="${pl - 6}" y="${yy + 4}" font-size="11" text-anchor="end">${nf(Math.round(v))}</text>`; }
    b.cats.forEach((c, i) => {
      const x0 = pl + gw * i + (gw - bw * s) / 2;
      b.series.forEach((_, j) => {
        const v = b.data[j][i], x = x0 + bw * j;
        g += `<rect x="${x}" y="${y(v)}" width="${bw - 2}" height="${H - pb - y(v)}" fill="${PAL[j]}" rx="1"><title>${esc(c)} ${esc(b.series[j])}: ${nf(v)}</title></rect><text x="${x + (bw - 2) / 2}" y="${y(v) - 4}" font-size="10.5" text-anchor="middle">${nf(v)}</text>`;
      });
      g += `<text x="${pl + gw * i + gw / 2}" y="${H - pb + 18}" font-size="12" text-anchor="middle">${esc(c)}</text>`;
    });
    return `${legend(b.series)}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(b.title)}">${g}</svg>`;
  }
  function comboChart(b) {
    const W = 640, H = 260, pl = 48, pr = 44, pb = 30, pt = 22, n = b.cats.length;
    const bmax = 2000, lmax = 1;
    const gw = (W - pl - pr) / n, bw = gw * .55;
    const yb = v => pt + (H - pt - pb) * (1 - v / bmax), yl = v => pt + (H - pt - pb) * (1 - v / lmax);
    let g = "";
    for (let k = 0; k <= 4; k++) { const yy = pt + (H - pt - pb) * k / 4; g += `<line x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${pl - 6}" y="${yy + 4}" font-size="11" text-anchor="end">${nf(bmax * (1 - k / 4))}</text><text x="${W - pr + 6}" y="${yy + 4}" font-size="11">${(lmax * (1 - k / 4)).toFixed(2)}</text>`; }
    let pts = [];
    b.cats.forEach((c, i) => {
      const cx = pl + gw * i + gw / 2, v = b.bar.data[i], lv = b.line.data[i];
      g += `<rect x="${cx - bw / 2}" y="${yb(v)}" width="${bw}" height="${H - pb - yb(v)}" fill="var(--c3)" opacity=".75"><title>${c}년 생산량 ${nf(v)}만 석</title></rect><text x="${cx}" y="${yb(v) - 4}" font-size="10" text-anchor="middle">${nf(v)}</text><text x="${cx}" y="${H - pb + 17}" font-size="11.5" text-anchor="middle">${c}</text>`;
      pts.push([cx, yl(lv), lv]);
    });
    g += `<polyline points="${pts.map(p => p[0] + "," + p[1]).join(" ")}" fill="none" stroke="var(--c1)" stroke-width="2.5"/>`;
    pts.forEach(p => { g += `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="var(--card)" stroke="var(--c1)" stroke-width="2"/><text x="${p[0]}" y="${p[1] + 17}" font-size="10.5" text-anchor="middle" font-weight="700" style="fill:var(--c1)">${p[2].toFixed(2)}</text>`; });
    return `<div class="legend"><span><i style="background:var(--c3)"></i>${esc(b.bar.name)} (왼쪽 눈금)</span><span><i style="background:var(--c1)"></i>${esc(b.line.name)} (오른쪽 눈금)</span></div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(b.title)}">${g}</svg>`;
  }
  function stackChart(groups) {
    const names = [...new Set(groups.flatMap(g => g.parts.map(p => p[0])))];
    const col = n => PAL[names.indexOf(n)];
    return legend(names) + `<div class="hbar">${groups.map(g => `<div class="lab">${esc(g.label)}</div><div class="row">${g.parts.map(([n, v]) => `<div class="seg${names.indexOf(n) === 4 ? " lt" : ""}" style="width:${v}%;background:${col(n)}" title="${esc(n)} ${v}%">${v >= 7 ? v + "%" : ""}</div>`).join("")}</div>`).join("")}</div>`
      + `<p style="font-size:12.5px;color:var(--muted);margin:8px 0 0">${groups.map(g => esc(g.label) + ": " + g.parts.map(([n, v]) => `${esc(n)} ${v}%`).join(", ")).join(" / ")}</p>`;
  }

  /* ── 블록 렌더러 ── */
  let checkCounter = 0;
  const R = {
    q: b => `<div class="qbox">${b.items.map(x => `<div>${esc(x)}</div>`).join("")}</div>`,
    h: (b, i) => `<h2 class="sec" id="s${i}">${esc(b.text)}</h2>`,
    p: b => `<p>${fmt(b.html)}</p>`,
    list: b => `${b.title ? `<div class="blk-title">${esc(b.title)}</div>` : ""}<ul class="bul">${b.items.map(x => `<li>${fmt(x)}</li>`).join("")}</ul>`,
    source: b => `<figure class="source" style="margin-left:0;margin-right:0"><span class="lab">사료</span><h4>${esc(b.title)}</h4><div class="body">${fmt(b.body)}</div><figcaption class="from">- ${esc(b.from)} -</figcaption></figure>`,
    tmi: b => `<aside class="tmi">${fmt(b.html)}</aside>`,
    memo: b => `<div class="memo">${fmt(b.html)}</div>`,
    table: b => `<div class="tbl-wrap"><table>${b.caption ? `<caption>${esc(b.caption)}</caption>` : ""}<thead><tr>${b.head.map(h => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${b.rows.map(r => `<tr>${r.map(c => `<td>${fmt(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`,
    compare: b => `${b.title ? `<div class="cmp-title">${esc(b.title)}</div>` : ""}<div class="cmp">${[b.left, b.right].map(s => `<div><h4>${fmt(s.title)}</h4><ul>${s.items.map(x => `<li>${fmt(x)}</li>`).join("")}</ul></div>`).join("")}</div>`,
    compare2: b => `<div class="tbl-wrap cmp2"><table><caption>${esc(b.title)}</caption><thead><tr><th scope="col">분야</th><th scope="col">말로는 (명분)</th><th scope="col">실제로는</th></tr></thead><tbody>${b.rows.map(r => `<tr>${r.map(c => `<td>${fmt(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`,
    compare3: b => `<div class="cmp3">${b.items.map(x => `<div><h4>${fmt(x.h)}</h4><p class="who">${esc(x.who)}</p><p class="wd">${esc(x.whoDesc)}</p><p class="claim">${esc(x.claim)}</p><p class="q">${esc(x.src)}</p><dl><dt class="p">강점</dt><dd>${esc(x.plus)}</dd><dt class="m">약점</dt><dd>${esc(x.minus)}</dd></dl></div>`).join("")}</div>`,
    cards: b => `${b.title ? `<div class="blk-title">${esc(b.title)}</div>` : ""}<div class="cards">${b.items.map(x => `<div><h4>${fmt(x.h)}</h4><p>${fmt(x.b)}</p></div>`).join("")}</div>`,
    people: b => `<div class="people">${b.items.map(x => `<div class="person"><div class="n">${esc(x.n)}</div><div class="d">${fmt(x.d)}</div></div>`).join("")}</div>`,
    flow: b => `${b.title ? `<div class="blk-title">${esc(b.title)}</div>` : ""}<ol class="flow">${b.items.map(x => `<li>${fmt(x)}</li>`).join("")}</ol>`,
    flowline: b => `<div class="flowline">${b.items.map(x => `<span>${esc(x)}</span>`).join("<i>→</i>")}</div>`,
    tree: b => `<div class="tree">${b.items.map(x => `<div><div class="h">${fmt(x.h)}</div><div class="s">${fmt(x.sub)}</div></div>`).join("")}</div>`,
    diagram: b => fmt(b.html),
    timeline: b => `<ul class="tl">${b.items.map(([y, e]) => `<li><span class="y">${esc(y)}</span><span>${fmt(e)}</span></li>`).join("")}</ul>`,
    conf: b => `<div class="conf">${b.items.map(x => `<div><div class="y">${esc(x.y)}</div><div><h4>${fmt(x.n)}</h4>${x.who ? `<div class="w">${esc(x.who)}</div>` : ""}<p>${fmt(x.what)}</p></div></div>`).join("")}</div>`,
    think: b => `<details class="think"><summary><span class="k">생각 키우기</span><span>${esc(b.q)}</span><span class="open-hint">답 보기</span></summary><div class="ans">${fmt(b.a)}</div></details>`,
    check: b => {
      checkCounter++;
      return `<section class="check" aria-label="확인하기"><h4>확인하기</h4><ol>${b.items.map(x => {
        const q = esc(x.q).replace("( ___ )", `<span class="blank" tabindex="0" role="button" aria-label="빈칸, 눌러서 정답 보기">${esc(x.a)}</span>`)
          .replace("(O/X)", `<span class="blank" tabindex="0" role="button" aria-label="O 또는 X, 눌러서 정답 보기">${esc(x.a)}</span>`);
        return `<li>${q}</li>`;
      }).join("")}</ol><div class="all"><button class="btn small ghost" type="button" data-reveal>정답 모두 보기</button></div></section>`;
    },
    more: b => `<div class="more"><b>질문 더하기</b><ul>${b.items.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>`,
    bars: b => `<figure class="chart" style="margin-left:0;margin-right:0"><h4>${esc(b.title)}${b.unit ? ` <small style="font-weight:400;color:var(--muted)">(단위: ${esc(b.unit)})</small>` : ""}</h4>${barsChart(b)}<figcaption class="src">${esc(b.src)}</figcaption></figure>`,
    combo: b => `<figure class="chart" style="margin-left:0;margin-right:0"><h4>${esc(b.title)}</h4>${comboChart(b)}<figcaption class="src">${esc(b.src)}</figcaption></figure>`,
    stack: b => `<figure class="chart" style="margin-left:0;margin-right:0"><h4>${esc(b.title)}</h4>${stackChart(b.groups)}<figcaption class="src">${esc(b.src)}</figcaption></figure>`,
    pie: b => `<figure class="chart" style="margin-left:0;margin-right:0"><h4>${esc(b.title)}</h4>${stackChart([{ label: "수감자 직업", parts: b.parts }])}<figcaption class="src">${esc(b.src)}</figcaption></figure>`
  };

  /* ── 교과서 그림 ── */
  const FIGS = window.FIGS || [];
  const figHtml = f => `<figure class="fig" style="--w:${Math.min(Math.round(f.pw * 1.35), 760)}px"><button type="button" class="fig-btn" data-full="${f.src}" data-cap="${esc(f.cap)} (교과서 ${f.p}쪽)" aria-label="크게 보기: ${esc(f.cap)}"><img src="${f.src}" width="${f.w}" height="${f.h}" loading="lazy" alt="${esc(f.cap)}"></button><figcaption>${esc(f.cap)} <span class="fp">교과서 ${f.p}쪽</span></figcaption></figure>`;
  const figGroup = fs => fs.length ? `<div class="figs">${fs.map(figHtml).join("")}</div>` : "";
  function figSlots(l) {
    const slots = { top: [], end: [] };
    FIGS.filter(f => f.l === l.id).forEach(f => {
      if (!f.after) return slots.top.push(f);
      const i = l.blocks.findIndex(b => JSON.stringify(b).includes(f.after));
      (slots[i < 0 ? "end" : i] = slots[i < 0 ? "end" : i] || []).push(f);
    });
    return slots;
  }
  const lb = document.getElementById("lightbox");
  main.addEventListener("click", e => {
    const b = e.target.closest(".fig-btn"); if (!b || !lb) return;
    lb.querySelector("img").src = b.dataset.full; lb.querySelector("img").alt = b.dataset.cap;
    lb.querySelector(".lb-cap").textContent = b.dataset.cap; lb.showModal();
  });
  if (lb) lb.addEventListener("click", e => { if (e.target === lb || e.target.closest(".lb-close") || e.target.tagName === "IMG") lb.close(); });

  /* ── 학습 순서: 교과서 순(단원 페이지) / 시간 순(시기별 페이지) ── */
  const TP = window.TIME_PAGES || [];
  const tpById = Object.fromEntries(TP.map(p => [p.id, p]));
  const tpOf = lid => (TP.find(p => p.segs.some(g => g.l === lid)) || TP[0]).id;
  const orderMode = () => store.get("order", "book");
  const lessonGroups = () => CHAPTERS.map(c => ({ no: c.no, title: c.title, ls: LESSONS.filter(l => l.ch === c.id) }));
  const orderedLessons = () => LESSONS;
  const orderToggle = () => `<div class="order-tg" role="group" aria-label="학습 순서">${[["book", "교과서 순"], ["time", "시간 순"]].map(([v, t]) => `<button type="button" data-order="${v}" aria-pressed="${orderMode() === v}">${t}</button>`).join("")}</div>`;
  main.addEventListener("click", e => {
    const b = e.target.closest("[data-order]"); if (!b) return;
    store.set("order", b.dataset.order);
    const h = location.hash;
    if (b.dataset.order === "time" && h.startsWith("#/l/")) location.hash = "#/tp/" + tpOf(h.split("/")[2]);
    else if (b.dataset.order === "book" && h.startsWith("#/tp/")) location.hash = "#/l/" + ((tpById[h.split("/")[2]] || TP[0]).segs[0].l);
    else route();
  });
  const SIDE_LABEL = { j: "정부·권력", k: "시민·정치 세력", w: "세계", m: "기억·정리" };
  // 단원 첫머리 사진을 내용이 맞는 블록 앞에 놓기 (시간 순 페이지 전용)
  const TOP_AT = {};

  /* ── 홈 ── */
  const EVENTS = [
    [1945, "8·15 광복", "m1-2"], [1948, "대한민국 정부 수립", "m1-5"], [1950, "6·25 전쟁", "m2-1"], [1953, "정전 협정", "m2-1"],
    [1954, "사사오입 개헌", "m2-3"], [1960, "4·19 혁명", "m3-1"], [1961, "5·16 군사 정변", "m3-2"], [1965, "한·일 협정", "m3-2"],
    [1969, "3선 개헌", "m3-2"], [1972, "10월 유신", "m3-2"], [1979, "부·마 · 10·26", "m3-2"], [1980, "5·18", "m3-3"], [1987, "6월 민주 항쟁", "m3-4"]
  ];
  function home() {
    const done = store.get("done", {});
    const ticks = EVENTS.map(([y, t, id], i) => {
      const left = (y - 1945) / 42 * 100, h = [16, 44, 72, 100][i % 4];
      return `<a class="ruler-tick" href="#/l/${id}" style="left:${left}%"><span class="lbl"><span class="y">${y}</span> ${esc(t)}</span><span class="stem" style="height:${h}px"></span></a>`;
    }).join("");
    const nTerms = LESSONS.reduce((s, l) => s + (JSON.stringify(l.blocks).match(/\[\[/g) || []).length, 0);
    main.innerHTML = `
      <section class="hero">
        <h1>광복에서 민주화까지,<br>쉽게 따라가기<span class="yr">1945 광복 → 1987 6월 민주 항쟁</span></h1>
        <p class="lead">동아출판 한국사2 교과서 74~111쪽(95쪽 제외)을 쌤이 옆에서 설명해 주듯 풀어 놨어. 위의 <b>가리기</b> 버튼을 켜면 핵심 용어 ${nTerms}개가 검게 지워져. 독재 정권이 보도 지침으로 기사를 지웠던 것처럼. 하나씩 눌러서 되살리면서 외우면 돼.</p>
        <div class="ruler" aria-label="1945년부터 1987년까지 주요 사건 연표">
          <div class="ruler-track">${ticks}</div>
          <div class="ruler-years"><span>1945</span><span>1960</span><span>1972</span><span>1987</span></div>
          <div class="ruler-eras" style="grid-template-columns:7.1% 28.6% 45.2% 19.1%"><span>군정</span><span>이승만 정부</span><span>4·19 · 박정희 정부</span><span>신군부</span></div>
        </div>
        <div class="home-actions">
          <a class="btn" href="#/l/${LESSONS[0].id}">처음부터 공부하기</a>
          <a class="btn ghost" href="#/quiz">퀴즈 풀기</a>
        </div>
      </section>
      <div class="howto">
        <div><h3>1. 읽기</h3><p>단원마다 '쌤 한 줄 요약' → 본문 → 사료 → 외우는 법 순서야.</p></div>
        <div><h3>2. 가리고 떠올리기</h3><p>가리기를 켜고 검은 띠를 눌러 답을 확인해. 확인하기 빈칸도 눌러야 보여.</p></div>
        <div><h3>3. 퀴즈로 굳히기</h3><p>교과서 확인하기 + 추가 문제. 틀린 문제는 따로 모아 다시 풀 수 있어.</p></div>
      </div>
      <div class="list-head"><h2>단원 목록</h2>${orderToggle()}</div>
      ${orderMode() === "time" ? `<p class="order-note">시간 순: 교과서 내용을 시기별 페이지 ${TP.length}개로 다시 엮었어. 같은 시기에 권력이 한 일과 시민이 맞선 일이 한 페이지에 이어서 나와.</p>
      <section class="chap"><ul class="lessons tp-list">${TP.map(p => `<li><a href="#/tp/${p.id}"><span class="tag">${esc(p.years)}</span><span><span class="t">${esc(p.title)}</span><span class="s">${p.segs.map(g => esc(g.t.split(" — ")[0])).join(" · ")}</span></span><span class="meta">${p.segs.length}개 구간</span></a></li>`).join("")}</ul></section>` : lessonGroups().map(c => {
        const ls = c.ls;
        return `<section class="chap"><div class="chap-h"><span class="no">${esc(c.no)}</span><h2>${esc(c.title)}</h2></div><ul class="lessons">${ls.map(l => `<li><a href="#/l/${l.id}"><span class="tag">${esc(l.tag)}</span><span><span class="t">${esc(l.title)}</span>${done[l.id] ? '<span class="done-dot" title="다 읽음"></span><span class="sr" style="position:absolute;left:-9999px">다 읽음</span>' : ""}<span class="s">${esc(l.special ? l.special + " · " : "")}${esc(l.years)}</span></span><span class="meta">${esc(l.pages)}</span></a></li>`).join("")}</ul></section>`;
      }).join("")}`;
  }

  /* ── 시간 순 학습 페이지 ── */
  function timeLesson(id) {
    const pg = tpById[id] || TP[0], k = TP.indexOf(pg), prev = TP[k - 1], next = TP[k + 1];
    const side = orderToggle() + `<h4>시간 순 학습</h4>` + TP.map(p => `<a href="#/tp/${p.id}"${p === pg ? ' aria-current="page"' : ""}><b>${esc(p.years)}</b> ${esc(p.title)}</a>`).join("");
    const opts = TP.map(p => `<option value="${p.id}"${p === pg ? " selected" : ""}>${esc(p.years)} ${esc(p.title)}</option>`).join("");
    const segHtml = (g, n) => {
      const l = byId[g.l], slots = figSlots(l);
      let body = "";
      g.b.forEach(([a, z]) => {
        for (let i = a; i <= z; i++) {
          const blk = l.blocks[i];
          if (i === (TOP_AT[l.id] || 0)) body += figGroup(slots.top);
          body += blk.t === "h" ? `<h3 class="tsub">${esc(blk.text)}</h3>` : (R[blk.t] || (() => ""))(blk, i);
          body += figGroup(slots[i] || []);
        }
      });
      return `<section class="tseg tseg-${g.s}" id="seg-${n}">
        <header class="tseg-h"><span class="tseg-y">${esc(g.y)}</span><div class="tseg-t"><span class="tseg-side">${SIDE_LABEL[g.s]}</span><h2>${esc(g.t)}</h2>
        <a class="tseg-src" href="#/l/${l.id}">교과서 ${esc(chOf(l.ch).no)}단원 ${esc(l.tag)} 「${esc(l.title)}」 · ${esc(l.pages)}</a></div></header>
        ${body}</section>`;
    };
    main.innerHTML = `
      <div class="learn">
        <nav class="side" aria-label="시간 순 학습 목록">${side}</nav>
        <article class="lesson tlesson">
          <div class="side-select"><div class="ss-row"><label for="tsel" style="font-size:13px;color:var(--muted);font-weight:600">시기 이동</label>${orderToggle()}</div><select id="tsel">${opts}</select></div>
          <header class="l-head">
            <div class="l-kicker"><span>시간 순 학습 ${k + 1} / ${TP.length}</span><span>${esc(pg.years)}</span></div>
            <h1>${esc(pg.title)}</h1>
            <p class="oneline">${esc(pg.intro)}</p>
            <ol class="tjump" aria-label="이 페이지의 구간">${pg.segs.map((g, n) => `<li><button type="button" data-jump="seg-${n}" class="tj-${g.s}"><span class="y">${esc(g.y)}</span><span class="e">${esc(g.t.split(" — ")[0])}</span></button></li>`).join("")}</ol>
            <p class="tlegend"><span class="lg lg-j">정부·권력</span><span class="lg lg-k">시민·정치 세력</span><span class="lg lg-w">세계</span><span class="lg lg-m">기억·정리</span></p>
            <div class="censor-note"><span>가리기 모드: 검은 띠를 눌러 용어를 떠올려 봐.</span><button type="button" data-openall>이 페이지 전부 펼치기</button></div>
          </header>
          ${pg.segs.map(segHtml).join("")}
          <footer class="l-foot">
            <a class="btn" href="#/quiz">퀴즈 풀러 가기</a>
            <div class="nav">${prev ? `<a class="btn ghost small" href="#/tp/${prev.id}">이전: ${esc(prev.years)} ${esc(prev.title)}</a>` : ""}${next ? `<a class="btn ghost small" href="#/tp/${next.id}">다음: ${esc(next.years)} ${esc(next.title)}</a>` : ""}</div>
          </footer>
        </article>
      </div>`;
    $("#tsel").addEventListener("change", e => { location.hash = "#/tp/" + e.target.value; });
    main.querySelectorAll("[data-reveal]").forEach(btn => btn.addEventListener("click", () => btn.closest(".check").querySelectorAll(".blank").forEach(x => x.classList.add("open"))));
    main.querySelector("[data-openall]").addEventListener("click", () => main.querySelectorAll(".term").forEach(t => t.classList.add("open")));
    main.querySelectorAll("[data-jump]").forEach(b => b.addEventListener("click", () => { const t = document.getElementById(b.dataset.jump); if (t) t.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }));
  }

  /* ── 학습 ── */
  function lesson(id) {
    const l = byId[id] || LESSONS[0];
    const ORD = orderedLessons(), idx = ORD.indexOf(l), prev = ORD[idx - 1], next = ORD[idx + 1];
    const done = store.get("done", {});
    const side = orderToggle() + lessonGroups().map(c => `<h4>${esc(c.no)}. ${esc(c.title)}</h4>${c.ls.map(x => `<a href="#/l/${x.id}"${x.id === l.id ? ' aria-current="page"' : ""}>${esc(x.tag)} ${esc(x.title)}${done[x.id] ? ' <span class="done-dot" aria-label="다 읽음"></span>' : ""}</a>`).join("")}`).join("");
    const opts = ORD.map(x => `<option value="${x.id}"${x.id === l.id ? " selected" : ""}>${esc(x.tag)} ${esc(x.title)}</option>`).join("");
    const nq = quizPool().filter(q => q.l === l.id).length;
    const slots = figSlots(l);
    main.innerHTML = `
      <div class="learn">
        <nav class="side" aria-label="단원 목록">${side}</nav>
        <article class="lesson">
          <div class="side-select"><div class="ss-row"><label for="lsel" style="font-size:13px;color:var(--muted);font-weight:600">단원 이동</label>${orderToggle()}</div><select id="lsel">${opts}</select></div>
          <header class="l-head">
            <div class="l-kicker"><span>${esc(chOf(l.ch).no)}. ${esc(chOf(l.ch).title)}</span>${l.special ? `<span class="sp">${esc(l.special)}</span>` : ""}<span>교과서 ${esc(l.pages)}</span></div>
            <h1>${esc(l.title)}</h1>
            <p class="oneline">${fmt(l.oneLine)}</p>
            ${l.timeline ? `<ol class="mini-tl" aria-label="연표">${l.timeline.map(([y, e]) => `<li><span class="y">${esc(y)}</span><span class="e">${esc(e)}</span></li>`).join("")}</ol>` : ""}
            <div class="censor-note"><span>가리기 모드: 검은 띠를 눌러 용어를 떠올려 봐.</span><button type="button" data-openall>이 페이지 전부 펼치기</button></div>
          </header>
          ${figGroup(slots.top)}
          ${l.blocks.map((b, i) => (R[b.t] || (() => ""))(b, i) + figGroup(slots[i] || [])).join("")}
          ${figGroup(slots.end)}
          <footer class="l-foot" id="lfoot">
            <a class="btn" href="#/quiz/${l.id}">이 단원 퀴즈 ${nq}문제</a>
            <div class="nav">${prev ? `<a class="btn ghost small" href="#/l/${prev.id}">이전: ${esc(prev.title)}</a>` : ""}${next ? `<a class="btn ghost small" href="#/l/${next.id}">다음: ${esc(next.title)}</a>` : ""}</div>
          </footer>
        </article>
      </div>`;
    $("#lsel").addEventListener("change", e => { location.hash = "#/l/" + e.target.value; });
    main.querySelectorAll("[data-reveal]").forEach(btn => btn.addEventListener("click", () => btn.closest(".check").querySelectorAll(".blank").forEach(x => x.classList.add("open"))));
    main.querySelector("[data-openall]").addEventListener("click", () => main.querySelectorAll(".term").forEach(t => t.classList.add("open")));
    const io = "IntersectionObserver" in window ? new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting)) { const d = store.get("done", {}); d[l.id] = 1; store.set("done", d); io.disconnect(); }
    }) : null;
    if (io) io.observe($("#lfoot"));
  }

  /* ── 시간순 보기 ── */
  const secIndex = (lid, h) => { if (!h) return -1; return byId[lid].blocks.findIndex(b => b.t === "h" && b.text.startsWith(h)); };
  const evHref = e => { const i = secIndex(e.l, e.h); return `#/l/${e.l}${i >= 0 ? "/s" + i : ""}`; };
  const ERAS = [
    { from: 1945, to: 1947, name: "1945~1947 · 광복과 분단의 시작", note: "38도선과 미·소 군정, 신탁 통치 논쟁. 통일 정부를 세우려는 노력과 단독 정부론이 맞섰어." },
    { from: 1948, to: 1953, name: "1948~1953 · 정부 수립과 6·25 전쟁", note: "남북에 각각 정부가 서고, 반공·친일 청산·농지 개혁의 과제 속에 전쟁이 터졌어." },
    { from: 1954, to: 1960, name: "1954~1960 · 이승만 독재와 4·19 혁명", note: "사사오입 개헌과 반공 독재, 원조 경제. 3·15 부정 선거에 맞선 4·19 혁명." },
    { from: 1961, to: 1979, name: "1961~1979 · 박정희 정부와 유신 체제", note: "5·16 군사 정변, 한·일 협정, 베트남 파병, 3선 개헌, 10월 유신. 그리고 부·마 민주 항쟁과 10·26." },
    { from: 1980, to: 1987, name: "1980~1987 · 신군부와 6월 민주 항쟁", note: "5·18 민주화 운동을 짓밟은 신군부. 박종철·이한열의 죽음과 6월 민주 항쟁으로 직선제를 되찾았어." }
  ];
  const SIDE = { j: "정부", w: "세계", k: "시민" };
  function timePage() {
    const TL = window.TIMELINE, filt = store.get("tfilter", "all");
    const ev = (e, tagAll) => `<a class="ev ev-${e.s}" href="${evHref(e)}">${e.s === "w" || tagAll ? `<span class="ev-tag">${SIDE[e.s]}</span>` : ""}${e.m ? `<span class="mo">${e.m}월</span>` : ""}<span class="tx">${esc(e.t)}</span></a>`;
    const yearRow = y => {
      const es = TL.filter(e => e.y === y);
      const left = es.filter(e => e.s !== "k"), right = es.filter(e => e.s === "k");
      return `<div class="yr-row" data-has="${[...new Set(es.map(e => e.s === "k" ? "k" : "j"))].join(" ")}"><div class="yr-y"><span class="term" tabindex="0">${y}</span></div><div class="yr-c yr-j">${left.map(e => ev(e)).join("") || '<span class="none"></span>'}</div><div class="yr-c yr-k">${right.map(e => ev(e)).join("") || '<span class="none"></span>'}</div><div class="yr-c yr-all">${es.map((e, i) => [e, i]).sort((p, q) => (p[0].m || 0) - (q[0].m || 0) || p[1] - q[1]).map(([e]) => ev(e, true)).join("")}</div></div>`;
    };
    const years = [...new Set(TL.map(e => e.y))];
    main.innerHTML = `
      <section class="time" data-filter="${filt}">
        <h1>시간순으로 보기</h1>
        <p class="sub">교과서는 주제별로 묶여 있어서 연도가 왔다 갔다 해. 여기선 범위 안 사건 ${TL.length}개를 1945년부터 1987년까지 한 줄로 세웠어. 같은 해에 <b>권력은 뭘 했고 시민은 어떻게 맞섰는지</b> 나란히 비교해 봐. 사건을 누르면 그 내용이 있는 학습 페이지로 가.</p>
        <div class="tfilter" role="radiogroup" aria-label="보기 범위">
          ${[["all", "전체"], ["j", "정부·세계만"], ["k", "시민·정치 세력만"]].map(([v, t]) => `<label><input type="radio" name="tf" value="${v}"${filt === v ? " checked" : ""}> ${t}</label>`).join("")}
          <span class="tf-hint">가리기를 켜면 연도가 가려져. 몇 년이었는지 떠올려 봐!</span>
        </div>
        <div class="yr-head" aria-hidden="true"><span></span><span>정부·권력 · 세계</span><span>시민·정치 세력</span></div>
        ${ERAS.map(er => `<section class="era"><header class="era-h"><h2>${esc(er.name)}</h2><p>${esc(er.note)}</p></header>${years.filter(y => y >= er.from && y <= er.to).map(yearRow).join("")}</section>`).join("")}
        <section class="era after"><header class="era-h"><h2>1987년 이후 · 기억과 진상 규명</h2><p>범위 안에 나오는 1987년 뒤의 일들.</p></header>
          <ul class="tl">${window.TIMELINE_AFTER.map(e => `<li><span class="y"><span class="term" tabindex="0">${e.y}</span></span><a href="${evHref(e)}">${esc(e.t)}</a></li>`).join("")}</ul>
        </section>
      </section>`;
    main.querySelectorAll("input[name=tf]").forEach(r => r.addEventListener("change", () => { main.querySelector(".time").dataset.filter = r.value; store.set("tfilter", r.value); }));
  }

  /* ── 퀴즈 ── */
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let POOL = null;
  function quizPool() {
    if (POOL) return POOL;
    const out = [];
    LESSONS.forEach(l => l.blocks.filter(b => b.t === "check").forEach((b, bi) => b.items.forEach((it, i) => {
      const id = `c-${l.id}-${bi}-${i}`;
      if (it.q.includes("(O/X)")) { out.push({ id, cat: "chk", l: l.id, type: "ox", q: it.q.replace(" (O/X)", ""), a: it.a === "O", ex: "교과서 확인하기 문제야.", p: l.pages, src: "확인하기" }); return; }
      const same = LESSONS.filter(x => x.ch === l.ch).flatMap(x => x.blocks.filter(z => z.t === "check").flatMap(z => z.items)).map(z => z.a);
      const all = LESSONS.flatMap(x => x.blocks.filter(z => z.t === "check").flatMap(z => z.items)).map(z => z.a);
      const ok = a => a !== it.a && a !== "O" && a !== "X" && a.length > 1;
      out.push({ id, cat: "chk", l: l.id, type: "mc", q: it.q.replace("( ___ )", "(　　　)"), ans: it.a, same: [...new Set(same)].filter(ok), all: [...new Set(all)].filter(ok), ex: "교과서 '확인하기' 문제야. 단원 페이지의 확인하기 칸에서 다시 볼 수 있어.", p: l.pages, src: "확인하기" });
    })));
    EXTRA.forEach((q, i) => out.push({ ...q, cat: "con", id: "x" + i, p: q.p + "쪽" }));
    if (window.buildGenQuiz) window.buildGenQuiz(LESSONS, window.FACTS, window.TIMELINE, window.FIGS || []).forEach(q => out.push({ type: "mc", ...q }));
    return (POOL = out);
  }

  /* 문제가 나올 때마다 보기를 새로 뽑고(확인하기 문제) 순서를 섞는다 */
  function dealChoices(q) {
    if (q.type === "ox") return { choices: ["O", "X"], correctK: q.a ? 0 : 1 };
    const want = q.n || 4;
    const fill = (right, block) => {
      const pick = [];
      for (const c of [...shuffle(q.same || []), ...shuffle(q.all || [])]) {
        if (c !== right && !pick.includes(c) && !block.includes(c)) pick.push(c);
        if (pick.length === want - 1) break;
      }
      return pick;
    };
    let right, list;
    if (q.mode === "not") {           // 옳지 않은 것 고르기: 맞는 설명 3개 + 다른 항목의 설명 1개
      right = fill(null, q.trueSet)[0];
      list = [right, ...shuffle(q.trueSet).slice(0, want - 1)];
    } else if (q.c) { right = q.c[q.a]; list = q.c; }
    else {
      right = q.ansPool ? q.ansPool[Math.random() * q.ansPool.length | 0] : q.ans;
      list = [right, ...fill(right, q.ansPool || [])];
    }
    const choices = shuffle(list);
    return { choices, correctK: choices.indexOf(right) };
  }

  let Q = null;
  function quizSetup(pre) {
    const pool = quizPool(), wrong = store.get("wrong", []);
    const CATS = window.QUIZ_CATS || [["chk", "교과서 확인하기"], ["con", "개념·비교"]];
    const savedCats = store.get("qcat", null);
    const count = id => pool.filter(q => q.l === id).length;
    const saved = store.get("qsel", null);
    const isOn = id => pre ? id === pre : (saved ? saved.includes(id) : true);
    main.innerHTML = `
      <section class="quiz">
        <h1>퀴즈</h1>
        <p class="sub">모두 ${pool.length}문제. 문제 유형과 단원을 여러 개 골라서 풀어 봐. 보기는 풀 때마다 새로 섞여.</p>
        <h2 class="qsec">문제 유형</h2>
        <div class="cats" aria-label="문제 유형">
          <label class="all-row"><input type="checkbox" data-catall> <span>모든 유형</span></label>
          ${CATS.map(([k, t]) => `<label><input type="checkbox" data-cat="${k}"${!savedCats || savedCats.includes(k) ? " checked" : ""}> <span>${esc(t)}</span><span class="cnt" data-catn="${k}"></span></label>`).join("")}
        </div>
        <h2 class="qsec">단원 범위</h2>
        <div class="scope" aria-label="문제 범위">
          <label class="all-row"><input type="checkbox" data-all> <span>전체 범위 (74~111쪽, 95쪽 제외)</span><span class="cnt">${pool.length}문제</span></label>
          ${CHAPTERS.map(c => {
            const ls = LESSONS.filter(l => l.ch === c.id);
            return `<fieldset class="sc-ch"><legend class="sr-only">${esc(c.title)}</legend>
              <label class="ch-row"><input type="checkbox" data-ch="${c.id}"> <span>${esc(c.no)}. ${esc(c.title)} 전체</span><span class="cnt">${ls.reduce((n, l) => n + count(l.id), 0)}문제</span></label>
              ${ls.map(l => `<label class="l-row"><input type="checkbox" data-l="${l.id}" data-c="${c.id}"${isOn(l.id) ? " checked" : ""}> <span>${esc(l.tag)} ${esc(l.title)}</span><span class="cnt">${count(l.id)}문제</span></label>`).join("")}
            </fieldset>`;
          }).join("")}
        </div>
        <div class="qopts">
          <label><input type="checkbox" id="qwrong"> 고른 범위에서 틀린 문제만 <span class="cnt" id="qwn"></span></label>
          <label>문제 수 <select id="qcount"><option value="10">10문제</option><option value="20">20문제</option><option value="0" selected>고른 범위 전부</option></select></label>
          <label><input type="checkbox" id="qshuf" checked> 순서 섞기</label>
        </div>
        <button class="btn" id="qstart" type="button">시작하기</button>
      </section>`;
    const lboxes = [...main.querySelectorAll("input[data-l]")];
    const cboxes = [...main.querySelectorAll("input[data-cat]")];
    const chosen = () => {
      const ids = lboxes.filter(b => b.checked).map(b => b.dataset.l);
      const cats = cboxes.filter(b => b.checked).map(b => b.dataset.cat);
      let list = pool.filter(q => ids.includes(q.l) && cats.includes(q.cat));
      const wr = list.filter(q => wrong.includes(q.id));
      if ($("#qwrong").checked) list = wr;
      return { ids, list, wr };
    };
    const sync = () => {
      main.querySelectorAll("input[data-ch]").forEach(cb => {
        const mine = lboxes.filter(b => b.dataset.c === cb.dataset.ch), on = mine.filter(b => b.checked).length;
        cb.checked = on === mine.length; cb.indeterminate = on > 0 && on < mine.length;
      });
      const all = main.querySelector("input[data-all]"), on = lboxes.filter(b => b.checked).length;
      all.checked = on === lboxes.length; all.indeterminate = on > 0 && on < lboxes.length;
      const { ids, list, wr } = chosen(), n = +$("#qcount").value;
      const callc = main.querySelector("input[data-catall]"), con = cboxes.filter(b => b.checked).length;
      callc.checked = con === cboxes.length; callc.indeterminate = con > 0 && con < cboxes.length;
      cboxes.forEach(b => { main.querySelector(`[data-catn="${b.dataset.cat}"]`).textContent = pool.filter(q => q.cat === b.dataset.cat && ids.includes(q.l)).length + "문제"; });
      $("#qwn").textContent = `(${wr.length}문제)`;
      const k = n ? Math.min(n, list.length) : list.length;
      $("#qstart").disabled = !k;
      $("#qstart").textContent = k ? `${k}문제 시작하기` : (!ids.length ? "범위를 하나 이상 골라 줘" : !con ? "문제 유형을 하나 이상 골라 줘" : "고른 범위에 틀린 문제가 없어");
      if (!pre) store.set("qsel", ids);
      store.set("qcat", cboxes.filter(b => b.checked).map(b => b.dataset.cat));
    };
    main.querySelector(".scope").addEventListener("change", e => {
      const t = e.target;
      if (t.dataset.all !== undefined) lboxes.forEach(b => b.checked = t.checked);
      else if (t.dataset.ch) lboxes.filter(b => b.dataset.c === t.dataset.ch).forEach(b => b.checked = t.checked);
      pre = null; sync();
    });
    main.querySelector(".cats").addEventListener("change", e => {
      if (e.target.dataset.catall !== undefined) cboxes.forEach(b => b.checked = e.target.checked);
      sync();
    });
    ["#qwrong", "#qcount"].forEach(sel => $(sel).addEventListener("change", sync));
    sync();
    $("#qstart").addEventListener("click", () => {
      let { list } = chosen();
      if ($("#qshuf").checked) list = shuffle(list);
      const n = +$("#qcount").value; if (n) list = list.slice(0, n);
      if (!list.length) return;
      Q = { list, i: 0, log: [] };
      quizStep();
    });
  }
  const CATNAME = Object.fromEntries(window.QUIZ_CATS || []);
  function quizStep() {
    const { list, i } = Q;
    if (i >= list.length) return quizResult();
    const q = list[i], L = byId[q.l];
    const { choices, correctK } = dealChoices(q);
    main.innerHTML = `
      <section class="quiz">
        <div class="qcard">
          <div class="qprog"><span>${i + 1} / ${list.length}</span><span>맞힘 ${Q.log.filter(x => x.ok).length}</span></div>
          <div class="qbar" aria-hidden="true"><i style="width:${i / list.length * 100}%"></i></div>
          <span class="qtag">${esc(CATNAME[q.cat] || "")} · ${esc(L.tag)} ${esc(L.title)}</span>
          <p class="qtext" id="qt">${esc(q.q)}</p>
          ${q.body ? `<div class="qbody${q.quote ? " quote" : ""}">${esc(q.body).replace(/\n/g, "<br>")}</div>` : ""}
          ${q.img ? `<figure class="qimg"><img src="${q.img}" width="${q.w}" height="${q.h}" alt="문제 자료 그림"></figure>` : ""}
          <div class="choices${q.type === "ox" ? " ox" : ""}" role="group" aria-labelledby="qt">
            ${choices.map((c, k) => `<button class="choice" type="button" data-k="${k}">${q.type === "ox" ? esc(c) : `<span class="n">${k + 1}</span><span>${esc(c)}</span>`}</button>`).join("")}
          </div>
          <div id="fb" aria-live="polite"></div>
        </div>
      </section>`;
    main.querySelectorAll(".choice").forEach(btn => btn.addEventListener("click", () => {
      const k = +btn.dataset.k;
      const ok = k === correctK;
      main.querySelectorAll(".choice").forEach((b, j) => { b.disabled = true; if (j === correctK) b.classList.add("right"); else if (j === k) b.classList.add("wrong"); });
      Q.log.push({ q, ok, pick: choices[k], right: choices[correctK] });
      const wrong = new Set(store.get("wrong", []));
      ok ? wrong.delete(q.id) : wrong.add(q.id);
      store.set("wrong", [...wrong]);
      $("#fb").innerHTML = `<div class="feedback ${ok ? "ok" : "no"}"><span class="stamp" aria-hidden="true">${ok ? "정답" : "오답"}</span><div><b>${ok ? "맞았어!" : `정답은 ${esc(choices[correctK])}`}</b>${q.ex ? `<div>${esc(q.ex)}</div>` : ""}<span class="pg">교과서 ${esc(q.p)} · <a href="#/l/${q.l}">이 단원 다시 보기</a></span></div></div>
        <div class="qnext"><button class="btn" id="qn" type="button">${Q.i + 1 < Q.list.length ? "다음 문제" : "결과 보기"}</button></div>`;
      $("#qn").focus();
      $("#qn").addEventListener("click", () => { Q.i++; quizStep(); });
    }));
  }
  function quizResult() {
    const ok = Q.log.filter(x => x.ok).length, n = Q.log.length, bad = Q.log.filter(x => !x.ok);
    const msg = n === 0 ? "" : ok === n ? "완벽해! 이 범위는 끝." : ok / n >= .8 ? "거의 다 왔어. 틀린 것만 다시 보자." : ok / n >= .5 ? "절반은 넘었어. 틀린 단원을 한 번 더 읽고 오자." : "괜찮아, 처음엔 다 그래. 단원 페이지를 가리기 모드로 한 번 더 읽어 보자.";
    main.innerHTML = `
      <section class="quiz result">
        <h1>결과</h1>
        <div class="score">${ok}<small> / ${n}</small></div>
        <p>${esc(msg)}</p>
        <div class="home-actions"><button class="btn" id="again" type="button">다른 범위 풀기</button>${bad.length ? `<button class="btn ghost" id="retry" type="button">틀린 ${bad.length}문제 다시</button>` : ""}</div>
        ${bad.length ? `<h2 style="font-size:20px;margin-top:28px">틀린 문제 복습</h2><ul class="review">${bad.map(x => `<li><div class="q">${esc(x.q.q)}</div>${x.q.body ? `<div class="qbody small">${esc(x.q.body).replace(/\n/g, "<br>")}</div>` : ""}${x.q.img ? `<img class="rimg" src="${x.q.img}" alt="">` : ""}<div>내 답: ${esc(x.pick)} · <span class="a">정답: ${esc(x.right)}</span></div>${x.q.ex ? `<div class="ex">${esc(x.q.ex)}</div>` : ""}<a href="#/l/${x.q.l}">${esc(byId[x.q.l].title)} (교과서 ${esc(x.q.p)})</a></li>`).join("")}</ul>` : ""}
      </section>`;
    $("#again").addEventListener("click", () => quizSetup());
    if (bad.length) $("#retry").addEventListener("click", () => { Q = { list: shuffle(bad.map(x => x.q)), i: 0, log: [] }; quizStep(); });
  }

  /* ── 라우터 ── */
  function route() {
    const h = location.hash.replace(/^#\/?/, "");
    const [a, b, c] = h.split("/");
    let tab = "home";
    if (a === "l") { lesson(b); tab = "learn"; }
    else if (a === "tp") { timeLesson(b); tab = "learn"; if (tpById[b]) store.set("lastTp", b); }
    else if (a === "time") { timePage(); tab = "time"; }
    else if (a === "learn") { orderMode() === "time" ? timeLesson(store.get("lastTp", TP[0] && TP[0].id)) : lesson(store.get("last", LESSONS[0].id)); tab = "learn"; }
    else if (a === "quiz") { quizSetup(b); tab = "quiz"; }
    else home();
    if (a === "l" && byId[b]) store.set("last", b);
    document.querySelectorAll(".tabs a").forEach(x => x.dataset.tab === tab ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current"));
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
    const target = a === "l" && c && document.getElementById(c);
    if (target) { target.scrollIntoView(); target.classList.add("flash"); }
  }
  window.addEventListener("hashchange", route);
  route();
  window.__hs2 = { quizPool, plain, figSlots, dealChoices };
})();
