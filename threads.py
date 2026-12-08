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

def post(tok, text, reply_to=None):
    data = {"media_type": "TEXT", "text": text, "access_token": tok}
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
lines = [a["title"], ""]
for t, b in a["scenes"][1:]:
    lines.append("▪ " + t.replace("\n", " "))
    if b: lines.append(b.replace("\n", " "))
lines += ["", "필요한 분께 공유해 주세요 🙏"]
pid = post(d["t"], "\n".join(lines)[:490])
print("스레드 발행:", pid)
post(d["t"], f"자세히 보기 👉 https://sangjocheck.co.kr{a['href']}", reply_to=pid)
print("링크 답글 완료")
