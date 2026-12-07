# -*- coding: utf-8 -*-
"""한국사2 현대사(74~111쪽, 95쪽 제외) 사이트 누락 검증
1) 교과서 PDF의 굵은 글씨(핵심 용어)가 사이트 학습 내용에 모두 있는지
2) 쪽별 핵심 사실 체크리스트(인물·연도·사건·단체·수치)가 모두 있는지
3) 사이트에 쓴 숫자·확인하기 정답이 실제 교과서 텍스트에 있는지 (역대조)
4) 퀴즈 정답이 학습 내용에 있는지, 문제 수
"""
import re, json, sys, os, fitz
sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
PDF = r"C:\Users\강현\Downloads\948573886-동아출판-22개정-고등-한국사2-선생님교과서-전체.pdf"
PAGES = list(range(74, 95)) + list(range(96, 112))

def norm(s):
    s = re.sub(r"\[\[|\]\]", "", s)
    s = re.sub(r"<[^>]+>", "", s)
    s = s.replace("\\\"", "\"").replace("’", "'").replace("‘", "'")
    return re.sub(r"\s+", " ", s)
def squash(s):  # 띄어쓰기·줄바꿈·쉼표 무시 비교용
    return re.sub(r"[\s·,]", "", norm(s))
def loose(s):  # '1920년 6월' == '1920. 6.' 같은 날짜 표기 통일
    s = squash(s)
    s = re.sub(r"(\d)년(\d)월", r"..", s)
    return s.replace("년", "").replace(".", "")

learn_raw = "".join(open(os.path.join(SITE, f), encoding="utf-8").read() for f in ("content-1.js", "content-2.js", "content-3.js"))
quiz_raw = open(os.path.join(SITE, "quiz.js"), encoding="utf-8").read()
LEARN, LEARN_SQ = norm(learn_raw), squash(learn_raw)
LEARN_LO = loose(learn_raw)

doc = fitz.open(PDF)
PDF_TEXT = {p: doc[p - 1].get_text() for p in PAGES}
PDF_SQ = squash(" ".join(PDF_TEXT.values()))

fails, total = [], 0
def need(item, where):
    global total
    total += 1
    alts = item if isinstance(item, (list, tuple)) else [item]
    if not any(squash(a) in LEARN_SQ or loose(a) in LEARN_LO for a in alts):
        fails.append((where, " / ".join(alts)))

# ── 1) 굵은 글씨 핵심 용어 (PDF에서 자동 추출 → 조각 합치기) ──
bold = json.load(open(os.path.join(HERE, "bold_terms.json"), encoding="utf-8"))
JOIN = {"조선 건국": "조선 건국 준비 위원회", "도선": "38도선", "국 외상 회의": "모스크바 3국 외상 회의", "차 미·소 공동 위원회": "제1차 미·소 공동 위원회",
        "원칙": "좌우 합작 7원칙", "제주": "제주 4·3 사건", "총선거": "5·10 총선거", "반민족 행위 특별 조사": "반민족 행위 특별 조사 위원회", "이산": "이산가족",
        "개헌": "사사오입 개헌", "부정 선거": "3·15 부정 선거", "혁명": "4·19 혁명", "군사 정변": "5·16 군사 정변", "시위": "6·3 시위", "선 개헌": "3선 개헌",
        "남북 공동 성명": "7·4 남북 공동 성명", "월 유신": "10월 유신", "100": "개헌 청원 100만 인 서명 운동", "민주 구국 선언": "3·1 민주 구국 선언", "사태": "10·26 사태",
        "군사 반란": "12·12 군사 반란", "민주화 운동": "5·18 민주화 운동", "년": "7년 단임", "호헌 조치": "4·13 호헌 조치", "선언": "6·29 선언", "월 민주 항쟁": "6월 민주 항쟁"}
SKIP = {"·", "×", "준비 위원회", "사건", "위원회", "가족", "만 인 서명 운동", "개헌 청원", "제"}
bold_n = 0
for p, terms in bold.items():
    for t in terms:
        if t in SKIP: continue
        t = JOIN.get(t, t)
        need(t, f"p.{p} 굵은 용어"); bold_n += 1

