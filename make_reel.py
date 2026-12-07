"""릴스 1편 제작: 장면 이미지 + AI 내레이션(edge-tts, 남·여 번갈아) + 첫 알림음 + 잔잔한 배경음 → out/reel.mp4"""
import asyncio, json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont
import edge_tts
from topics import ALL

W, H = 1080, 1920
GOLD, INK = (236, 189, 85), (18, 25, 52)
FONT = {k: f"/usr/share/fonts/opentype/noto/NotoSansCJK-{k}.ttc" for k in ("Black", "Bold", "Regular")}
f = lambda k, s: ImageFont.truetype(FONT[k], s, index=1)  # index 1 = 한국어
VOICES = ["ko-KR-SunHiNeural", "ko-KR-InJoonNeural"]  # 여·남 번갈아

def frame(base, title, body="", cta=False):
    im = base.copy(); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, W, 10), fill=GOLD)
    d.text((W // 2, 150), "상조체크", font=f("Black", 44), fill=GOLD, anchor="mm")
    y = 760 if body else 900
    for line in title.split("\n"):
        d.text((W // 2, y), line, font=f("Black", 84), fill="white", anchor="mm"); y += 112
    y += 40
    for line in (body.split("\n") if body else []):
        d.text((W // 2, y), line, font=f("Bold", 52), fill=(230, 232, 240), anchor="mm"); y += 76
    if cta:
        d.rounded_rectangle((170, 1500, 910, 1640), radius=70, fill=GOLD)
        d.text((W // 2, 1570), "프로필 링크 → 상조체크", font=f("Black", 52), fill=INK, anchor="mm")
    d.text((W // 2, 1820), "sangjocheck.co.kr", font=f("Regular", 36), fill=(200, 204, 216), anchor="mm")
    return im

def speakable(t):  # 화면 글자를 읽기 좋은 문장으로
    return t.replace("\n", " ").replace("·", ", ").replace("→", "").replace("①", "첫째,").replace("②", "둘째,").replace("(", " ").replace(")", " ")

def dur(p):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p]).strip())

async def main(idx):
    item = ALL[idx % len(ALL)]
    voice = VOICES[idx % 2]
    os.makedirs("out", exist_ok=True)
    base = Image.blend(Image.open(f"assets/{item['bg']}.jpg").convert("RGB"), Image.new("RGB", (W, H), INK), 0.58)
    scenes = list(item["scenes"]) + [(item["cta"], "")]
    parts = []
    for i, (t, b) in enumerate(scenes):
        cta = i == len(scenes) - 1
        frame(base, t, b, cta).save(f"out/s{i}.png")
        say = speakable(t + ". " + b) if not cta else speakable(t) + ". 프로필 링크의 상조체크에서 확인하세요."
        await edge_tts.Communicate(say, voice, rate="+4%").save(f"out/a{i}.mp3")
        parts.append((f"out/s{i}.png", f"out/a{i}.mp3", dur(f"out/a{i}.mp3") + 0.5))
    # 장면별 클립(이미지 + 목소리) → 이어 붙이기
    for i, (img, aud, d) in enumerate(parts):
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-loop", "1", "-t", f"{d:.2f}", "-i", img, "-i", aud,
                        "-filter_complex", f"[1:a]apad=whole_dur={d:.2f}[a];[0:v]{'fade=t=in:d=0.25,' if i else ''}format=yuv420p[v]",
                        "-map", "[v]", "-map", "[a]", "-r", "30", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
                        "-c:a", "aac", "-ar", "44100", "-ac", "2", "-shortest", f"out/c{i}.mp4"], check=True)
    with open("out/list.txt", "w") as fp:
        fp.writelines(f"file 'c{i}.mp4'\n" for i in range(len(parts)))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "out/list.txt", "-c", "copy", "out/body.mp4"], check=True)
    total = dur("out/body.mp4")
    # 첫 0.3초 알림음 + 잔잔한 화음(직접 합성, 저작권 없음)을 목소리 아래로
    bed = (f"sine=f=880:d=0.35,volume=0.12,afade=t=out:st=0.05:d=0.3[ding];"
           f"sine=f=220:d={total},volume=0.025[b1];sine=f=277.18:d={total},volume=0.018[b2];sine=f=329.63:d={total},volume=0.015[b3];"
           f"[b1][b2][b3]amix=inputs=3,afade=t=in:d=1.5,afade=t=out:st={max(total-2,0)}:d=2[bed];"
           f"[0:a][bed][ding]amix=inputs=3:duration=first:normalize=0[a]")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "out/body.mp4", "-filter_complex", bed, "-map", "0:v", "-map", "[a]",
                    "-c:v", "copy", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "out/reel.mp4"], check=True)
    json.dump({"idx": idx, "voice": voice, "caption": item["caption"], "seconds": round(dur("out/reel.mp4"), 1)},
              open("out/meta.json", "w"), ensure_ascii=False)
    print(open("out/meta.json").read())

if __name__ == "__main__":
    asyncio.run(main(int(sys.argv[1])))
