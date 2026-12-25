"""메모를 다루는 일 전부: 만들기 · 저장 · 숨기기 · 버리기 · 잠금 · 알림 · 배치 · 백업 · 폴더로 맞추기.
트레이 · 단축키 · 계정 · 업데이트는 main.py 의 Controller 가 이 위에 더한다."""
import os
import re
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime

from PySide6.QtCore import QObject, QPoint, QSize, Qt, QTimer, QUrl, Signal
from PySide6.QtGui import QColor, QCursor, QDesktopServices, QGuiApplication, QImage, QPainter, QPixmap, QIcon
from PySide6.QtWidgets import (QApplication, QFileDialog, QGridLayout, QHBoxLayout, QLabel, QSlider, QToolButton, QWidget,
                               QWidgetAction)

import brand
import dialogs
import look
import model as M
import winext
from dialogs import alarm_text, ask, bubble
from list_window import ListWindow
from look import icon
from note_edit import copy_text, image_to_url, text_rows
from note_window import NoteWindow
from store import Store
from sync import FolderSync

DEFAULTS = {
    "theme": "auto", "color": "lemon", "w": 300, "h": 280, "alpha": 100, "size": 15, "font": "", "magnet": True,
    "sort": "manual", "relock": 5, "sound": True, "taskbar": False, "autostart": True, "places": {}, "folder": "",
    "hotkeys": {"new": "Ctrl+Alt+N", "front": "Ctrl+Alt+M", "hide": "Ctrl+Alt+H", "list": "Ctrl+Alt+L"},
    "hello": False, "hidden": [],
}
HELLO = ["머리줄을 잡고 끌면 옮겨져요", "머리줄을 두 번 누르면 접혀요", "여기를 눌러 체크해 보세요", "사진은 끌어다 놓거나 붙여 넣으면 돼요",
         "점 세 개를 눌러 색 · 알림 · 잠금을 골라요"]