# ── 2) 쪽별 핵심 사실 체크리스트 ──
CHECK = {
 74: ["1945년 8월 15일", "무조건 항복", "연합국", "미국과 소련의 영향", "조선 건국 동맹", "지부와 치안대", "식량·생활필수품", "인민 위원회", "좌익 세력이 주도권", "송진우", "한국 민주당", "독립 촉성 중앙 협의회", "개인 자격", "한국 독립당", "심훈", "그날이 오면", "한인 애국단"],
 75: ["선전 포고", "만주", "소련군의 남하", "무장 해제", "1945년 9월", "군정청", "조선 총독부의 체제와 법령", "유일한 정부", "간접 통치", "김일성", "샤브쉬나", "성조기", "하지"],
 76: ["1945년 12월", "미국·영국·소련", "외무 장관", "신탁 통치 후 정부 수립", "임시 정부를 먼저 수립", "최대 5년", "석조전", "덕수궁"],
 77: ["즉시 독립", "동아일보", "1945. 12. 27.", "자주권", "총체적으로 지지", "중도", "반공 세력으로 변신", "1946년 3월", "협의 대상", "의사 표현의 자유", "무기한 휴회", "조만식"],
 78: ["1946. 6.", "정읍", "남한만이라도", "김규식", "미군정도", "박헌영", "트루먼 독트린", "1947. 7.", "여운형이 암살", "유상 매입", "무상 몰수", "제3특보", "남조선 과도 입법 의원"],
 79: ["1947년 5월", "제2차 미·소 공동 위원회", "유엔 총회", "유엔 한국 임시 위원단", "이북 방문 거부", "유엔 소총회", "1948년 4월", "평양", "미·소 군대 철수", "1947년 3월 1일", "총파업", "1948년 4월 3일", "무장봉기", "1만 4천여 명", "3만 명", "삼천만 동포에게 읍고함", "2.1배"],
 80: ["관덕정", "6명", "1947. 3. 10.", "조천", "모슬포", "서북 청년회", "김익렬", "김달삼", "오라리 방화 사건", "2곳 선거구", "1948. 10. 17.", "해안선 5km", "초토화 작전", "섯알오름", "1954. 9. 21.", "문형순", "부당하므로 불이행", "제민일보"],
 81: ["현기영", "순이삼촌", "1999. 12.", "2003. 10.", "노무현 대통령", "2014. 3.", "추념일", "2021. 12.", "영모원", "너븐숭이", "300명", "252명", "백비", "제주 4·3 평화 공원"],
 82: ["1948년 5월 10일", "만 21세 이상", "보통·평등·직접·비밀", "300석", "200석", "100석", "198명", "1948. 7. 17.", "법통", "삼권 분립", "대통령 중심제", "간접 선거", "이시영", "1948년 8월 15일", "유일한 합법 정부", "신익희", "김병로", "85석", "55석", "29석"],
 83: ["평안남도 건국 준비 위원회", "1946. 2.", "5정보", "무상 몰수", "경작권", "국유화", "1947년", "헌법 초안", "조선 인민군", "1948년 8월 25일", "최고 인민 회의", "1948. 9. 9.", "조선 민주주의 인민 공화국", "북한의 초대 내각", "대한민국 임시 헌법"],
 84: ["1948년 10월", "여수", "제주도 출동 반대", "빨치산", "국가 보안법", "국민 보도 연맹", "제101조", "1948. 9.", "1948. 10.", "공산당과 내통", "국회 프락치", "습격", "1951년", "1949. 2. 20."],
 85: ["60% 이상", "경자유전", "일본인이 소유했던 농지", "1949년 6월", "1950년 3월", "3정보", "지가 증권", "생산 의욕", "숨기", "다시 파는", "1.5배", "5년", "화폐", "무궁화", "독립문"],
 86: ["제101조", "2004", "친일 반민족 행위 진상 규명 위원회", "김덕기", "박춘금", "김동환", "한간", "콜라보시옹", "페탱", "왕징웨이"],
 87: ["1945. 10.", "1946. 7.", "1947. 11.", "1947. 12.", "1948. 1.", "1948. 2.", "1948. 12.", "1949. 6."],
 88: ["철수", "무력 충돌", "조선 의용군", "남침 계획에 동의", "참전하겠다고 약속", "태평양 방위선", "타이완", "애치슨", "구소련 문서", "형제의 상", "94,974", "175,200", "242대"],
 89: ["1950년 6월 25일", "3일 만에 서울", "낙동강", "유엔 안전 보장 이사회", "16개국", "63개국", "인천 상륙 작전", "압록강", "1·4 후퇴", "교착 상태", "소련의 제안", "포로 송환", "반공 포로", "1953년 7월 27일", "비무장 지대", "자유의사", "흥남 철수"],
 90: ["이산가족", "전쟁고아", "식량 생산", "사회 기반 시설", "북진 통일", "적화 통일", "독재 체제", "한·미 상호 방위 조약", "반공 거점", "중국의 영향력", "촌락 공동체", "대가족", "미국의 대중문화", "여성의 역할", "서울대학교 병원", "노무현 대통령이 사과"],
 91: ["피란민", "판잣집", "아미동", "학도 의용군", "이우근", "포항", "전쟁고아", "국수틀", "아일라"],
 92: ["1950년 5월", "제2대 국회의원 선거", "무소속", "거창 학살 사건", "국민 방위군 사건", "자유당", "직선제 개헌안", "계엄령", "통근 버스", "기립 표결", "발췌 개헌", "1952", "2억 6백만 환", "경향신문"],
 93: ["종신 집권", "중임 제한", "135.333", "반올림", "사사오입", "1954", "조봉암", "평화 통일", "진보당", "1959", "1958", "경향신문", "국민반", "2011년", "재심"],
 94: ["귀속 재산", "원조 물자", "1950년대 후반", "정경 유착", "독과점", "잉여 농산물", "밀", "면화", "삼백 산업", "농산물 가격", "유상 차관", "임시 학교", "전시 학생증"],
 96: ["피난열차", "김환기", "수난이대", "하근찬", "피아골", "빨치산", "이중섭", "굳세어라 금순아", "광장"],
 97: ["1964", "신금단", "한필성", "1983", "KBS", "1985", "2000", "41,900", "밀면", "아바이순대"],
 98: ["1960년", "제4대 대통령 선거", "부통령", "이기붕", "3인조, 9인조", "4할", "투표함 바꾸기", "79%", "2월 28일", "대구", "3·8 민주 의거", "마산", "3·15 의거", "4월 11일", "김주열", "공산당"],
 99: ["4월 19일", "경무대", "비상계엄", "4월 25일", "시국 선언", "4월 26일", "국민이 원한다면", "망명", "주춧돌", "헌법 정신", "허정", "양원제", "내각 책임제", "윤보선", "장면", "지방 자치제", "경제 개발 5개년 계획", "수송초등학교", "강명희", "4월 혁명 연구반", "2023년"],
 100: ["1961년 5월 16일", "국가 재건 최고 회의", "군정", "중앙정보부", "민주공화당", "단원제", "1963", "혁명 공약", "한·미·일", "김종필-오히라 메모", "무상 3억", "6·3 시위", "1965"],
 101: ["베트남 전쟁", "기술·차관", "외화", "고엽제", "라이따이한", "브라운 각서", "1967년", "청와대", "향토 예비군", "주민 등록", "3회 연임", "편법", "3선 개헌", "122", "2분"],
 102: ["1969년", "닉슨 독트린", "주한 미군 일부", "1972년", "7·4 남북 공동 성명", "비상계엄", "국회 해산", "6년", "중임 제한", "통일 주체 국민회의", "1/3", "국회 해산권", "법관 인사권", "긴급 조치권", "기본권", "김대중을 일본에서 납치", "장준하", "백기완", "2차 인혁당 사건", "99.92%"],
 103: ["천주교 정의 구현 전국 사제단", "언론 자유 수호", "함석헌", "명동 성당", "1976", "다섯 번째", "제2차 석유 파동", "인권", "YH 무역", "신민당", "김영삼", "제명", "부·마 민주 항쟁", "김재규", "10·26 사태", "68석", "61석", "77석", "10월 16일", "2019"],
 104: ["최규하", "서울의 봄", "전두환", "신군부", "12·12 군사 반란", "5월 17일", "1980년 5월 18일", "전남대학교", "공수 부대", "시민군", "치안", "5월 27일", "전남도청", "우리는 왜 총을 들 수밖에 없었는가"],
 105: ["대동 세상", "1995", "1997", "2011", "세계 기록 유산", "희생자들의 관", "주먹밥", "15인 시민의 기억", "5월 일기"],
 106: ["국가 보위 비상 대책 위원회", "초헌법적", "언론사", "삼청 교육대", "1980년 8월", "7년", "단임", "대통령 선거인단", "국가 보안법", "강제 입대", "보도 지침", "야간 통행금지", "두발·교복", "아! 나의 조국", "1986"],
 107: ["친인척 비리", "부산 미국 문화원", "광주 학살 진상 규명", "김영삼", "김대중", "민주화 추진 협의회", "신한민주당", "1985년", "천만 인 서명 운동", "금강산댐", "1987년", "박종철", "탁", "억", "4·13 호헌 조치", "남영동", "2018년"],
 108: ["5월 18일", "은폐·조작", "민주 헌법 쟁취 국민운동 본부", "호헌 철폐", "독재 타도", "6월 9일", "이한열", "민주정의당", "노태우", "6월 10일", "국민대회", "6·29 선언", "직선제 개헌", "다양한 계층", "평화적 정권 교체", "8호 광장", "최루탄 추방 대회"],
 109: ["제헌 헌법", "1948", "발췌", "사사오입", "1960", "내각 책임", "민의원", "참의원", "3·15 부정 선거 관련자", "1962", "4·19 혁명", "3선", "유신", "1980", "7년", "1987", "5년", "4·19 민주 이념"],
 110: ["1987", "소년이 온다", "한강", "태극기 휘날리며", "보도 연맹", "책상을 탁 치니"],
 111: ["1960. 4. 25.", "27개 대학", "258명", "학생의 피에 보답하라", "긴급 조치 제1호", "15년 이하", "분식 장려", "3·1 민주 구국 선언", "6·29 선언", "88년 2월"]
}
fact_n = 0
for p, items in CHECK.items():
    for it in items:
        need(it, f"p.{p} 핵심 사실"); fact_n += 1

