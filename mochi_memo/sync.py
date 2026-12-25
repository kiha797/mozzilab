"""폴더로 맞추기: 고른 폴더(클라우드 드라이브의 내 PC 폴더 등) 안에 메모마다 파일 하나를 두고 여러 PC의 메모를 같게 만든다.
- 같은 메모는 나중에 고친 쪽을 남긴다. 창의 자리 · 크기 · 숨김은 PC마다 다를 수 있어 맞추지 않는다
- 완전히 지운 메모는 지웠다는 표시를 남겨 다른 PC에서도 지운다 (표시는 90일 뒤 정리)
- 폴더의 파일은 다른 프로그램도 읽을 수 있다. 비밀번호로 잠근 메모만 암호화된 채로 들어간다"""
import json
import os

import model as M
from store import write_file

SUB = "MozziMemo"
LOCAL = ("x", "y", "w", "h", "show", "fold", "top", "order", "alpha")
GONE_KEEP = 90 * M.DAY


class FolderSync:
    def __init__(self, folder):
        self.dir = os.path.join(folder, SUB)
        self.seen = {}          # 파일 이름 → (바뀐 시각, 크기, 메모의 updated · deleted 또는 "gone")

    def _file(self, nid):
        return os.path.join(self.dir, nid + ".json")

    def gone(self, ids):
        """완전히 지운 메모 표시"""
        if not os.path.isdir(self.dir):
            return
        for i in ids:
            write_file(self._file(i), json.dumps({"id": i, "gone": M.now()}).encode("utf-8"))

    @staticmethod
    def stamp(n):
        return max(n["updated"], n["deleted"])

    def exchange(self, notes):
        """notes: {id: 저장할 모양의 메모}. 돌려주는 값: (받아서 바꿀 메모들, 지울 id들, 내보낸 수)"""
        if not os.path.isdir(os.path.dirname(self.dir)):
            raise OSError("폴더를 찾지 못했습니다")
        os.makedirs(self.dir, exist_ok=True)
        take, drop, sent, there = [], [], 0, {}
        for name in os.listdir(self.dir):
            if not name.endswith(".json"):
                continue
            path = os.path.join(self.dir, name)
            try:
                st = os.stat(path)
                key, old = (st.st_mtime_ns, st.st_size), self.seen.get(name)
                nid = name[:-5]
                if old and old[0] == key:
                    there[nid] = old[1]
                    if old[1] != "gone" and nid in notes and self.stamp(notes[nid]) >= old[1]:
                        continue
                    if old[1] == "gone" and nid not in notes:
                        continue
                with open(path, encoding="utf-8") as f:
                    d = json.load(f)
            except (OSError, ValueError):
                continue                                  # 아직 내려받는 중이거나 깨진 파일: 다음에 다시
            if isinstance(d, dict) and d.get("gone"):
                self.seen[name], there[nid] = (key, "gone"), "gone"
                if nid in notes and self.stamp(notes[nid]) <= d["gone"]:
                    drop.append(nid)
                elif nid in notes:
                    there.pop(nid)                         # 지운 뒤에 고친 메모는 되살린다
                elif M.now() - d["gone"] > GONE_KEEP:
                    os.remove(path)
                continue
            n = M.clean(d)
            if not n or n["id"] != nid:
                continue
            self.seen[name], there[nid] = (key, self.stamp(n)), self.stamp(n)
            mine = notes.get(nid)
            if mine is None:
                take.append(n)
            elif self.stamp(n) > self.stamp(mine):
                take.append({**n, **{k: mine[k] for k in LOCAL}})
        for nid, n in notes.items():
            if nid in drop or (nid in there and there[nid] != "gone" and there[nid] >= self.stamp(n)):
                continue
            path = self._file(nid)
            write_file(path, json.dumps(n, ensure_ascii=False).encode("utf-8"))
            st = os.stat(path)
            self.seen[nid + ".json"] = ((st.st_mtime_ns, st.st_size), self.stamp(n))
            sent += 1
        return take, drop, sent
