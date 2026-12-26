"""주간 원고 검사: 새로 붙은 원고가 형식·출처·중복·발행 번호 규칙을 지키는지 본다. 하나라도 어기면 종료 코드 1.
사용: python3 check_topics.py [--base origin/main] [--require-new]   (기준: 그 브랜치의 topics.py와 state.json)
결과 요약은 out/check_report.md 에도 남긴다(PR 본문에 붙임)."""
import difflib, importlib.util, json, os, re, subprocess, sys, tempfile

base_ref = sys.argv[sys.argv.index("--base") + 1] if "--base" in sys.argv else "origin/main"
LIMIT = {"title": 16, "body": 22, "cta": 14}  # 한 줄 글자 수 (기존 원고 최대치 기준: 16·21·13)
SIM = 0.72  # 상 용어가 아닌 원고끼리 본문 유사도가 이 이상이면 중복으로 본다

def show(path):
    return subprocess.check_output(["git", "show", f"{base_ref}:{path}"], text=True)

def load(src, name):
    d = tempfile.mkdtemp()
    p = os.path.join(d, f"{name}.py")
    open(p, "w").write(src)
    spec = importlib.util.spec_from_file_location(name, p)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    return m.ALL

base = load(show("topics.py"), "topics_base")
new = load(open("topics.py").read(), "topics_new")
nxt = json.loads(show("state.json"))["next"]
played = lambda A, i: A[i % len(A)]
txt = lambda a: " ".join(t + " " + b for t, b in a["scenes"]).replace("\n", " ")
term = lambda a: (re.findall(r"'(.+?)'", a["scenes"][0][0]) or [None])[0] if a["scenes"][0][0].startswith("부고에 '") else None

err, ok = [], []
assets = {f[:-4] for f in os.listdir("assets") if f.endswith(".jpg")}
hrefs = {a["href"] for a in base}

# 1) 이미 나간 번호의 원고는 그대로여야 한다
for i in range(nxt):
    if played(new, i)["caption"] != played(base, i)["caption"]:
        err.append(f"{i}번은 이미 발행됐는데 원고가 바뀝니다. 새 원고는 {nxt}번 이후에만 넣으세요."); break

# 2) 새 원고 찾기
basecaps = {a["caption"] for a in base}
added = [(i, a) for i, a in enumerate(new) if a["caption"] not in basecaps]
if not added and "--require-new" in sys.argv: err.append("새 원고가 없습니다.")
for i, a in added:
    if i < nxt: err.append(f"'{a.get('title')}'가 이미 지나간 {i}번 자리에 있습니다(현재 다음 차례 {nxt}). 다시 생성하세요.")

# 3) 형식·출처
for i, a in added:
    name = a.get("title") or a.get("caption", "")[:20]
    for k in ("bg", "scenes", "cta", "caption", "href", "title", "src"):
        if k not in a: err.append(f"{name}: '{k}' 항목이 없습니다.")
    if any(k not in a for k in ("bg", "scenes", "cta", "caption", "href")): continue
    if a["bg"] not in assets: err.append(f"{name}: 배경 '{a['bg']}'이 assets에 없습니다({', '.join(sorted(assets))}).")
    if a["href"] not in hrefs: err.append(f"{name}: 사이트 주소 '{a['href']}'는 기존 원고에 없던 주소입니다. 있는 페이지만 쓰세요.")
    if len(a["scenes"]) != 4: err.append(f"{name}: 장면은 4개여야 합니다.")
    for t, b in a["scenes"]:
        for l in t.split("\n"):
            if len(l) > LIMIT["title"]: err.append(f"{name}: 제목 줄이 깁니다({len(l)}자 > {LIMIT['title']}): {l}")
        for l in (b.split("\n") if b else []):
            if len(l) > LIMIT["body"]: err.append(f"{name}: 설명 줄이 깁니다({len(l)}자 > {LIMIT['body']}): {l}")
        if t.count("\n") > 1 or b.count("\n") > 2: err.append(f"{name}: 줄 수가 많습니다(제목 2줄, 설명 3줄까지).")
    for l in a["cta"].split("\n"):
        if len(l) > LIMIT["cta"]: err.append(f"{name}: 마무리 줄이 깁니다({len(l)}자 > {LIMIT['cta']}): {l}")
    if "#상조체크" not in a["caption"]: err.append(f"{name}: 캡션에 #상조체크가 없습니다.")
    src = a.get("src") or []
    if not src or not all(isinstance(s, str) and s.startswith("https://") for s in src):
        err.append(f"{name}: 출처(src)가 없거나 https 주소가 아닙니다.")

# 4) 중복 (상 용어 편은 용어로, 나머지는 본문 유사도로)
pool = list(base)
for i, a in added:
    if "scenes" not in a: continue
    ta = term(a)
    for b in pool:
        tb = term(b)
        if ta or tb:
            if ta and ta == tb: err.append(f"{a.get('title')}: 상 용어 '{ta}'는 이미 있습니다."); break
        elif difflib.SequenceMatcher(None, txt(a), txt(b)).ratio() >= SIM:
            err.append(f"{a.get('title')}: 기존 원고 '{b.get('title')}'와 너무 비슷합니다."); break
    pool.append(a)

ok.append(f"다음 차례 {nxt}번 기준, 새 원고 {len(added)}편 ({added[0][0] if added else '-'}번부터)")
rep = ["### 자동 검사 결과", ""] + [f"- {s}" for s in ok] + ([f"- ❌ {e}" for e in err] if err else ["- 형식·출처·중복·발행 번호 검사 통과"])
os.makedirs("out", exist_ok=True)
open("out/check_report.md", "w").write("\n".join(rep) + "\n")
print("\n".join(rep))
sys.exit(1 if err else 0)
