"""MozziMemo 자료 형식. 웹판 web/public/memo/model.js 와 같아야 한다 (백업 파일을 서로 읽는다).

메모 = { id, title, body:[줄], images:{번호:그림}, color, alpha, top, show, fold, x, y, w, h, order,
         created, updated, deleted, lock, alarm }
줄   = { t:"p|dot|num|todo", on:체크, r:[[글, {b,i,u,s,c:"#색",z:"s|l|x"}]] }  또는  { t:"img", id, w:폭% }
시각은 모두 1970년부터의 밀리초(웹과 같음)."""
import base64
import json
import os
import re
import time
import unicodedata
from datetime import datetime, timedelta

# (이름, 한글 이름, 바탕색, 어두운 색인지)
COLORS = [("lemon", "레몬", "#FFF3B0", False), ("apricot", "살구", "#FFE1BA", False), ("peach", "복숭아", "#FFD5CA", False),
          ("pink", "분홍", "#FFD8E7", False), ("lilac", "라일락", "#E6DCFF", False), ("sky", "하늘", "#D0E7FF", False),
          ("mint", "민트", "#CBF2E7", False), ("leaf", "연두", "#DEF3C3", False), ("sand", "모래", "#EFE8DA", False),
          ("gray", "회색", "#E6EAF0", False), ("white", "흰색", "#FFFFFF", False), ("navy", "남색", "#27346B", True),
          ("forest", "숲", "#1F5142", True), ("grape", "포도", "#4B2E6B", True), ("brick", "벽돌", "#7A2E2E", True),
          ("ink", "먹색", "#23272F", True)]
INKS = [("", "기본"), ("#DC2626", "빨강"), ("#EA580C", "주황"), ("#CA8A04", "겨자"), ("#16A34A", "초록"), ("#0891B2", "청록"),
        ("#2563EB", "파랑"), ("#7C3AED", "보라"), ("#DB2777", "진분홍"), ("#64748B", "회색"), ("#0F172A", "검정"), ("#FFFFFF", "흰색")]
SORTS = [("manual", "내가 정한 순서"), ("updated", "수정한 날짜"), ("created", "만든 날짜"), ("text", "가나다순")]
DAY = 86400000
KEEP = 30 * DAY              # 휴지통에 두는 기간
HEAD = 34                    # 접었을 때(머리줄) 높이
KINDS = ("dot", "num", "todo")


def now():
    return int(time.time() * 1000)


def new_id():
    return os.urandom(8).hex()


def color_of(cid):
    return next((c for c in COLORS if c[0] == cid), COLORS[0])


def empty():
    return [{"t": "p", "r": []}]


def blank(**o):
    t = now()
    return {"id": new_id(), "title": "", "body": empty(), "images": {}, "color": "lemon", "alpha": 100, "top": False,
            "show": True, "fold": False, "x": 40, "y": 40, "w": 300, "h": 280, "order": t, "created": t, "updated": t,
            "deleted": 0, "lock": None, "alarm": None, **o}


def line_text(b):
    return "" if b["t"] == "img" else "".join(r[0] for r in b.get("r", []))


def plain(n):
    return "\n".join(line_text(b) for b in n["body"]).strip()


def todos(n):
    """(끝낸 일, 모든 일). 체크 상자가 없으면 None"""
    rows = [b for b in n["body"] if b["t"] == "todo" and line_text(b).strip()]
    return (sum(1 for b in rows if b.get("on")), len(rows)) if rows else None


def has_image(n):
    return any(b["t"] == "img" for b in n["body"])


def is_empty(n):
    return not n["lock"] and not n["title"].strip() and not plain(n) and not has_image(n)


def label(n):
    if n["lock"] and not n["body"]:
        return "잠긴 메모"
    if n["title"].strip():
        return n["title"].strip()
    first = next((x.strip() for x in plain(n).split("\n") if x.strip()), "")
    return first[:60] or "새 메모"


def lines_text(body):
    out, k = [], 0
    for b in body:
        k = k + 1 if b["t"] == "num" else 0
        mark = {"todo": "[x] " if b.get("on") else "[ ] ", "dot": "- ", "num": f"{k}. ", "img": "(사진)"}.get(b["t"], "")
        out.append(mark + line_text(b))
    return out


def to_text(n):
    head = [n["title"].strip()] if n["title"].strip() else []
    return "\r\n".join(head + lines_text(n["body"]))


# ───── 바깥에서 들어온 메모는 아는 값만 남긴다 ─────
_HEX = re.compile(r"^#[0-9a-fA-F]{6}$")
_PIC = re.compile(r"^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$")
_B64 = re.compile(r"^[A-Za-z0-9+/=]+$")
_IMG = re.compile(r"^[a-z0-9]{1,32}$")


def _num(v, d, lo, hi, whole=True):
    if isinstance(v, bool) or not isinstance(v, (int, float)) or v != v:
        return d
    v = min(hi, max(lo, v))
    return int(round(v)) if whole else v


def _str(v, n):
    return v[:n] if isinstance(v, str) else ""


