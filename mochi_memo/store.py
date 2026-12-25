"""메모 보관: %APPDATA%\\MochiMemo\\notes 에 메모마다 파일 하나.
파일은 윈도우의 자료 보호 기능(DPAPI)으로 암호화해서 이 PC의 이 윈도우 사용자만 열 수 있다.
비밀번호로 잠근 메모는 그 안에서 한 번 더 비밀번호로 암호화되어 있다(model.seal)."""
import ctypes
import json
import os
import sys
import zlib
from datetime import datetime

import model as M

IS_WIN = sys.platform == "win32"
MAGIC = b"MZM1"
KEEP_BACKUPS = 14


class _Blob(ctypes.Structure):
    _fields_ = [("n", ctypes.c_uint32), ("p", ctypes.c_void_p)]


def _dpapi(data, protect):
    crypt32, kernel32 = ctypes.WinDLL("crypt32"), ctypes.WinDLL("kernel32")
    fn = crypt32.CryptProtectData if protect else crypt32.CryptUnprotectData
    fn.argtypes = [ctypes.POINTER(_Blob), ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p,
                   ctypes.c_uint32, ctypes.POINTER(_Blob)]
    fn.restype = ctypes.c_int
    kernel32.LocalFree.argtypes = [ctypes.c_void_p]
    buf = ctypes.create_string_buffer(data, len(data))
    src, out = _Blob(len(data), ctypes.cast(buf, ctypes.c_void_p)), _Blob()
    if not fn(ctypes.byref(src), None, None, None, None, 1, ctypes.byref(out)):      # 1 = 물음 창을 띄우지 않음
        raise OSError("윈도우 자료 보호 기능을 쓰지 못했습니다")
    try:
        return ctypes.string_at(out.p, out.n)
    finally:
        kernel32.LocalFree(out.p)


def encode(text):
    raw = zlib.compress(text.encode("utf-8"), 6)
    return MAGIC + (b"W" + _dpapi(raw, True) if IS_WIN else b"P" + raw)


def decode(data):
    if data[:4] != MAGIC:
        raise ValueError("MozziMemo 파일이 아닙니다")
    raw = data[5:]
    return zlib.decompress(_dpapi(raw, False) if data[4:5] == b"W" else raw).decode("utf-8")


def write_file(path, data):
    """쓰다가 전원이 꺼져도 원래 파일이 깨지지 않게 옆에 쓴 다음 바꾼다"""
    tmp = path + ".tmp"
    with open(tmp, "wb") as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)


class Store:
    def __init__(self, root):
        self.notes_dir = os.path.join(root, "notes")
        self.backup_dir = os.path.join(root, "backup")
        for d in (self.notes_dir, self.backup_dir):
            os.makedirs(d, exist_ok=True)

    def load(self):
        """(메모 목록, 읽지 못한 파일 수). 읽지 못한 파일은 지우지 않고 그대로 둔다"""
        out, bad = [], 0
        for name in os.listdir(self.notes_dir):
            if not name.endswith(".dat"):
                continue
            try:
                with open(os.path.join(self.notes_dir, name), "rb") as f:
                    n = M.clean(json.loads(decode(f.read())))
            except (OSError, ValueError, zlib.error):
                n = None
            if n:
                out.append(n)
            else:
                bad += 1
        return out, bad

    def _path(self, nid):
        return os.path.join(self.notes_dir, nid + ".dat")

    def put(self, notes):
        for n in notes:
            write_file(self._path(n["id"]), encode(json.dumps(n, ensure_ascii=False)))

    def drop(self, ids):
        for i in ids:
            try:
                os.remove(self._path(i))
            except FileNotFoundError:
                pass

    # ---------- 자동 백업: 하루에 하나, 최근 14개 ----------
    def backups(self):
        """[{path, at, why, count}] 새것부터"""
        out = []
        for name in os.listdir(self.backup_dir):
            p = name[:-4].split("_") if name.endswith(".dat") else []
            if len(p) == 4 and p[3].isdigit():
                try:
                    at = datetime.strptime(p[0] + p[1], "%Y%m%d%H%M%S")
                except ValueError:
                    continue
                why = {"swap": "되돌리기 직전", "add": "합치기 직전"}.get(p[2], "")
                out.append({"path": os.path.join(self.backup_dir, name), "at": at, "why": why, "count": int(p[3])})
        return sorted(out, key=lambda b: (b["at"], b["path"]), reverse=True)

    def backup(self, notes, why="day"):
        if not notes:
            return
        name = f"{datetime.now():%Y%m%d_%H%M%S}_{why}_{sum(1 for n in notes if not n['deleted'])}.dat"
        write_file(os.path.join(self.backup_dir, name), encode(M.pack(notes)))
        for b in self.backups()[KEEP_BACKUPS:]:
            os.remove(b["path"])

    def daily(self, notes):
        today = datetime.now().date()
        if not any(not b["why"] and b["at"].date() == today for b in self.backups()):
            self.backup(notes)

    def read_backup(self, path):
        try:
            with open(path, "rb") as f:
                return M.unpack(decode(f.read()))
        except (OSError, ValueError, zlib.error):
            return None

    def scrub(self, note):
        """메모를 잠그면 자동 백업에 남아 있던 잠그기 전 내용도 잠근 것으로 바꾼다"""
        for b in self.backups():
            d = self.read_backup(b["path"])
            if d and any(n["id"] == note["id"] and not n["lock"] for n in d["notes"]):
                rows = [{**note, "deleted": n["deleted"]} if n["id"] == note["id"] else n for n in d["notes"]]
                write_file(b["path"], encode(M.pack(rows)))