# ── 3) 역대조: 사이트의 숫자·확인하기 정답이 교과서에 실제로 있는지 ──
rev_fail = []
nums = set(re.findall(r"\b\d{1,3}(?:,\d{3})+\b|\b\d+\.\d\b", learn_raw))
for n in sorted(nums):
    if n.replace(",", "") not in PDF_SQ.replace(",", "") and n not in PDF_SQ:
        rev_fail.append(("숫자", n))
answers = re.findall(r'\{ q: "[^"]*", a: "([^"]+)" \}', learn_raw)
for a in answers:
    if a in ("O", "X"): continue
    if squash(re.sub(r"\(.*?\)", "", a)) not in PDF_SQ:
        rev_fail.append(("확인하기 정답", a))

# ── 4) 퀴즈 ──
q_fail = []
for m in re.finditer(r'type:\s*"mc",\s*q:\s*"([^"]+)",\s*c:\s*\[([^\]]+)\],\s*a:\s*(\d)', quiz_raw):
    choices = re.findall(r'"([^"]+)"', m.group(2)); ans = choices[int(m.group(3))]
    if "않은" in m.group(1) or "→" in ans or "–" in ans: continue  # 틀린 문장 고르기·순서·짝짓기는 제외
    words = [w for w in re.findall(r"[가-힣A-Za-z0-9]{2,}", ans) if w not in ("하였다", "되었다", "일어났다", "학살하였다", "결성되었다")]
    hit = sum(1 for w in words if squash(w[:-1] if len(w) > 3 else w) in LEARN_SQ)
    if squash(ans) not in LEARN_SQ and (not words or hit / len(words) < .7):
        q_fail.append((m.group(1)[:30], ans))