def join_runs(runs):
    """모양이 같은 이웃 글을 하나로 합친다"""
    out = []
    for s, y in runs:
        if not s:
            continue
        if out and out[-1][1] == y:
            out[-1][0] += s
        else:
            out.append([s, dict(y)])
    return out


def clean_body(rows):
    out = []
    for b in (rows if isinstance(rows, list) else [])[:5000]:
        if not isinstance(b, dict):
            continue
        if b.get("t") == "img":
            if isinstance(b.get("id"), str) and _IMG.match(b["id"]):
                out.append({"t": "img", "id": b["id"], "w": _num(b.get("w"), 100, 10, 100)})
            continue
        runs = []
        for x in b.get("r") if isinstance(b.get("r"), list) else []:
            if not isinstance(x, list) or not x or not isinstance(x[0], str) or not x[0]:
                continue
            y = x[1] if len(x) > 1 and isinstance(x[1], dict) else {}
            o = {k: 1 for k in "bius" if y.get(k)}
            if isinstance(y.get("c"), str) and _HEX.match(y["c"]):
                o["c"] = y["c"].upper()
            if y.get("z") in ("s", "l", "x"):
                o["z"] = y["z"]
            runs.append([x[0][:100000], o])
        row = {"t": b.get("t") if b.get("t") in KINDS else "p", "r": runs}
        if row["t"] == "todo" and b.get("on"):
            row["on"] = 1
        out.append(row)
    return out or empty()


def clean_images(m):
    return {k: v for k, v in (m.items() if isinstance(m, dict) else [])
            if isinstance(k, str) and _IMG.match(k) and isinstance(v, str) and _PIC.match(v)}


def _alarm(a):
    if not isinstance(a, dict) or not a.get("at"):
        return None
    o = {"at": _num(a["at"], 0, 0, 1e15), "every": a.get("every") if a.get("every") in ("day", "week", "month") else ""}
    nxt = a.get("next")
    if isinstance(nxt, dict) and nxt.get("at"):
        o["next"] = {"at": _num(nxt["at"], 0, 0, 1e15), "every": nxt.get("every") if nxt.get("every") in ("day", "week", "month") else ""}
    return o


def clean(n):
    if not isinstance(n, dict) or not isinstance(n.get("id"), str) or not re.match(r"^[a-z0-9]{4,40}$", n["id"]):
        return None
    t, k = now(), n.get("lock")
    lock = None
    if isinstance(k, dict) and all(isinstance(k.get(x), str) and _B64.match(k[x]) for x in ("salt", "iv", "data")):
        lock = {"salt": k["salt"], "iv": k["iv"], "data": k["data"], "iter": _num(k.get("iter"), 310000, 1000, 2000000)}
    return {"id": n["id"], "title": "" if lock else _str(n.get("title"), 200), "body": [] if lock else clean_body(n.get("body")),
            "images": {} if lock else clean_images(n.get("images")), "color": color_of(n.get("color"))[0],
            "alpha": _num(n.get("alpha"), 100, 30, 100), "top": bool(n.get("top")), "show": n.get("show") is not False,
            "fold": bool(n.get("fold")), "x": _num(n.get("x"), 40, -20000, 20000), "y": _num(n.get("y"), 40, -20000, 20000),
            "w": _num(n.get("w"), 300, 160, 4000), "h": _num(n.get("h"), 280, 80, 4000),
            "order": _num(n.get("order"), t, -1e15, 1e15, False), "created": _num(n.get("created"), t, 0, 1e15),
            "updated": _num(n.get("updated"), t, 0, 1e15), "deleted": _num(n.get("deleted"), 0, 0, 1e15), "lock": lock,
            "alarm": _alarm(n.get("alarm"))}


# ───── 잠금: PBKDF2-SHA256 → AES-256-GCM. 비밀번호는 어디에도 저장하지 않는다 ─────
ITER = 310000


def _derive(pw, salt, count):
    import hashlib
    return hashlib.pbkdf2_hmac("sha256", unicodedata.normalize("NFC", pw).encode("utf-8"), salt, count, 32)


def _b64(b):
    return base64.b64encode(b).decode("ascii")


def new_key(pw):
    salt = os.urandom(16)
    return {"key": _derive(pw, salt, ITER), "salt": _b64(salt), "iter": ITER}


def seal(n, k):
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    iv = os.urandom(12)
    raw = json.dumps({"title": n["title"], "body": n["body"], "images": n["images"]}, ensure_ascii=False).encode("utf-8")
    return {"salt": k["salt"], "iter": k["iter"], "iv": _b64(iv), "data": _b64(AESGCM(k["key"]).encrypt(iv, raw, None))}


def unseal(lock, k):
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    raw = AESGCM(k["key"]).decrypt(base64.b64decode(lock["iv"]), base64.b64decode(lock["data"]), None)
    d = json.loads(raw.decode("utf-8"))
    return {"title": _str(d.get("title"), 200), "body": clean_body(d.get("body")), "images": clean_images(d.get("images"))}


