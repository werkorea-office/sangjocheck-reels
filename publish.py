"""만든 릴스를 인스타그램(릴스)·유튜브(쇼츠)에 올린다. 한쪽이 실패해도 다른 쪽은 진행하고, 실패하면 종료 코드 1."""
import json, os, sys, time, requests

meta = json.load(open("out/meta.json"))
video_url = sys.argv[1]  # 공개 저장소에 올린 mp4 주소(인스타가 직접 가져감)
G = "https://graph.facebook.com/v21.0"
ok = True

def instagram():
    tok, ig = os.environ.get("META_TOKEN"), os.environ.get("IG_USER_ID", "17841478477414143")
    if not tok: print("인스타: 토큰 없음, 건너뜀"); return True
    r = requests.post(f"{G}/{ig}/media", data={"media_type": "REELS", "video_url": video_url, "caption": "📌 저장해두면 급할 때 바로 꺼내 봐요\n\n" + meta["caption"] + "\n\n👉 자세한 내용은 프로필 링크",
                                               "share_to_feed": "true", "thumb_offset": "1500", "access_token": tok}).json()
    cid = r.get("id")
    if not cid: print("인스타 컨테이너 실패:", r); return False
    for _ in range(40):  # 최대 약 6분 처리 대기
        time.sleep(9)
        s = requests.get(f"{G}/{cid}", params={"fields": "status_code,status", "access_token": tok}).json()
        if s.get("status_code") == "FINISHED": break
        if s.get("status_code") == "ERROR": print("인스타 처리 오류:", s); return False
    p = requests.post(f"{G}/{ig}/media_publish", data={"creation_id": cid, "access_token": tok}).json()
    print("인스타 발행:", p); return "id" in p

def youtube():
    cid, sec, ref = (os.environ.get(k) for k in ("YT_CLIENT_ID", "YT_CLIENT_SECRET", "YT_REFRESH_TOKEN"))
    if not (cid and sec and ref): print("유튜브: 인증 정보 없음, 건너뜀"); return True
    at = requests.post("https://oauth2.googleapis.com/token", data={"client_id": cid, "client_secret": sec,
                       "refresh_token": ref, "grant_type": "refresh_token"}).json().get("access_token")
    if not at: print("유튜브 토큰 갱신 실패"); return False
    cap = meta["caption"]
    title = cap.split(" #")[0][:90] + " #Shorts"
    body = {"snippet": {"title": title, "description": cap + "\n\n자세한 내용: https://sangjocheck.co.kr", "categoryId": "27",
                        "defaultLanguage": "ko"}, "status": {"privacyStatus": "public", "selfDeclaredMadeForKids": False}}
    init = requests.post("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
                         headers={"Authorization": f"Bearer {at}", "Content-Type": "application/json; charset=UTF-8",
                                  "X-Upload-Content-Type": "video/mp4"}, data=json.dumps(body))
    loc = init.headers.get("Location")
    if not loc: print("유튜브 업로드 시작 실패:", init.text[:300]); return False
    up = requests.put(loc, headers={"Authorization": f"Bearer {at}", "Content-Type": "video/mp4"}, data=open("out/reel.mp4", "rb"))
    print("유튜브 업로드:", up.status_code, up.text[:200]); return up.status_code in (200, 201)

for name, fn in (("instagram", instagram), ("youtube", youtube)):
    try:
        ok = fn() and ok
    except Exception as e:
        print(name, "예외:", e); ok = False
sys.exit(0 if ok else 1)