n_extra = len(re.findall(r'type:\s*"(mc|ox)"', quiz_raw))

print(f"[1] 교과서 굵은 핵심 용어 {bold_n}개 검사")
print(f"[2] 쪽별 핵심 사실 {fact_n}개 검사 (37쪽 범위)")
print(f"    → 1+2 합계 {total}개 중 누락 {len(fails)}개")
for w, t in fails: print("    ✗", w, "|", t)
print(f"[3] 역대조: 사이트 숫자 {len(nums)}개 + 확인하기 정답 {len([a for a in answers if a not in ('O','X')])}개 → 교과서에 없는 값 {len(rev_fail)}개")
for k, v in rev_fail: print("    ✗", k, v)
print(f"[4] 퀴즈 추가 문제 {n_extra}개 + 확인하기 {len(answers)}개 / 정답이 학습 내용에 없는 문제 {len(q_fail)}개")
for q, a in q_fail: print("    ✗", q, "→", a)
ok = not fails and not rev_fail and not q_fail
print("\n결과:", "통과 ✅" if ok else "확인 필요 ❌")

# ── 5) 시간순 보기 ──
tl_raw = open(os.path.join(SITE, "timeline.js"), encoding="utf-8").read()
lessons = {}
for m in re.finditer(r'id: "(m[\w-]+)", ch:', learn_raw):
    start = m.start(); nxt = re.search(r'\n\{\n  id: "', learn_raw[start + 10:])
    lessons[m.group(1)] = learn_raw[start: start + 10 + (nxt.start() if nxt else len(learn_raw))]