def open_lock(lock, pw):
    """비밀번호가 맞으면 (열쇠, 내용), 틀리면 None"""
    from cryptography.exceptions import InvalidTag
    k = {"key": _derive(pw, base64.b64decode(lock["salt"]), lock["iter"]), "salt": lock["salt"], "iter": lock["iter"]}
    try:
        return k, unseal(lock, k)
    except (InvalidTag, ValueError):
        return None


# ───── 백업 파일 (.mozzimemo) ─────
def pack(notes):
    return json.dumps({"app": "MozziMemo", "v": 1, "at": now(), "notes": notes}, ensure_ascii=False)


def unpack(text):
    try:
        d = json.loads(text.lstrip("\ufeff"))
    except ValueError:
        return None
    if not isinstance(d, dict) or d.get("app") != "MozziMemo" or not isinstance(d.get("notes"), list):
        return None
    return {"at": d.get("at"), "notes": [x for x in map(clean, d["notes"]) if x]}


# ───── 찾기 · 순서 ─────
def find(notes, q="", which="all", sort="updated"):
    words = q.lower().split()

    def hit(n):
        if bool(n["deleted"]) != (which == "trash"):
            return False
        if (which == "show" and not n["show"]) or (which == "hide" and n["show"]):
            return False
        hay = (n["title"] + "\n" + plain(n)).lower()
        return all(w in hay for w in words)

    rows = [n for n in notes if hit(n)]
    if which == "trash":
        return sorted(rows, key=lambda n: -n["deleted"])
    keys = {"manual": lambda n: -n["order"], "created": lambda n: -n["created"], "text": lambda n: label(n).lower()}
    return sorted(rows, key=keys.get(sort, lambda n: -n["updated"]))


def next_alarm(a, at=None):
    """되풀이 알림의 다음 시각. 한 번만 울리는 알림이면 None"""
    at = at or now()
    if a.get("next"):
        return a["next"]
    if not a["every"]:
        return None
    first = datetime.fromtimestamp(a["at"] / 1000)
    d, m = first, 0
    while d.timestamp() * 1000 <= at:
        if a["every"] == "day":
            d += timedelta(days=1)
        elif a["every"] == "week":
            d += timedelta(days=7)
        else:
            m += 1
            y, mo = first.year + (first.month - 1 + m) // 12, (first.month - 1 + m) % 12 + 1
            last = (datetime(y + mo // 12, mo % 12 + 1, 1) - timedelta(days=1)).day
            d = first.replace(year=y, month=mo, day=min(first.day, last))
    return {"at": int(d.timestamp() * 1000), "every": a["every"]}


# ───── 자석 · 배치 (상자 = (x, y, w, h)) ─────
def snap(r, others, area, near=10, gap=8):
    """움직이는 상자 r 을 다른 상자들과 화면(area) 가장자리에 붙인 자리 (x, y)"""
    x, y, w, h = r

    def fit(lo, size, s, e, rows):
        best, to = near + 1, lo
        cand = [s, e - size]
        for a, b in rows:
            cand += [b + gap, a - gap - size, a, b - size]
        for v in cand:
            if abs(v - lo) < best:
                best, to = abs(v - lo), v
        return to

    pad = gap + near
    xs = [(a, a + c) for a, b, c, d in others if y < b + d + pad and y + h > b - pad]
    ys = [(b, b + d) for a, b, c, d in others if x < a + c + pad and x + w > a - pad]
    return fit(x, w, area[0], area[0] + area[2], xs), fit(y, h, area[1], area[1] + area[3], ys)


def arrange(kind, sizes, area, gap=12):
    """grid 바둑판 · top 위쪽부터 · left 왼쪽부터 · stack 겹쳐 놓기 → [(x, y)]"""
    ax, ay, aw, ah = area
    if kind == "stack":
        return [(ax + gap + (i % 12) * 28, ay + gap + (i % 12) * 34) for i in range(len(sizes))]
    if kind == "left":
        out, x, y, wide = [], ax + gap, ay + gap, 0
        for w, h in sizes:
            if y > ay + gap and y + h > ay + ah:
                x, y, wide = x + wide + gap, ay + gap, 0
            out.append((x, y))
            y += h + gap
            wide = max(wide, w)
        return out
    rows, x = [[]], gap
    for i, (w, h) in enumerate(sizes):
        if rows[-1] and x + w + gap > aw:
            rows.append([])
            x = gap
        rows[-1].append(i)
        x += w + gap
    rows = [r for r in rows if r]
    hs = [max(sizes[i][1] for i in r) for r in rows]
    total = sum(hs) + gap * (len(rows) - 1)
    out = [None] * len(sizes)
    y = ay + max(gap, (ah - total) / 2) if kind == "grid" else ay + gap
    for r, rh in zip(rows, hs):
        w = sum(sizes[i][0] for i in r) + gap * (len(r) - 1)
        px = ax + max(gap, (aw - w) / 2)
        for i in r:
            out[i] = (int(round(px)), int(round(y)))
            px += sizes[i][0] + gap
        y += rh + gap
    return out
