"""스레드 글 발행: 릴스와 같은 주제를 글로 올리고, 첫 답글에 사이트 링크. 토큰은 주 1회 자동 갱신해 암호화 저장."""
import base64, hashlib, json, os, sys, time, requests
from cryptography.fernet import Fernet
from topics import ALL

G = "https://graph.threads.net/v1.0"
ENC = "threads_token.enc"
f = Fernet(base64.urlsafe_b64encode(hashlib.sha256(os.environ["META_TOKEN"].encode()).digest()))

def load():
    if os.path.exists(ENC):
        return json.loads(f.decrypt(open(ENC, "rb").read()))
    return {"t": os.environ["THREADS_TOKEN"], "r": 0}

def save(d):
    open(ENC, "wb").write(f.encrypt(json.dumps(d).encode()))

def casual(t):  # 스레드 말투(반말)로
    for a, b in (("하셨나요", "했어"), ("하세요", "해"), ("입니다", "이야"), ("습니다", "어"), ("있어요", "있어"), ("없어요", "없어"),
                 ("돼요", "돼"), ("에요", "야"), ("예요", "야"), ("나요?", "?"), ("까요?", "까?"), ("마세요", "마"), ("주세요", "줘")):
        t = t.replace(a, b)
    return t

def post(tok, text, reply_to=None, tag=None):
    data = {"media_type": "TEXT", "text": text, "access_token": tok}
    if tag: data["topic_tag"] = tag
    if reply_to: data["reply_to_id"] = reply_to
    c = requests.post(f"{G}/me/threads", data=data).json()
    if "id" not in c: raise SystemExit(f"스레드 생성 실패: {c.get('error', {}).get('message')}")
    time.sleep(5)
    p = requests.post(f"{G}/me/threads_publish", data={"creation_id": c["id"], "access_token": tok}).json()
    if "id" not in p: raise SystemExit(f"스레드 발행 실패: {p.get('error', {}).get('message')}")
    return p["id"]

d = load()
if time.time() - d["r"] > 7 * 86400:  # 60일 만료 전 주 1회 갱신
    r = requests.get("https://graph.threads.net/refresh_access_token", params={"grant_type": "th_refresh_token", "access_token": d["t"]}).json()
    if r.get("access_token"): d = {"t": r["access_token"], "r": int(time.time())}; print("스레드 토큰 갱신")
    else: print("토큰 갱신 실패:", r.get("error", {}).get("message"))
save(d)

a = ALL[json.load(open("out/meta.json"))["idx"] % len(ALL)]
# 노출 공식: 첫 줄 공감 질문(반말) → 짧은 핵심 → 댓글 유도 질문, 주제 태그 1개, 링크는 답글
lines = [casual(a["scenes"][0][0].replace("\n", " ")), ""]
for t, b in a["scenes"][1:]:
    lines.append("✔ " + casual(t.replace("\n", " ")) + (" — " + casual(b.replace("\n", " ")) if b else ""))
lines += ["", f"📍 {a.get('region', '우리 지역')} 장례식장·부고 정보도 정리해 뒀어", "", "다들 이럴 때 어떻게 해? 댓글로 알려줘 👇", "(저장해두면 급할 때 바로 꺼내 봄)"]
tag = next((w[1:] for w in a["caption"].split() if w.startswith("#") and w != "#상조체크"), None)
pid = post(d["t"], "\n".join(lines)[:490], tag=tag)
print("스레드 발행:", pid)
post(d["t"], f"정리본은 여기 👉 https://sangjocheck.co.kr{a['href']}", reply_to=pid)
print("링크 답글 완료")