t_fail = []
evs = re.findall(r'\{ y: (\d{4}),(?: m: (\d+),)?(?: s: "(\w)",)? t: "([^"]+)", l: "([\w-]+)", h: "([^"]*)" \}', tl_raw)
NOT_IN_BOOK_YEAR = set()
for y, mo, s, t, l, h in evs:
    if l not in lessons: t_fail.append((y, t, "학습 페이지 없음")); continue
    body = lessons[l]
    if h and not re.search(r'text: "' + re.escape(h), body): t_fail.append((y, t, f"소단원 '{h}' 없음"))
    if t in NOT_IN_BOOK_YEAR: continue
    if y not in body: t_fail.append((y, t, "학습 페이지에 연도 없음"))
    if y not in PDF_SQ: t_fail.append((y, t, "교과서에 연도 없음"))
    if mo and not re.search(rf"{y}\D{{0,4}}{mo}\.|{y}년 {mo}월|{mo}월", body): t_fail.append((y, t, f"{mo}월 표기 없음"))
print(f"[5] 시간순 사건 {len(evs)}개 → 연결·연도 불일치 {len(t_fail)}개 (교과서에 연도가 없는 항목 {len(NOT_IN_BOOK_YEAR)}개는 연도만 예외)")
for x in t_fail: print("    ✗", *x)
if t_fail: print("결과(시간순): 확인 필요 ❌")

# ── 6) 교과서 그림 ──
fg_raw = open(os.path.join(SITE, "figs.js"), encoding="utf-8").read()
figs = json.loads(re.search(r"=\s*(\[.*\]);", fg_raw, re.S).group(1))
f_fail = []
for f in figs:
    if not os.path.exists(os.path.join(SITE, f["src"])): f_fail.append((f["src"], "파일 없음"))
    if f["l"] not in lessons: f_fail.append((f["src"], "학습 페이지 없음")); continue
    if f["after"]:
        anchor = f["after"].replace('"n":"', 'n: "').replace('"t":"', 't: "')
        if anchor not in lessons[f["l"]] and f["after"] not in lessons[f["l"]]: f_fail.append((f["src"], "넣을 위치 못 찾음: " + f["after"]))
pages_with = sorted({f["p"] for f in figs})
print(f"[6] 교과서 그림 {len(figs)}개 ({len(pages_with)}개 쪽) → 문제 {len(f_fail)}개")
for x in f_fail: print("    ✗", *x)

# ── 7) 교사용 여백 설명(파랑 #00689E) 반영률 ──
SITE_FLAT = re.sub(r"\s|\[\[|\]\]|<[^>]+>", "", learn_raw + open(os.path.join(SITE, "timeline.js"), encoding="utf-8").read() + fg_raw)
STOP = set("하였다 있었다 되었다 하였으며 이후 당시 이를 위해 대한 통해 하는 있는 것이다 것은 등을 등이 하여 하기도 이다 또한 한편 그리고 사진 소개 교과서 수정".split())
notes, low = 0, []
for p in PAGES:
    for b in doc[p - 1].get_text("dict")["blocks"]:
        txt = "".join(s["text"] for l in b.get("lines", []) for s in l["spans"] if s["color"] == 0x689e).strip()
        if len(txt) < 25 or "t25.kr" in txt: continue
        notes += 1
        words = [w for w in re.findall(r"[가-힣A-Za-z0-9]{2,}", txt) if w not in STOP]
        hit = sum(1 for w in words if re.sub(r"(으로|에서|에게|하였|이다|였다|은|는|이|가|을|를|의|에|와|과|로|도)$", "", w)[:4] in SITE_FLAT)
        if words and hit / len(words) < .6: low.append((p, round(hit / len(words), 2), txt[:70]))
