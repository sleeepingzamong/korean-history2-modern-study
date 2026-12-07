/* 퀴즈 자동 생성기 — FACTS(facts.js), TIMELINE(timeline.js), 학습 내용의 사료, 교과서 그림으로 문제를 만든다.
   보기 순서·오답 고르기는 app.js의 dealChoices가 문제를 띄울 때마다 새로 한다. */
window.QUIZ_CATS = [
  ["chk", "교과서 확인하기"], ["con", "개념·비교"], ["time", "시간·순서"], ["person", "인물"], ["org", "단체·조직"],
  ["event", "사건"], ["policy", "정부 정책"], ["term", "용어 뜻"], ["src", "사료 읽기"], ["fig", "그림·지도"]
];
window.buildGenQuiz = function (LESSONS, FACTS, TIMELINE, FIGS) {
  const out = [];
  const byL = Object.fromEntries(LESSONS.map(l => [l.id, l]));
  const chOf = id => byL[id].ch;
  const pg = p => (Array.isArray(p) ? p : [p]).map(x => x + "쪽").join(", ");
  let seed = 20261012;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const sh = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const uniq = a => [...new Set(a)];
  // 받침에 맞는 조사: J("신간회", "이", "가") → "신간회가"
  const J = (w, a, b) => { const h = [...w.replace(/[^가-힣]+$/, "")].pop() || ""; const c = h.charCodeAt(0) - 0xac00; const jong = c >= 0 && c <= 11171 ? c % 28 : 0; return w + (jong ? a : b); };

  /* 정답이 둘이 되는 것을 막기: 여러 항목에 드물게 나오는 '특징 낱말'이 겹치면 오답 후보에서 뺀다 */
  const STOP = new Set("하였다 있었다 되었다 이다 이후 당시 위해 대한 통해 하는 있는 함께 등을 등이 하여 일제 한국인 한국 우리 조직 결성 세웠다 만들었다 활동 활동하였다 지역 이끌고 이끌었다 운동 정부 대통령 국회 선거 미국 소련 북한 남한 시위 1948년 1960년 1987년".split(" "));
  const toks = s => uniq((s.match(/[가-힣A-Za-z0-9·]{2,}/g) || []).map(w => w.replace(/(으로|에서|에게|와의|과의|하였다|이었다|였다|이다|은|는|이|가|을|를|의|에|와|과|로|도|만)$/, "")).filter(w => w.length >= 2 && !STOP.has(w)));
  const all = [...FACTS.people, ...FACTS.orgs, ...FACTS.events, ...FACTS.policies];
  const df = {};
  all.forEach(e => uniq(e.f.flatMap(toks)).forEach(t => df[t] = (df[t] || 0) + 1));
  const special = s => toks(s).filter(t => df[t] && df[t] <= 3);
  const clash = (e, text) => { // text(다른 항목의 설명)가 e에게도 맞을 수 있으면 true
    if (text.includes(e.n)) return true;
    const mine = new Set(e.f.flatMap(special));
    return special(text).some(t => mine.has(t));
  };
  const nameIn = (e, text) => text.includes(e.n);
  const CONF = FACTS.confuse || [];
  const confused = (a, b) => CONF.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

  /* ── 설명 ↔ 이름 (인물·단체·사건·정책) ── */
  function entityQs(list, cat, label, opts = {}) {
    list.forEach(e => {
      const ch = chOf(e.l);
      const peers = list.filter(x => x !== e && (!opts.group || x.g === e.g || e.g === "w" || x.g === "w"));
      e.f.forEach((fact, i) => {
        const ok = x => !x.f.includes(fact) && !clash(x, fact) && !nameIn(x, fact) && !confused(x.n, e.n);
        out.push({ id: `${cat}-f-${e.n}-${i}`, cat, l: e.l, q: `다음 설명에 해당하는 ${J(label, "은", "는")}?`, body: fact, ans: e.n,
          same: peers.filter(x => chOf(x.l) === ch && ok(x)).map(x => x.n), all: peers.filter(ok).map(x => x.n), ex: `${e.n}: ${e.f.join(" ")}`, p: pg(e.p) });
      });
      const others = list.filter(x => x !== e && !confused(x.n, e.n));
      const foreign = xs => xs.flatMap(x => x.f).filter(t => !e.f.includes(t) && !clash(e, t));
      out.push({ id: `${cat}-r-${e.n}`, cat, l: e.l, q: `${e.n}에 대한 설명으로 옳은 것은?`, ansPool: e.f,
        same: foreign(others.filter(x => chOf(x.l) === ch)), all: foreign(others), ex: `${e.n}: ${e.f.join(" ")}`, p: pg(e.p) });
      if (e.f.length >= 3) out.push({ id: `${cat}-n-${e.n}`, cat, l: e.l, mode: "not", q: `${e.n}에 대한 설명으로 옳지 않은 것은?`, trueSet: e.f,
        same: foreign(others.filter(x => chOf(x.l) === ch)), all: foreign(others), ex: `${e.n}에 대한 바른 설명: ${e.f.join(" ")}`, p: pg(e.p) });
    });
  }
  entityQs(FACTS.people, "person", "인물", { group: true });
  entityQs(FACTS.orgs, "org", "단체·기구");
  entityQs(FACTS.events, "event", "사건");
  entityQs(FACTS.policies, "policy", "정책");

  /* ── 단체: 연도·지역·인물 ── */
  const yearDistr = (y, pool) => uniq(pool.filter(v => v !== y && Math.abs(v - y) <= 8)).map(v => v + "년");
  const orgYears = FACTS.orgs.filter(o => o.y).map(o => o.y);
  const REGION = [];
  const overlap = {};
  FACTS.orgs.forEach(o => {
    const near = [1945, 1946, 1947, 1948, 1949, 1950, 1952, 1953, 1954, 1956, 1958, 1960, 1961, 1963, 1964, 1965, 1969, 1972, 1974, 1976, 1979, 1980, 1982, 1985, 1987];
    if (o.y) out.push({ id: `org-y-${o.n}`, cat: "time", l: o.l, q: `${J(o.n, "이", "가")} 만들어진 해는?`, ans: o.y + "년", same: yearDistr(o.y, orgYears), all: yearDistr(o.y, near), ex: `${o.n}: ${o.y}년`, p: pg(o.p) });
    if (o.w) out.push({ id: `org-w-${o.n}`, cat: "org", l: o.l, q: `${o.n}의 근거지(주된 활동 지역)는?`, ans: o.w,
      same: REGION.filter(r => r !== o.w && !(overlap[o.w] || []).includes(r)), all: [], ex: `${o.n}: ${o.w}`, p: pg(o.p) });
    if (o.who) {
      const linked = FACTS.people.filter(p => p.n === o.who || p.f.some(t => t.includes(o.n)) || o.f.some(t => t.includes(p.n)));
      const cand = FACTS.people.filter(p => p.g !== "w" && !linked.includes(p) && !confused(p.n, o.n) && !confused(p.n, o.who));
      out.push({ id: `org-who-${o.n}`, cat: "person", l: o.l, q: `${J(o.n, "과", "와")} 가장 관련 깊은 인물은?`, ans: o.who,
        same: cand.filter(p => chOf(p.l) === chOf(o.l)).map(p => p.n), all: cand.map(p => p.n), ex: `${o.n} — ${o.who}`, p: pg(o.p) });
      const p = FACTS.people.find(x => x.n === o.who);
      const mine = FACTS.orgs.filter(x => x.who === o.who || (p && p.f.some(t => t.includes(x.n))));
      const oc = FACTS.orgs.filter(x => !mine.includes(x) && !(p && x.f.some(t => t.includes(p.n))) && !confused(o.who, x.n) && !confused(o.n, x.n));
      out.push({ id: `org-whor-${o.n}`, cat: "org", l: o.l, q: `${J(o.who, "과", "와")} 관련 깊은 단체는?`, ans: o.n,
        same: oc.filter(x => chOf(x.l) === chOf(o.l)).map(x => x.n), all: oc.map(x => x.n), ex: `${o.who} — ${FACTS.orgs.filter(x => x.who === o.who).map(x => x.n).join(", ")}`, p: pg(o.p) });
    }
  });

  /* ── 사건 연도 ── */
  const evYears = FACTS.events.filter(e => e.y).map(e => e.y);
  FACTS.events.filter(e => e.y && !/^\d{4}|년/.test(e.n)).forEach(e => out.push({ id: `event-y-${e.n}`, cat: "time", l: e.l, q: `${J(e.n, "이", "가")} 일어난 해는?`, ans: e.y + "년", same: yearDistr(e.y, evYears), all: yearDistr(e.y, [1945, 1946, 1947, 1948, 1949, 1950, 1951, 1952, 1953, 1954, 1956, 1958, 1959, 1960, 1961, 1964, 1965, 1969, 1972, 1975, 1976, 1979, 1980, 1982, 1985, 1987]), ex: `${e.n}: ${e.y}년`, p: pg(e.p) }));

  /* ── 정책: 시기 구분 ── */
  const ERA = { 1: "미군정기 (1945~1948)", 2: "이승만 정부 (1948~1960)", 3: "장면 내각 (1960~1961)", 4: "박정희 정부 (1961~1979)", 5: "전두환 정부 (1980~1988)" };
  FACTS.policies.forEach(e => {
    out.push({ id: `policy-era-${e.n}`, cat: "policy", l: e.l, q: `${J(e.n, "이", "가")} 실시된 시기는?`, ans: ERA[e.e], same: Object.values(ERA).filter(v => v !== ERA[e.e]), all: [], ex: `${e.n}: ${ERA[e.e]}`, p: pg(e.p) });
    const SHORT = { 1: "미군정기", 2: "이승만 정부 시기", 3: "장면 내각 시기", 4: "박정희 정부 시기", 5: "전두환 정부 시기" };
    const other = FACTS.policies.filter(x => x.e !== e.e && !confused(x.n, e.n)).map(x => x.n);
    out.push({ id: `policy-in-${e.n}`, cat: "policy", l: e.l, q: `다음 중 ${SHORT[e.e]}에 실시된 정책은?`, ans: e.n, same: other, all: [], ex: `${e.n}: ${ERA[e.e]}`, p: pg(e.p) });
  });

  /* ── 용어 ── */
  FACTS.terms.forEach(t => {
    const ot = FACTS.terms.filter(x => x !== t && !confused(x.n, t.n));
    out.push({ id: `term-f-${t.n}`, cat: "term", l: t.l, q: "다음 뜻에 해당하는 말은?", body: t.d, ans: t.n, same: ot.filter(x => chOf(x.l) === chOf(t.l)).map(x => x.n), all: ot.map(x => x.n), ex: `${t.n}: ${t.d}`, p: pg(t.p) });
    out.push({ id: `term-r-${t.n}`, cat: "term", l: t.l, q: `'${t.n}'의 뜻으로 알맞은 것은?`, ans: t.d, same: ot.filter(x => chOf(x.l) === chOf(t.l)).map(x => x.d), all: ot.map(x => x.d), ex: `${t.n}: ${t.d}`, p: pg(t.p) });
  });

  /* ── 시간 (시간순 탭의 사건) ── */
  const clean = t => t.replace(/\s*\([^)]*\d[^)]*\)/g, "").replace(/\s*—.*$/, "").replace(/\d{1,2}월\s*\d{1,2}일\s*/g, "").trim();
  const T = TIMELINE.map((e, i) => ({ ...e, i, txt: clean(e.t) }));
  const ys = uniq(T.map(e => e.y));
  const decade = y => Math.floor(y / 10) * 10 + "년대";
  T.forEach(e => {
    if (/~/.test(e.t)) return;
    out.push({ id: `time-y-${e.i}`, cat: "time", l: e.l, q: "다음 일이 일어난 해는?", body: e.txt, ans: e.y + "년", same: yearDistr(e.y, ys), all: [], ex: `${e.y}년${e.m ? " " + e.m + "월" : ""}: ${e.t}`, p: byL[e.l].pages });
    if (e.m) out.push({ id: `time-m-${e.i}`, cat: "time", l: e.l, q: "다음 일이 일어난 때는?", body: e.txt, ans: `${e.y}년 ${e.m}월`,
      same: uniq([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter(m => m !== e.m && Math.abs(m - e.m) <= 5).map(m => `${e.y}년 ${m}월`).concat([`${e.y - 1}년 ${e.m}월`, `${e.y + 1}년 ${e.m}월`])), all: [], ex: `${e.y}년 ${e.m}월: ${e.t}`, p: byL[e.l].pages });
    const other = T.filter(x => decade(x.y) !== decade(e.y));
    out.push({ id: `time-d-${e.i}`, cat: "time", l: e.l, q: `다음 중 ${decade(e.y)}에 있었던 일은?`, ans: e.txt, same: other.filter(x => Math.abs(x.y - e.y) <= 15).map(x => x.txt), all: other.map(x => x.txt), ex: `${e.y}년: ${e.t}`, p: byL[e.l].pages });
  });
  const LAB = ["(가)", "(나)", "(다)", "(라)"];
  const perms3 = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  T.forEach((e, k) => {
    // 순서 맞히기: 연도가 서로 다른 가까운 사건 3개
    if (/~/.test(e.t)) return;
    const near = sh(T.filter(x => x.y !== e.y && Math.abs(x.y - e.y) <= 12 && !/~/.test(x.t)));
    const pick = [e]; for (const x of near) { if (pick.every(p => p.y !== x.y)) pick.push(x); if (pick.length === 3) break; }
    if (pick.length === 3) {
      const shown = sh(pick), order = shown.map((x, i) => [x.y, i]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
      const str = o => o.map(i => LAB[i]).join(" → ");
      const right = str(order), wrong = sh(perms3.map(str).filter(s => s !== right)).slice(0, 3);
      const c = [right, ...wrong];
      out.push({ id: `time-o-${k}`, cat: "time", l: e.l, q: "다음 일들을 일어난 순서대로 바르게 나열한 것은?", body: shown.map((x, i) => `${LAB[i]} ${x.txt}`).join("\n"), c, a: 0,
        ex: shown.map((x, i) => `${LAB[i]} ${x.y}년`).join(" · "), p: uniq(pick.map(x => byL[x.l].pages)).join(", ") });
    }
    // 가장 먼저 / 가장 나중
    if (k % 2 === 0) {
      const four = [e]; for (const x of sh(T.filter(x => Math.abs(x.y - e.y) <= 15 && !/~/.test(x.t)))) { if (four.every(p => p.y !== x.y)) four.push(x); if (four.length === 4) break; }
      if (four.length === 4) {
        const first = k % 4 === 0, target = four.reduce((a, b) => (first ? (b.y < a.y ? b : a) : (b.y > a.y ? b : a)));
        const c = [target.txt, ...four.filter(x => x !== target).map(x => x.txt)];
        out.push({ id: `time-fl-${k}`, cat: "time", l: target.l, q: `다음 중 가장 ${first ? "먼저" : "나중에"} 일어난 일은?`, c, a: 0,
          ex: four.map(x => `${x.y}년 ${x.txt}`).join(" / "), p: uniq(four.map(x => byL[x.l].pages)).join(", ") });
      }
    }
  });

  /* ── 사료 읽기 ── */
  const GENERIC = new Set("자료 사료 탐구 목적 관한 위한 일부 선언 운동".split(" "));
  const srcs = [];
  LESSONS.forEach(l => l.blocks.filter(b => b.t === "source").forEach(b => {
    const title = b.title.replace(/\s*\(자료 탐구 \d\)/, "").replace(/^자료 \d — /, "").trim();
    srcs.push({ l: l.id, title, body: b.body, from: b.from, pages: l.pages });
  }));
  const titles = uniq(srcs.map(s => s.title));
  srcs.forEach((s, i) => {
    if (titles.filter(t => t === s.title).length > 1 && srcs.findIndex(x => x.title === s.title) !== i) return;
    const COMMON = new Set(["조선", "한국", "일본", "중국", "국민", "민족"]);
    const base = (s.title.match(/[가-힣A-Za-z0-9·]{2,}/g) || []).map(w => w.replace(/(이|가|의|은|는|을|를|와|과|에서|이란)$/, "")).filter(w => w.length >= 2 && !GENERIC.has(w));
    const words = uniq([...base, ...base.filter(w => w.length >= 3).map(w => w.slice(0, 2)).filter(w => !COMMON.has(w) && !GENERIC.has(w)), ...base.filter(w => w.length >= 4).map(w => w.slice(-3))]).sort((x, y) => y.length - x.length);
    let text = s.body.replace(/<br>/g, " ").replace(/<[^>]+>/g, "").replace(/\[\[|\]\]/g, "");
    let from = s.from;
    words.forEach(w => { const re = new RegExp([...w].map(ch => ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s*"), "g"); text = text.replace(re, "○○"); from = from.replace(re, "○○"); });
    if (/○○/.test(from)) from = "출처는 가렸어";
    if (text.length > 190) text = text.slice(0, 190).replace(/\s\S*$/, "") + " ……";
    const tw = t => (t.match(/[가-힣A-Za-z0-9]{2,}/g) || []).filter(w => !GENERIC.has(w));
    const SRC_PAIR = [["4·13", "6·10"], ["제헌 헌법", "현재 헌법"], ["제헌 헌법", "임시 헌법"], ["발췌", "제헌 헌법"]];
    const srcClash = (a, b) => SRC_PAIR.some(([x, y]) => (a.includes(x) && b.includes(y)) || (a.includes(y) && b.includes(x)));
    const others = titles.filter(t => t !== s.title && !tw(t).some(w => words.includes(w)) && !srcClash(s.title, t));
    out.push({ id: `src-${i}`, cat: "src", l: s.l, q: "다음 사료와 가장 관련 깊은 것은?", body: `${text}\n- ${from} -`, quote: true, ans: s.title,
      same: srcs.filter(x => chOf(x.l) === chOf(s.l) && others.includes(x.title)).map(x => x.title), all: others, ex: `사료 제목: ${s.title} (${s.from})`, p: s.pages });
  });

  /* ── 그림·지도 ── */
  const figLabel = c => {
    if (/❶|①.*②| · |^화폐로|^제주 4·3 사건의 현장/.test(c)) return null;
    return c.replace(/^[①-⑥]\s*/, "").split(" — ")[0].replace(/\s*\([^)]*\)\s*$/, "").replace(/\s*\([^)]*\)\s*$/, "").trim();
  };
  const GIVEAWAY = ["img/p100_1.jpg", "img/p104_2.jpg", "img/p106_3.jpg", "img/p110_2.jpg", "img/p110_1.jpg", "img/p107_2.jpg", "img/p94_2.jpg", "img/p85_1.jpg", "img/p84_1.jpg", "img/p86_1.jpg", "img/p80_4.jpg"]; // 그림 안에 이름이 인쇄돼 있어 정답이 보이는 것
  const figs = FIGS.map(f => ({ ...f, label: figLabel(f.cap) })).filter(f => f.label && f.label.length <= 30 && !GIVEAWAY.includes(f.src));
  const flabels = uniq(figs.map(f => f.label));
  figs.forEach(f => {
    const others = flabels.filter(x => x !== f.label);
    out.push({ id: `fig-${f.src}`, cat: "fig", l: f.l, q: "다음 교과서 자료(사진·지도·그림)는 무엇일까?", img: f.src.replace("img/", "img/q/"), w: f.w, h: f.h, ans: f.label,
      same: figs.filter(x => chOf(x.l) === chOf(f.l) && x.label !== f.label).map(x => x.label), all: others, ex: f.cap, p: f.p + "쪽" });
  });
  return out;
};