class Desk(QObject):
    saved = Signal(object)          # 저장 결과 (오류 또는 None)  — 다른 갈래에서 보낸다
    synced = Signal(object)

    def __init__(self, cfg, root, ads):
        super().__init__()
        self.cfg, self.ads = cfg, ads
        self.store = Store(root)
        self.notes, self.views, self.keys, self.used = {}, {}, {}, {}
        self.wait, self.since = set(), 0.0
        self.leaving = False
        self.last = None
        self.sync, self.sync_say, self.syncing = None, "", False
        self.pool = ThreadPoolExecutor(max_workers=1)
        self.saved.connect(self._saved)
        self.synced.connect(self._synced)
        self.save_timer = self._timer(self.flush, single=True)
        self.draw_timer = self._timer(lambda: self.list.refresh(), single=True)
        self.sync_timer = self._timer(self.sync_now)
        rows, self.bad = self.store.load()
        old = [n["id"] for n in rows if n["deleted"] and M.now() - n["deleted"] > M.KEEP]
        self.store.drop(old)
        for n in rows:
            if n["id"] not in old:
                self.notes[n["id"]] = n
        self.list = ListWindow(self)

    def _timer(self, fn, ms=0, single=False):
        t = QTimer(self)
        t.setSingleShot(single)
        t.timeout.connect(fn)
        if ms:
            t.start(ms)
        return t

    def start(self):
        """보이는 메모를 띄우고 되풀이 일을 켠다"""
        if not self.notes and not self.cfg["hello"]:
            a = QGuiApplication.primaryScreen().availableGeometry()
            n = M.blank(title="처음 오셨나요?", color="sky", w=300, h=330, x=a.right() - 340, y=a.top() + 40,
                        body=[{"t": "todo", "r": [[t, {}]]} for t in HELLO])
            self.notes[n["id"]] = n
            self.touch(n)
        self.cfg["hello"] = True
        self.cfg.save()
        for n in M.find(self.alive(), which="show", sort="updated")[::-1]:
            self._open(n, quiet=True)
        self.list.refresh()
        if self.bad:
            bubble(f"메모 파일 {self.bad}개를 읽지 못했어요. 파일은 지우지 않고 그대로 두었습니다.\n설정의 데이터에서 자동 백업으로 되돌릴 수 있어요.", msec=9000)
        self._timer(self.check_alarms, 5000)
        self._timer(self._auto_relock, 15000)
        self._timer(self._daily, 3600_000)
        QTimer.singleShot(4000, self._daily)
        QTimer.singleShot(1500, self.check_alarms)
        self._start_sync()

    # ---------- 작은 것들 ----------
    def alive(self):
        return [n for n in self.notes.values() if not n["deleted"]]

    def shut(self, n):
        return bool(n["lock"]) and n["id"] not in self.keys

    def parent_of(self, n):
        return self.views.get(n["id"])

    @staticmethod
    def when(a):
        return alarm_text(a)

    def option(self, key, value):
        self.cfg[key] = value
        self.cfg.save()
        if key == "theme":
            self.apply_theme()
        elif key in ("size", "font"):
            for w in self.views.values():
                w.paint_look()
        elif key == "taskbar":
            for i in list(self.views):
                self._close(i)
                self._open(self.notes[i], quiet=True)
        self.draw()

    def apply_theme(self):
        look.apply_scheme(self.cfg["theme"])
        QApplication.instance().setStyleSheet(look.sheet(self.cfg["theme"]))
        self.list.dress()

    def draw(self):
        if not self.draw_timer.isActive():
            self.draw_timer.start(30)

    # ---------- 저장 ----------
    def disk(self, n):
        """파일에 적을 모양. 잠근 메모는 내용을 암호화해서 넣고, 쓰지 않는 사진은 뺀다"""
        if n["lock"] and n["id"] not in self.keys:
            return {**n, "title": "", "body": [], "images": {}}
        used = {b["id"] for b in n["body"] if b["t"] == "img"}
        images = {k: v for k, v in n["images"].items() if k in used}
        k = self.keys.get(n["id"])
        if k:
            return {**n, "title": "", "body": [], "images": {}, "lock": M.seal({**n, "images": images}, k)}
        return {**n, "images": images}

    def touch(self, n, text=False):
        """바뀐 메모를 저장할 차례에 넣는다. text: 내용이 바뀜 (수정한 날짜도 바뀐다)"""
        if text:
            n["updated"] = M.now()
            self.used[n["id"]] = time.monotonic()
        if not self.wait:
            self.since = time.monotonic()
        self.wait.add(n["id"])
        if not self.save_timer.isActive() or time.monotonic() - self.since < 4:
            self.save_timer.start(400)
        self.draw()

    def _write(self, rows):
        def job():
            try:
                self.store.put(rows)
                self.saved.emit(None)
            except Exception as e:  # noqa: BLE001
                self.saved.emit((e, [n["id"] for n in rows]))
        self.pool.submit(job)

    def flush(self):
        self.save_timer.stop()
        rows = [self.disk(self.notes[i]) for i in self.wait if i in self.notes]
        self.wait.clear()
        if rows:
            self._write(rows)

    def settle(self):
        """쓰던 것을 모두 파일에 적을 때까지 기다린다 (끌 때 · 백업할 때)"""
        self.flush()
        self.pool.submit(lambda: None).result(30)

    def _saved(self, bad):
        if bad:
            self.wait.update(bad[1])
            bubble("메모를 저장하지 못했어요. 디스크가 꽉 차지 않았는지 확인해 주세요. 잠시 뒤 다시 저장해 볼게요.", msec=6000)
            QTimer.singleShot(20000, self.flush)
        elif self.sync:
            self.sync_timer.start(3000)

    def _daily(self):
        self.flush()
        rows = [self.disk(n) for n in self.notes.values()]
        self.pool.submit(self._try, lambda: self.store.daily(rows))
        old = [n["id"] for n in self.notes.values() if n["deleted"] and M.now() - n["deleted"] > M.KEEP]
        self._forget(old)

    @staticmethod
    def _try(fn):
        try:
            fn()
        except Exception as e:  # noqa: BLE001
            print("MozziMemo:", e)

    # ---------- 창 ----------
    def _open(self, n, quiet=False):
        w = self.views.get(n["id"])
        if not w:
            w = self.views[n["id"]] = NoteWindow(self, n)
            w.setAttribute(Qt.WidgetAttribute.WA_ShowWithoutActivating, quiet)
            w.show()
            w.setAttribute(Qt.WidgetAttribute.WA_ShowWithoutActivating, False)
        return w

    def _close(self, nid):
        w = self.views.pop(nid, None)
        if w:
            w.hide()
            w.deleteLater()

    def _again(self, n):
        """내용이 밖에서 바뀐 메모를 다시 그린다"""
        w = self.views.get(n["id"])
        if not n["show"] or n["deleted"]:
            self._close(n["id"])
        elif w:
            w.n = n
            w.build()
            w.place()
        else:
            self._open(n, quiet=True)

    def boxes(self, me):
        return [(n["x"], n["y"], n["w"], M.HEAD if n["fold"] else n["h"]) for n in self.alive() if n is not me and n["show"]]

    def _free(self, w, h):
        """새 메모를 놓을 빈자리: 마우스가 있는 화면의 오른쪽 위부터"""
        a = (QGuiApplication.screenAt(QCursor.pos()) or QGuiApplication.primaryScreen()).availableGeometry()
        used = self.boxes(None)
        for x in range(a.right() - w - 16, a.left() + 16, -24):
            for y in range(a.top() + 16, a.bottom() - h - 8, 24):
                if not any(x < bx + bw + 10 and x + w + 10 > bx and y < by + bh + 10 and y + h + 10 > by for bx, by, bw, bh in used):
                    return x, y
        k = len(used) % 10
        return a.left() + 40 + k * 26, a.top() + 40 + k * 26

    def create(self, near=None, **o):
        c = self.cfg
        w, h = o.get("w", c["w"]), o.get("h", c["h"])
        if near:
            o = {"x": near["x"] + 28, "y": near["y"] + 28, "color": near["color"], **o}
        elif "x" not in o:
            o["x"], o["y"] = self._free(w, h)
        n = M.blank(**{"color": c["color"], "alpha": c["alpha"], "w": w, "h": h, **o})
        self.notes[n["id"]] = n
        if self.list.which not in ("all", "show"):
            self.list.which = "all"
        self.touch(n)
        self.reveal(n, True)
        return n

    def reveal(self, n, write=False):
        """메모를 보이게 하고 맨 앞으로. write: 바로 쓸 수 있게 커서까지"""
        if not n["show"]:
            n["show"] = True
            self.touch(n)
        w = self._open(n, quiet=not write)
        w.place()
        winext.bring_front(w, n["top"])
        if write:
            w.activateWindow()
            w.focus_text()
        return w

    def toggle_show(self, nid):
        n = self.notes.get(nid)
        if n:
            self.hide(n) if n["show"] else self.reveal(n)

    def hide(self, n):
        if M.is_empty(n):
            return self.gone([n])
        n["show"] = False
        self.relock(n)
        self._close(n["id"])
        self.touch(n)

    def show_all(self, on):
        for n in self.alive():
            if n["show"] != on:
                self.reveal(n) if on else self.hide(n)

    def swap_all(self):
        """단축키: 모두 숨겼다가 다시 누르면 숨기기 전에 보이던 것만 다시"""
        shown = [n for n in self.alive() if n["show"]]
        if shown:
            self.cfg["hidden"] = [n["id"] for n in shown]
            self.show_all(False)
        else:
            back = [self.notes[i] for i in self.cfg["hidden"] if i in self.notes and not self.notes[i]["deleted"]]
            for n in back or self.alive():
                self.reveal(n)
        self.cfg.save()

    def all_front(self):
        rows = [n for n in self.alive() if n["show"]]
        if not rows:
            return self.show_all(True)
        for n in sorted(rows, key=lambda n: (n["top"], n["id"] == self.last)):
            winext.bring_front(self._open(n, quiet=True), n["top"])

    def focused(self, n):
        self.last = n["id"]
        self.used[n["id"]] = time.monotonic()

    def show_find(self):
        self.list.show_front(find=True)

    def show_list(self):
        self.list.show_front()

    def list_closed(self):
        pass

    # ---------- 버리기 ----------
    def bin(self, rows):
        rows = [n for n in rows if not n["deleted"]]
        blank = [n for n in rows if M.is_empty(n)]
        self._forget([n["id"] for n in blank])
        rows = [n for n in rows if n not in blank]
        for n in rows:
            self.relock(n)
            n["was"], n["deleted"], n["show"] = n["show"], M.now(), False
            self._close(n["id"])
            self.touch(n)
        if rows:
            bubble(f"메모 {len(rows)}개를 휴지통으로 옮겼어요." if len(rows) > 1 else "휴지통으로 옮겼어요.", "되돌리기", lambda: self.revive(rows))
        self.draw()

    def revive(self, rows):
        for n in rows:
            if n["id"] in self.notes:
                n["deleted"], n["show"] = 0, n.pop("was", True)
                self.touch(n, True)
                if n["show"]:
                    self.reveal(n)

    def gone(self, rows, ask=None):  # noqa: A002
        """완전히 지우기. ask: 물어볼 창 (빈 메모를 치울 때는 묻지 않는다)"""
        if not rows:
            return
        if ask and not dialogs.ask(ask, "완전히 지우기", f"메모 {len(rows)}개를 완전히 지울까요?\n지우면 되살릴 수 없어요.",
                                   [("취소", None), ("지우기", True, "main")]):
            return
        self._forget([n["id"] for n in rows])

    def _forget(self, ids):
        if not ids:
            return
        for i in ids:
            self.notes.pop(i, None)
            self.wait.discard(i)
            self.keys.pop(i, None)
            self._close(i)
        self.pool.submit(self._try, lambda: self.store.drop(ids))
        if self.sync:
            s = self.sync
            self.pool.submit(self._try, lambda: s.gone(ids))
        self.draw()

    # ---------- 잠금 ----------
    def lock(self, n):
        pw = dialogs.new_password(self.parent_of(n))
        if not pw:
            return
        QApplication.setOverrideCursor(Qt.CursorShape.WaitCursor)
        try:
            self.keys[n["id"]] = k = M.new_key(pw)
            n["lock"] = M.seal(n, k)
            n["updated"] = M.now()
            self.relock(n)
            d = self.disk(n)
            self.pool.submit(self._try, lambda: self.store.scrub(d))
        finally:
            QApplication.restoreOverrideCursor()
        bubble("잠갔어요. 내용은 비밀번호로 암호화해서 보관해요.")

    def relock(self, n):
        if n["id"] not in self.keys:
            return
        d = self.disk(n)
        del self.keys[n["id"]]
        n.update(lock=d["lock"], title="", body=[], images={})
        self.wait.discard(n["id"])
        self._write([d])
        w = self.views.get(n["id"])
        if w:
            w.build()
            w.place()
        self.draw()

    def unlock(self, n, pw):
        QApplication.setOverrideCursor(Qt.CursorShape.WaitCursor)
        try:
            r = M.open_lock(n["lock"], pw)
        finally:
            QApplication.restoreOverrideCursor()
        if not r:
            return False
        self.keys[n["id"]] = r[0]
        n.update(r[1])
        self.used[n["id"]] = time.monotonic()
        w = self.views.get(n["id"])
        if w:
            w.build()
            w.place()
            w.focus_text()
        self.draw()
        return True

    def unlock_forever(self, n):
        if ask(self.parent_of(n), "잠금 없애기", "비밀번호 없이 볼 수 있게 됩니다.", [("취소", None), ("잠금 없애기", True, "main")]):
            self.keys.pop(n["id"], None)
            n["lock"] = None
            self.touch(n, True)
            self._again(n)
            bubble("잠금을 없앴어요.")

    def _auto_relock(self):
        """열어 둔 잠긴 메모를 쓰지 않으면 다시 잠근다"""
        limit = self.cfg["relock"] * 60
        if not limit:
            return
        t = time.monotonic()
        for i in list(self.keys):
            w = self.views.get(i)
            if w and w.isActiveWindow() and winext.idle_seconds() < limit:
                self.used[i] = t
            if t - self.used.get(i, 0) > limit and i in self.notes:
                self.relock(self.notes[i])

    # ---------- 메뉴 ----------
    def _swatches(self, m, now, fn):
        box = QWidget()
        g = QGridLayout(box)
        g.setContentsMargins(8, 6, 8, 4)
        g.setSpacing(5)
        c = look.palette(self.cfg["theme"])
        for i, (cid, name, col, dark) in enumerate(M.COLORS):
            b = QToolButton()
            b.setFixedSize(26, 26)
            b.setToolTip(name)
            b.setAccessibleName(name)
            on = cid == now
            b.setStyleSheet(f"QToolButton {{ background: {col}; border: {2 if on else 1}px solid {c['brand'] if on else 'rgba(127,127,127,120)'};"
                            f" border-radius: 13px; }} QToolButton:hover {{ border: 2px solid {c['brand']}; }}")
            if on:
                b.setIcon(icon("check1", "#F8FAFC" if dark else "#1F2937", 2.6))
                b.setIconSize(QSize(14, 14))
            b.clicked.connect(lambda _=False, cid=cid: (m.close(), fn(cid)))
            g.addWidget(b, i // 8, i % 8)
        a = QWidgetAction(m)
        a.setDefaultWidget(box)
        m.addAction(a)

    def paint_color(self, rows, cid):
        self.cfg["color"] = cid
        self.cfg.save()
        for n in rows:
            n["color"] = cid
            self.touch(n, True)
            if n["id"] in self.views:
                self.views[n["id"]].paint_look()

    def color_menu(self, rows, pos):
        m = look.menu()
        self._swatches(m, rows[0]["color"] if rows else "", lambda c: self.paint_color(rows, c))
        look.run_menu(m, pos)

    def _alpha(self, m, n):
        box = QWidget()
        h = QHBoxLayout(box)
        h.setContentsMargins(12, 4, 12, 4)
        s = QSlider(Qt.Orientation.Horizontal)
        s.setRange(6, 20)
        s.setValue(round(n["alpha"] / 5))
        s.setAccessibleName("진하기")
        out = QLabel(f"{n['alpha']}%")
        out.setMinimumWidth(38)
        out.setAlignment(Qt.AlignmentFlag.AlignRight | Qt.AlignmentFlag.AlignVCenter)

        def go(v):
            n["alpha"] = v * 5
            out.setText(f"{n['alpha']}%")
            self.touch(n)
            if n["id"] in self.views:
                self.views[n["id"]].update()
        s.valueChanged.connect(go)
        for w in (QLabel("진하기"), s, out):
            h.addWidget(w, 1 if w is s else 0)
        a = QWidgetAction(m)
        a.setDefaultWidget(box)
        m.addAction(a)

    def more_menu(self, n, pos):
        m, shut, w = look.menu(), self.shut(n), self.views.get(n["id"])
        ink = look.palette(self.cfg["theme"])["ink2"]

        def add(ic, text, fn):
            m.addAction(icon(ic, ink), text, fn)
        self._swatches(m, n["color"], lambda c: self.paint_color([n], c))
        self._alpha(m, n)
        m.addSeparator()
        if w:
            add("unfold" if n["fold"] else "fold", "펼치기" if n["fold"] else "접기", w.toggle_fold)
            if not shut:
                add("fit", "내용에 맞게 크기", w.fit)
        else:
            add("eye", "보이기", lambda: self.reveal(n, True))
        add("bell", f"알림 바꾸기 ({self.when(n['alarm'])})" if n["alarm"] else "알림 맞추기", lambda: self.alarm_box(n))
        if not n["lock"]:
            add("lock", "비밀번호로 잠그기", lambda: self.lock(n))
        elif not shut:
            add("open", "잠금 없애기", lambda: self.unlock_forever(n))
        m.addSeparator()
        if not shut:
            add("copy", "내용 복사", lambda: (copy_text(M.to_text(n)), bubble("복사했어요.")))
            add("plus", "똑같은 메모 하나 더", lambda: self.twin(n))
            add("file", "글 파일로 저장", lambda: self.save_text(n))
        if w:
            add("off", "숨기기", lambda: self.hide(n))
        add("list", "메모 목록 열기", self.show_list)
        add("trash", "휴지통으로", lambda: self.bin([n]))
        look.run_menu(m, pos)

    def twin(self, n):
        c = self.disk(n) if not n["lock"] else {**n}
        self.create(near=n, title=c["title"], body=M.clean_body(c["body"]), images=dict(c["images"]), alpha=n["alpha"], w=n["w"], h=n["h"])

    def save_text(self, n):
        name = re.sub(r'[\\/:*?"<>|\r\n\t]+', " ", M.label(n)).strip()[:60] or "메모"
        path, _ = QFileDialog.getSaveFileName(self.parent_of(n), "글 파일로 저장", os.path.join(self.cfg.start_dir(), name + ".txt"), "글 파일 (*.txt)")
        if path and self._save_file(path, "\ufeff" + M.to_text(n)):
            bubble("글 파일로 저장했어요.", "폴더 열기", lambda: self._folder_of(path))

    def _save_file(self, path, text):
        try:
            with open(path, "w", encoding="utf-8", newline="") as f:
                f.write(text)
        except OSError as e:
            bubble(f"파일을 저장하지 못했어요. 다른 폴더를 골라 주세요.\n({e.strerror})")
            return False
        self.cfg.remember_dir(path)
        return True

    @staticmethod
    def _folder_of(path):
        QDesktopServices.openUrl(QUrl.fromLocalFile(os.path.dirname(path)))

    def size_menu(self, e, pos):
        m, now = look.menu(), e.now().get("z")
        for z, t in (("s", "작게"), (None, "보통"), ("l", "크게"), ("x", "아주 크게")):
            a = m.addAction(t, lambda z=z: e.style("z", z))
            a.setCheckable(True)
            a.setChecked(z == now)
        look.run_menu(m, pos)

    def ink_menu(self, e, pos):
        m, now = look.menu(), e.now().get("c", "")
        for c, name in M.INKS:
            pm = QPixmap(28, 28)
            pm.fill(Qt.GlobalColor.transparent)
            p = QPainter(pm)
            p.setRenderHint(QPainter.RenderHint.Antialiasing)
            p.setPen(QColor(127, 127, 127, 160))
            p.setBrush(QColor(c or e.ink))
            p.drawEllipse(3, 3, 21, 21)
            p.end()
            a = m.addAction(QIcon(pm), name + ("  ✓" if c == now else ""), lambda c=c: e.style("c", c or None))
            a.setIconVisibleInMenu(True)
        look.run_menu(m, pos)

    def link_menu(self, url, pos, now):
        if now:
            return QDesktopServices.openUrl(QUrl(url))
        m = look.menu()
        ink = look.palette(self.cfg["theme"])["ink2"]
        m.addAction(icon("pop", ink), "열기  " + (url if len(url) < 50 else url[:47] + "…"), lambda: QDesktopServices.openUrl(QUrl(url)))
        m.addAction(icon("copy", ink), "주소 복사", lambda: (copy_text(url), bubble("복사했어요.")))
        look.run_menu(m, pos)

    # ---------- 사진 ----------
    def add_pictures(self, n, images):
        w, pairs = self.views.get(n["id"]), []
        for img in images:
            url = image_to_url(img) if not img.isNull() else None
            if url:
                pairs.append((M.new_id(), url))
        if len(pairs) < len(images):
            bubble("열지 못한 사진이 있어요.")
        if pairs and w and w.edit:
            w.edit.add_pictures(pairs)

    def pick_pictures(self, n):
        paths, _ = QFileDialog.getOpenFileNames(self.parent_of(n), "사진 넣기", self.cfg.start_dir(), "사진 (*.png *.jpg *.jpeg *.gif *.webp *.bmp)")
        if paths:
            self.cfg.remember_dir(paths[0])
            self.add_pictures(n, [QImage(p) for p in paths])

    def picture_menu(self, n, at, pos):
        e = self.views[n["id"]].edit
        pid = next((k for k in (e.format_at(at).property(p) for p in e.format_at(at).properties()) if isinstance(k, str) and k in n["images"]), None)
        m = look.menu()
        for t, v in (("작게", 33), ("중간", 60), ("가득", 100)):
            m.addAction(t, lambda v=v: e.set_picture_width(at, v))
        m.addSeparator()
        if pid:
            m.addAction("사진 복사", lambda: (QApplication.clipboard().setImage(e.image(pid)), bubble("복사했어요.")))
            m.addAction("사진 파일로 저장", lambda: self._save_picture(n, e.image(pid)))
        m.addAction("지우기", lambda: e.remove_picture(at))
        look.run_menu(m, pos)

    def _save_picture(self, n, img):
        path, _ = QFileDialog.getSaveFileName(self.parent_of(n), "사진 저장", os.path.join(self.cfg.start_dir(), f"메모사진_{dialogs.stamp()}.png"),
                                              "PNG 사진 (*.png);;JPG 사진 (*.jpg)")
        if path:
            self.cfg.remember_dir(path)
            bubble("사진을 저장했어요." if img.save(path, quality=92) else "사진을 저장하지 못했어요. 다른 폴더를 골라 주세요.")

    # ---------- 알림 ----------
    def alarm_box(self, n):
        r = dialogs.alarm_box(self.parent_of(n), n["alarm"])
        if not r:
            return
        n["alarm"] = None if r == "del" else r
        self.touch(n)
        if n["id"] in self.views:
            self.views[n["id"]].paint_look()
        bubble("알림을 지웠어요." if r == "del" else "알림을 맞췄어요. " + self.when(r))

    def check_alarms(self):
        rang = False
        for n in self.alive():
            if n["alarm"] and n["alarm"]["at"] <= M.now():
                n["alarm"], n["fold"], rang = M.next_alarm(n["alarm"]), False, True
                self.touch(n)
                w = self.reveal(n)
                w.paint_look()
                w.ring()
                dialogs.RingBox.ring(n["id"], "잠긴 메모" if self.shut(n) else M.label(n), lambda n=n: self._later(n), lambda n=n: self._seen(n))
        if rang and self.cfg["sound"]:
            winext.sound()

    def _later(self, n):
        if n["id"] in self.notes:
            keep = n["alarm"]
            n["alarm"] = {"at": M.now() + 600000, "every": "", **({"next": keep} if keep else {})}
            self.touch(n)
            if n["id"] in self.views:
                self.views[n["id"]].paint_look()

    def _seen(self, n):
        if n["id"] in self.notes and not n["deleted"]:
            self.reveal(n, True)

    # ---------- 배치 ----------
    def _spots(self, rows):
        return {n["id"]: (n["x"], n["y"], n["w"], n["h"]) for n in rows}

    def _put_spots(self, spots):
        for i, (x, y, w, h) in spots.items():
            n = self.notes.get(i)
            if n and not n["deleted"]:
                n.update(x=x, y=y, w=w, h=h)
                self.touch(n)
                if i in self.views:
                    self.views[i].place()

    def layout(self, kind):
        """모니터마다 그 안에 있는 메모끼리 정리한다"""
        rows = M.find(self.alive(), which="show", sort=self.cfg["sort"])
        if not rows:
            return bubble("화면에 보이는 메모가 없어요.")
        was, groups = self._spots(rows), {}
        for n in rows:
            s = QGuiApplication.screenAt(QPoint(n["x"] + n["w"] // 2, n["y"] + 10)) or QGuiApplication.primaryScreen()
            groups.setdefault(s.name(), (s, []))[1].append(n)
        for s, part in groups.values():
            a = s.availableGeometry()
            spots = M.arrange(kind, [(n["w"], M.HEAD if n["fold"] else n["h"]) for n in part], (a.x(), a.y(), a.width(), a.height()))
            self._put_spots({n["id"]: (int(x), int(y), n["w"], n["h"]) for n, (x, y) in zip(part, spots)})
            for n in part:
                winext.bring_front(self._open(n, quiet=True), n["top"])
        bubble("메모를 정리했어요.", "되돌리기", lambda: self._put_spots(was))

    def keep_places(self):
        self.cfg["places"] = {k: list(v) for k, v in self._spots([n for n in self.alive() if n["show"]]).items()}
        self.cfg.save()
        bubble("지금 배치를 기억했어요.")

    def use_places(self):
        if not self.cfg["places"]:
            return bubble("기억해 둔 배치가 없어요. 「지금 배치 기억하기」를 먼저 눌러 주세요.")
        self._put_spots({k: v for k, v in self.cfg["places"].items() if len(v) == 4})

    # ---------- 파일 ----------
    def export(self, rows=None, parent=None):
        rows = list(self.notes.values()) if rows is None else rows
        path, _ = QFileDialog.getSaveFileName(parent or self.list, "백업 파일 만들기",
                                              os.path.join(self.cfg.start_dir(), f"MozziMemo_{dialogs.stamp()}.mozzimemo"), "메모 백업 파일 (*.mozzimemo)")
        if path and self._save_file(path, M.pack([self.disk(n) for n in rows])):
            bubble(f"메모 {len(rows)}개를 파일로 저장했어요.", "폴더 열기", lambda: self._folder_of(path))

    def import_file(self, path=None, parent=None):
        path = path or QFileDialog.getOpenFileName(parent or self.list, "백업 파일 가져오기", self.cfg.start_dir(), "메모 백업 파일 (*.mozzimemo *.json)")[0]
        if not path:
            return
        try:
            with open(path, encoding="utf-8") as f:
                d = M.unpack(f.read())
        except (OSError, ValueError):
            d = None
        self.cfg.remember_dir(path)
        self.restore(d, "파일", parent)

    def restore(self, d, name, parent=None):
        if not d:
            return bubble(f"{brand.APP_NAME} 백업 파일이 아니에요.")
        r = ask(parent, "메모 가져오기", f"{name}에 메모 {sum(1 for n in d['notes'] if not n['deleted'])}개가 있어요.\n\n"
                "합치기: 지금 메모는 그대로 두고 더합니다. 같은 메모는 나중에 고친 쪽을 남겨요.\n"
                "바꾸기: 지금 메모를 모두 백업 때 상태로 되돌립니다.",
                [("취소", None), ("바꾸기", "swap"), ("합치기", "add", "main")])
        if r:
            bubble(f"메모 {self.take_in(d['notes'], r)}개를 가져왔어요.")

    def take_in(self, rows, how):
        """how: add 합치기 · swap 바꾸기. 가져온 메모 수를 돌려준다"""
        for n in list(self.notes.values()):
            self.relock(n)
        self.settle()
        self.store.backup([self.disk(n) for n in self.notes.values()], how)
        if how == "swap":
            have = {n["id"] for n in rows}
            self._forget([i for i in self.notes if i not in have])
        k = 0
        for n in rows:
            o = self.notes.get(n["id"])
            if o and how == "add" and o["updated"] >= n["updated"] and not (o["deleted"] and not n["deleted"]):
                continue
            if how == "swap":                       # 다른 PC와 맞추는 중이면 되돌린 쪽이 남게
                n["updated"] = M.now()
            self.notes[n["id"]] = n
            self.touch(n)
            self._again(n)
            k += 1
        self.draw()
        return k

    def take_files(self, paths):
        """목록에 끌어다 놓은 파일: 사진 · 글 · 백업"""
        pics, done = [p for p in paths if re.search(r"\.(png|jpe?g|gif|webp|bmp)$", p, re.I)], 0
        for p in paths:
            if re.search(r"\.(mozzimemo|json)$", p, re.I):
                return self.import_file(p)
            if re.search(r"\.(txt|md)$", p, re.I):
                raw = open(p, "rb").read(4_000_000)
                for enc in ("utf-8-sig", "cp949", "utf-16"):
                    try:
                        text = raw.decode(enc)
                        break
                    except UnicodeDecodeError:
                        text = raw.decode("utf-8", "replace")
                n = self.create(title=os.path.splitext(os.path.basename(p))[0][:200], body=text_rows(text))
                self.touch(n, True)
                done += 1
        if pics:
            self.add_pictures(self.create(), [QImage(p) for p in pics])
        elif not done:
            bubble("사진 · 글 파일 · 메모 백업 파일을 넣을 수 있어요.")

    # ---------- 폴더로 맞추기 ----------
    def set_folder(self, folder):
        self.cfg["folder"] = folder
        self.cfg.save()
        self._start_sync()

    def _start_sync(self):
        f = self.cfg["folder"]
        self.sync, self.sync_say = (FolderSync(f), "맞추는 중이에요.") if f else (None, "")
        self.sync_timer.stop()
        if f:
            self.sync_timer.start(500)

    def sync_now(self):
        self.sync_timer.start(30000)
        if self.syncing or not self.sync:
            return
        self.flush()
        self.syncing = True
        s, rows = self.sync, {n["id"]: self.disk(n) for n in self.notes.values()}

        def job():
            try:
                self.synced.emit((s, *s.exchange(rows)))
            except Exception as e:  # noqa: BLE001
                self.synced.emit((s, e))
        self.pool.submit(job)

    def _synced(self, r):
        self.syncing = False
        if r[0] is not self.sync:
            return
        if len(r) == 2:
            self.sync_say = "폴더를 읽지 못했어요. 드라이브가 켜져 있는지 확인해 주세요."
            return
        _, take, drop, _ = r
        for i in drop:
            if i in self.notes and i not in self.wait:
                self.notes.pop(i)
                self.keys.pop(i, None)
                self._close(i)
                self.pool.submit(self._try, lambda i=i: self.store.drop([i]))
        for n in take:
            o = self.notes.get(n["id"])
            if o and FolderSync.stamp(o) >= FolderSync.stamp(n):
                continue
            k = self.keys.get(n["id"])
            if k:
                try:
                    n.update(M.unseal(n["lock"], k))
                except Exception:  # noqa: BLE001  다른 PC에서 비밀번호를 바꿈 → 다시 묻는다
                    del self.keys[n["id"]]
            self.notes[n["id"]] = n
            self.touch(n)
            self._again(n)
        self.sync_say = f"마지막으로 맞춘 때: {dialogs.when_text(datetime.now())}"
        self.draw()

    # ---------- 설정 · 끝내기 ----------
    def show_settings(self, page=0):
        dialogs.Settings(self, page if isinstance(page, int) else 0).exec()

    def about_links(self):
        return []

    def close_down(self):
        """모든 것을 저장하고 창을 닫는다"""
        self.leaving = True
        for n in list(self.notes.values()):
            self.relock(n)
        self.settle()
        for i in list(self.views):
            self._close(i)
        self.list.close()
        self.pool.shutdown(wait=True)