print(f"[7] 교사용 여백 설명 {notes}개 → 반영률 60% 미만 {len(low)}개 (아래는 표현만 다르게 이미 들어간 것인지 눈으로 확인)")
for x in low: print("    ?", *x)

# ── 8) 퀴즈용 사실 데이터(facts.js) ↔ 교과서 원문(표시한 쪽 ±1) ──
import subprocess
facts_json = subprocess.run(["node", "-e", "global.window={};require('vm').runInThisContext(require('fs').readFileSync('facts.js','utf8'));console.log(JSON.stringify(window.FACTS))"], cwd=SITE, capture_output=True, text=True, encoding="utf-8").stdout
FACTS = json.loads(facts_json)
def page_sq(ps):
    txt = ""
    for p in ps:
        for q in (p - 1, p, p + 1):
            if q in PDF_TEXT: txt += PDF_TEXT[q]
    return squash(txt)
FSTOP = set("하였다 있었다 되었다 이다 이후 당시 위해 대한 통해 하는 있는 함께 등을 등이 하여 처음 크게 모두 다시 실제로 이름 가장 사람 다른 사이 대신 오히려 받았다 만들었다 세웠다".split())
def stem(w): return re.sub(r"(으로|에서|에게|하였다|이었다|였다|이다|하여|하고|하는|하였으나|되어|되었다|은|는|이|가|을|를|의|에|와|과|로|도|만)$", "", w)
# 사람이 교과서와 직접 대조해 '표현만 다르고 내용은 맞음'을 확인한 항목
REVIEWED_OK = {"여운형", "김재규", "국민 보도 연맹", "국민 방위군 사건", "5·16 군사 정변", "YH 무역 사건", "국가 보안법 개정", "중앙정보부 창설", "보도 지침", "무상 몰수·무상 분배", "정전", "양원제", "단임", "국가 보위 비상 대책 위원회"}  # 2026-12-07 대조: 날짜 표기·풀어 쓴 정의·교사용 설명 근거
f_fail = []; nf = 0
for kind in ("people", "orgs", "events", "policies", "terms"):
    for e in FACTS[kind]:
        if e["n"] in REVIEWED_OK: nf += len(e.get("f") or [1]); continue
        src = page_sq(e["p"])
        if squash(e["n"].split("(")[0]) not in src and kind != "policies":
            f_fail.append((kind, e["n"], "이름이 표시한 쪽에 없음", e["p"]))
        for t in (e.get("f") or [e.get("d")]):
            nf += 1
            ws = [stem(w) for w in re.findall(r"[가-힣A-Za-z0-9]{2,}", t) if w not in FSTOP]
            ws = [w for w in ws if len(w) >= 2]
            miss = [w for w in ws if squash(w[:4]) not in src]
            if ws and len(miss) / len(ws) > .3:
                f_fail.append((kind, e["n"], f"근거 약함({len(ws)-len(miss)}/{len(ws)}) 없는 말: {' '.join(miss[:8])}", t[:60]))
print(f"[8] 퀴즈용 사실 {nf}개(인물·단체·사건·정책·용어) ↔ 교과서 원문 → 확인 필요 {len(f_fail)}개")
for x in f_fail: print("    ?", *x)

# ── 9) 자동 생성 문제 무결성 (보기 부족·중복·정답 없음, 30번씩 뽑아 보기) ──
r = subprocess.run(["node", os.path.join("src", "quizcheck.js")], cwd=SITE, capture_output=True, text=True, encoding="utf-8")
print("[9] 자동 생성 문제:", r.stdout.strip().splitlines()[0] if r.stdout else r.stderr[:200])
bad_lines = [l for l in r.stdout.splitlines() if l.startswith(("no-right", "few-choices", "dup "))]
print("    문제 있는 유형:", bad_lines or "없음")

# ── 10) 시간 순 학습 페이지: 모든 블록이 정확히 한 번씩 ──
r = subprocess.run(["node", os.path.join("src", "timecheck.js")], cwd=SITE, capture_output=True, text=True, encoding="utf-8")
print("[10]", r.stdout.strip() or r.stderr[:200])
