"""스스로 점검: MochiMemo.exe --selftest [화면 그림을 둘 폴더]
설치파일을 만든 뒤 자동으로 돌려 본다. 임시 폴더만 쓰고 인터넷 · 트레이 · 단축키는 건드리지 않는다. 잘되면 0을 돌려준다."""
import faulthandler
import os
import shutil
import sys
import tempfile
import traceback

LIMIT = 90          # 초


def run(args):
    out = args[0] if args else ""
    if out:
        os.makedirs(out, exist_ok=True)
    if not out:
        os.environ["QT_QPA_PLATFORM"] = "offscreen"
    base = tempfile.mkdtemp(prefix="mozzimemo_test_")
    os.environ["APPDATA"] = base
    log = []
    stuck = open(os.path.join(out or tempfile.gettempdir(), "mozzimemo_stuck.txt"), "w", encoding="utf-8")
    faulthandler.dump_traceback_later(LIMIT, exit=True, file=stuck)      # 멈추면 어디인지 적고 끝낸다
    try:
        Test(base, out, log).all()
        code = 0
    except Exception:  # noqa: BLE001
        log.append(traceback.format_exc())
        code = 1
    finally:
        faulthandler.cancel_dump_traceback_later()
        stuck.close()
        shutil.rmtree(base, ignore_errors=True)
    text = "\n".join(log) + ("\n점검 통과\n" if not code else "\n점검 실패\n")
    path = os.path.join(out, "selftest.txt") if out else os.environ.get("MOZZI_TEST_LOG")
    if path:
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
    if sys.stdout:
        sys.stdout.buffer.write(text.encode("utf-8"))
        sys.stdout.flush()
    return code


class Test:
    def __init__(self, base, out, log):
        from PySide6.QtCore import QObject, Signal
        from PySide6.QtWidgets import QApplication

        class Ads(QObject):
            changed = Signal()
            show_ads = True

            def pick(self, kind):
                from ads import HOUSE_ADS
                return HOUSE_ADS[kind][0]

            def image(self, ad):
                return None

            def report_view(self, ad):
                pass
        self.base, self.out, self.log = base, out, log
        self.app = QApplication.instance() or QApplication(sys.argv)
        self.app.setStyle("Fusion")
        self.app.setQuitOnLastWindowClosed(False)
        self.Ads = Ads
        if out:
            os.makedirs(out, exist_ok=True)

    # ---------- 도구 ----------
    def wait(self, ms=60):
        from PySide6.QtCore import QEventLoop, QTimer
        loop = QEventLoop()
        QTimer.singleShot(ms, loop.quit)
        loop.exec()

    def until(self, fn, what, ms=6000):
        for _ in range(ms // 50):
            if fn():
                return
            self.wait(50)
        raise AssertionError(f"기다려도 되지 않음: {what}")

    def ok(self, good, what):
        if not good:
            raise AssertionError(what)
        self.log.append("  됨  " + what)
        if self.out:
            with open(os.path.join(self.out, "steps.txt"), "a", encoding="utf-8") as f:
                f.write(what + "\n")

    def shot(self, w, name):
        if self.out:
            self.wait(80)
            w.grab().save(os.path.join(self.out, name + ".png"))

    def screen(self, name):
        if self.out:
            self.wait(250)
            self.app.primaryScreen().grabWindow(0).save(os.path.join(self.out, name + ".png"))

    def type(self, w, text):
        from PySide6.QtCore import QEvent, Qt
        from PySide6.QtGui import QKeyEvent
        for ch in text:
            key = {"\n": Qt.Key.Key_Return, " ": Qt.Key.Key_Space, "\b": Qt.Key.Key_Backspace}.get(ch, Qt.Key.Key_unknown)
            for kind in (QEvent.Type.KeyPress, QEvent.Type.KeyRelease):
                self.app.sendEvent(w, QKeyEvent(kind, key, Qt.KeyboardModifier.NoModifier, "" if ch == "\b" else "\r" if ch == "\n" else ch))

    def key(self, w, key, mods):
        from PySide6.QtCore import QEvent
        from PySide6.QtGui import QKeyEvent
        for kind in (QEvent.Type.KeyPress, QEvent.Type.KeyRelease):
            self.app.sendEvent(w, QKeyEvent(kind, key, mods, ""))

    def drag(self, w, path, mods=None):
        """w 안의 점에서 눌러 화면에서 (dx, dy)만큼씩 끌고 놓기"""
        from PySide6.QtCore import QEvent, QPointF, Qt
        from PySide6.QtGui import QMouseEvent
        mods = mods or Qt.KeyboardModifier.NoModifier
        L, N = Qt.MouseButton.LeftButton, Qt.MouseButton.NoButton
        x, y = path[0]
        g = QPointF(w.mapToGlobal(QPointF(x, y).toPoint()))
        self.app.sendEvent(w, QMouseEvent(QEvent.Type.MouseButtonPress, QPointF(x, y), g, L, L, mods))
        for dx, dy in path[1:]:
            self.app.sendEvent(w, QMouseEvent(QEvent.Type.MouseMove, QPointF(x + dx, y + dy), g + QPointF(dx, dy), N, L, mods))
        dx, dy = path[-1] if len(path) > 1 else (0, 0)
        self.app.sendEvent(w, QMouseEvent(QEvent.Type.MouseButtonRelease, QPointF(x + dx, y + dy), g + QPointF(dx, dy), L, N, mods))

    def desk(self, name, **cfg):
        from appconfig import AppConfig
        from desk import DEFAULTS, Desk
        c = AppConfig(name, DEFAULTS)
        c.update(cfg)
        d = Desk(c, os.path.join(self.base, name), self.Ads())
        d.apply_theme()
        return d

    def files(self, d):
        raw = b""
        for folder in (d.store.notes_dir, d.store.backup_dir):
            for f in os.listdir(folder):
                with open(os.path.join(folder, f), "rb") as h:
                    raw += h.read()
        return raw

    # ---------- 점검 ----------
    def all(self):
        from PySide6.QtCore import QPoint, Qt
        from PySide6.QtGui import QColor, QImage, QLinearGradient, QPainter
        from PySide6.QtWidgets import QApplication
        import desk as desk_mod
        import dialogs
        import model as M
        Ctrl, Shift = Qt.KeyboardModifier.ControlModifier, Qt.KeyboardModifier.ShiftModifier

        d = self.desk("one", theme="light")
        d.start()
        self.wait(200)
        self.ok(len(d.notes) == 1 and len(d.views) == 1, "처음 켜면 안내 메모가 하나 뜬다")
        self.shot(next(iter(d.views.values())), "01_hello")

        # 쓰기
        n = d.create(title="장보기")
        w = d.views[n["id"]]
        e = w.edit
        self.type(e, "[] 우유\n달걀\n\n끝")
        self.ok([b["t"] for b in n["body"]] == ["todo", "todo", "p"] or [b["t"] for b in n["body"]][:2] == ["todo", "todo"],
                "[] 뒤에 띄어쓰면 체크 상자가 되고 다음 줄도 이어진다: " + repr(n["body"]))
        self.ok(M.plain(n).startswith("우유\n달걀"), "적은 글이 그대로 담긴다")
        cur = e.textCursor()
        cur.setPosition(0)
        cur.setPosition(2, cur.MoveMode.KeepAnchor)
        e.setTextCursor(cur)
        self.key(e, Qt.Key.Key_B, Ctrl)
        e.style("c", "#DC2626")
        e.style("z", "l")
        self.ok(n["body"][0]["r"][0] == ["우유", {"b": 1, "c": "#DC2626", "z": "l"}], "굵게 · 글자색 · 크기: " + repr(n["body"][0]))
        cur.setPosition(0)
        e.setTextCursor(cur)
        self.key(e, Qt.Key.Key_Return, Ctrl)
        self.ok(n["body"][0].get("on") == 1, "Ctrl+Enter로 체크")
        self.key(e, Qt.Key.Key_Z, Ctrl)
        self.ok(not n["body"][0].get("on"), "되돌리기")
        self.key(e, Qt.Key.Key_Return, Ctrl)

        # 모양 전부 담아 다시 읽기
        full = [{"t": "p", "r": [["보통 ", {}], ["굵게", {"b": 1}], [" 기울임", {"i": 1}], [" 밑줄", {"u": 1}], [" 취소", {"s": 1}]]},
                {"t": "dot", "r": [["점", {}]]}, {"t": "num", "r": [["하나", {}]]}, {"t": "num", "r": [["둘", {"z": "x"}]]},
                {"t": "todo", "r": [["할 일 😀 이모지", {}]], "on": 1}, {"t": "todo", "r": [["남은 일", {"c": "#2563EB"}]]}, {"t": "p", "r": []},
                {"t": "p", "r": [["https://mozzilab.labelpos.com 주소", {}]]}]
        img = QImage(320, 160, QImage.Format.Format_RGB32)
        p = QPainter(img)
        g = QLinearGradient(0, 0, 320, 160)
        g.setColorAt(0, QColor("#4F5BFF"))
        g.setColorAt(1, QColor("#7DD3FC"))
        p.fillRect(img.rect(), g)
        p.end()
        m = d.create(title="회의 정리", body=M.clean_body(full), color="mint", w=320, h=420)
        self.ok(d.views[m["id"]].edit.read() == M.clean_body(full), "모든 모양이 화면을 거쳐도 그대로")
        me = d.views[m["id"]].edit
        me.moveCursor(me.textCursor().MoveOperation.End)
        d.add_pictures(m, [img])
        self.ok(any(b["t"] == "img" for b in m["body"]) and len(m["images"]) == 1, "사진 넣기")
        at = next(b.position() for b in self._blocks(me) if "\ufffc" in b.text())
        me.set_picture_width(at, 50)
        self.ok(next(b for b in m["body"] if b["t"] == "img")["w"] == 50, "사진 크기 바꾸기")
        me.setTextCursor(me.textCursor())
        self.wait(150)
        r = me.picture_rect(at)
        me.verticalScrollBar().setValue(int(r.y()) - 20)
        r, pic = me.picture_rect(at), me.viewport().grab()
        k, look_at = pic.devicePixelRatio(), pic.toImage()
        blue = [look_at.pixelColor(int(x * k), int(y * k)).blue() > 245 for x, y in
                ((r.x() + 4, r.y() + 6), (r.right() - 4, r.bottom() - 6), (r.right() + 6, r.y() + 6), (r.x() + 4, r.bottom() + 5))]
        self.ok(blue == [True, True, False, False], f"사진이 그려진 자리와 누르는 자리가 같다: {blue}")
        me.verticalScrollBar().setValue(0)
        self.shot(d.views[m["id"]], "02_note")

        # 붙여 넣기
        QApplication.clipboard().setText("첫 줄\n[x] 끝낸 일")
        k = d.create(title="붙여넣기", color="pink")
        d.views[k["id"]].edit.insert_rows(desk_mod.text_rows("첫 줄\n[x] 끝낸 일"))
        self.ok([b["t"] for b in k["body"]][:2] == ["p", "todo"], "글 붙여 넣기")

        # 저장했다가 다시 읽기
        d.settle()
        self.wait(50)
        rows, bad = d.store.load()
        same = {x["id"]: x for x in rows}
        self.ok(not bad and same[n["id"]]["body"] == n["body"] and same[m["id"]]["images"] == m["images"], "파일에 저장한 것이 그대로 읽힌다")
        self.ok("장보기".encode() not in self.files(d), "파일에서 내용이 바로 보이지 않는다")

        # 옮기기 · 자석 · 크기 · 접기 · 항상 위
        a = self.app.primaryScreen().availableGeometry()
        n.update(x=a.x() + 60, y=a.y() + 60, w=240, h=200)
        k.update(x=a.x() + 420, y=a.y() + 60, w=240, h=200)
        for x in (m, next(x for x in d.notes.values() if x["color"] == "sky")):
            d.hide(x)
        for x in (n, k):
            d.views[x["id"]].place()
        kw = d.views[k["id"]]
        self.drag(kw.title, [(20, 10), (-60, 3), (-107, 4)])
        self.ok((k["x"], k["y"]) == (a.x() + 60 + 240 + 8, a.y() + 60), f"끌면 옆 메모에 자석처럼 붙는다: {k['x'], k['y']}")
        self.drag(kw.title, [(20, 10), (40, 60), (33, 77)], Qt.KeyboardModifier.AltModifier)
        self.ok(k["x"] == a.x() + 341 and k["y"] == a.y() + 137, "Alt를 누르면 붙지 않는다")
        self.drag(kw, [(kw.width() - 4, kw.height() - 4), (30, 20), (80, 60)], Qt.KeyboardModifier.AltModifier)
        self.ok((k["w"], k["h"]) == (320, 260), f"모서리를 끌어 크기 바꾸기: {k['w'], k['h']}")
        kw.toggle_fold()
        self.ok(k["fold"] and kw.height() == M.HEAD + 18, f"접기: {kw.height()}")
        kw.toggle_fold()
        kw.toggle_top()
        self.ok(k["top"], "항상 위")
        kw.fit()
        self.ok(k["h"] < 260, "내용에 맞게 크기")

        # 숨기기 · 버리기
        d.toggle_show(k["id"])
        self.ok(not k["show"] and k["id"] not in d.views, "숨기기")
        d.swap_all()
        self.ok(not d.views, "모두 숨기기")
        d.swap_all()
        self.ok(list(d.views) == [n["id"]], "다시 누르면 숨기기 전에 보이던 것만 보인다")
        d.show_all(True)
        self.ok(len(d.views) == len(d.alive()), "모두 보이기")
        d.bin([k])
        self.ok(k["deleted"] and k["id"] not in d.views, "휴지통으로")
        d.revive([k])
        self.ok(not k["deleted"] and k["id"] in d.views, "되살리기")
        empty = d.create()
        d.hide(empty)
        self.ok(empty["id"] not in d.notes, "빈 메모는 숨기면 사라진다")

        # 잠금
        pw, real = "모찌1234", dialogs.new_password
        dialogs.new_password = lambda _: pw
        d.lock(k)
        dialogs.new_password = real
        self.ok(d.shut(k) and not k["body"] and d.views[k["id"]].pw is not None, "잠그면 내용이 메모리에서도 비워진다")
        self.shot(d.views[k["id"]], "03_locked")
        self.ok(not d.unlock(k, "틀림"), "틀린 비밀번호로는 열리지 않는다")
        self.ok(d.unlock(k, pw) and M.plain(k).startswith("첫 줄"), "맞는 비밀번호로 열린다")
        d.views[k["id"]].edit.moveCursor(cur.MoveOperation.End)
        self.type(d.views[k["id"]].edit, "\n덧붙임")
        d.relock(k)
        self.ok(d.unlock(k, pw) and "덧붙임" in M.plain(k), "열어서 고친 것도 다시 잠겨 남는다")
        d.used[k["id"]] = -1e9
        d._auto_relock()
        self.ok(d.shut(k) or d.views[k["id"]].isActiveWindow(), "쓰지 않으면 저절로 잠긴다")
        d.relock(k)

        # 알림
        n["alarm"] = {"at": M.now() - 1000, "every": "day"}
        d.hide(n)
        d.cfg["sound"] = False
        d.check_alarms()
        self.ok(n["show"] and n["alarm"]["at"] > M.now() and n["id"] in dialogs.RingBox.live, "알림이 울리면 숨긴 메모도 나온다")
        self.shot(dialogs.RingBox.live[n["id"]], "04_ring")
        d._later(n)
        self.ok(n["alarm"]["next"]["every"] == "day", "10분 뒤 다시")
        dialogs.RingBox.done(n["id"])

        # 목록 · 찾기 · 배치
        d.list.show_front()
        self.wait(150)
        self.ok(d.list.view.count() == len(d.alive()), "목록에 모두 보인다")
        self.shot(d.list, "05_list")
        d.list.find.setText("우유")
        self.ok(d.list.view.count() == 1, "찾기")
        self.shot(d.list, "06_find")
        d.list.find.clear()
        for kind in ("grid", "top", "left", "stack"):
            d.layout(kind)
        spots = {(x["x"], x["y"]) for x in d.alive() if x["show"]}
        self.ok(len(spots) == sum(1 for x in d.alive() if x["show"]), "정리하기 네 가지")
        d.layout("grid")
        self.screen("07_desktop")

        # 메뉴 (실제로 띄우지 않고 그려 보기만)
        import look
        seen, real = [], look.run_menu

        def fake(menu, _):
            menu.ensurePolished()
            menu.adjustSize()
            seen.append(len(menu.actions()))
            self.shot(menu, f"08_menu{len(seen)}")
        look.run_menu = fake
        try:
            for x in (n, k):
                d.more_menu(x, QPoint(50, 50))
            d.ink_menu(d.views[n["id"]].edit, QPoint(50, 50))
            d.size_menu(d.views[n["id"]].edit, QPoint(50, 50))
            d.link_menu("https://labelpos.com", QPoint(50, 50), False)
            d.picture_menu(m, at, QPoint(50, 50))
            d.list._tidy_menu()
            d.list._all_menu()
            d.list._sort_menu()
        finally:
            look.run_menu = real
        self.ok(len(seen) == 9 and min(seen) > 1, "메뉴 아홉 가지")

        # 백업
        d.settle()
        d.store.backup([d.disk(x) for x in d.notes.values()])
        text = M.pack([d.disk(x) for x in d.notes.values()])
        self.ok("첫 줄" not in text, "백업 파일에도 잠근 메모의 내용은 보이지 않는다")
        back = M.unpack(text)["notes"]
        title = n["title"]
        n["title"] = "바뀜"
        d.touch(n, True)
        self.ok(d.take_in(M.unpack(text)["notes"], "add") == 0 and n["title"] == "바뀜", "합치기는 나중에 고친 쪽을 남긴다")
        d.create(title="백업 뒤에 만든 것")
        d.take_in(back, "swap")
        self.wait(100)
        self.ok(len(d.notes) == len(back) and d.notes[n["id"]]["title"] == title, "바꾸기는 백업 때 상태로 되돌린다")
        self.ok(len(d.store.backups()) >= 3, "가져오기 직전 상태를 자동으로 남긴다")

        # 폴더로 두 PC 맞추기
        share = os.path.join(self.base, "share")
        os.makedirs(share)
        d.set_folder(share)
        self.until(lambda: os.path.isdir(os.path.join(share, "MozziMemo")) and not d.syncing and "마지막" in d.sync_say, "폴더로 내보내기")
        two = self.desk("two", theme="dark", folder=share, hello=True)
        two.start()
        self.until(lambda: len(two.notes) == len(d.notes), "다른 PC에서 받기")
        self.ok(two.notes[n["id"]]["title"] == title, "다른 PC에서도 같은 메모가 보인다")
        two.notes[n["id"]]["title"] = "다른 PC에서 고침"
        two.touch(two.notes[n["id"]], True)
        two.settle()
        two.sync_now()
        self.until(lambda: not two.syncing, "내보내기")
        d.sync_now()
        self.until(lambda: d.notes[n["id"]]["title"] == "다른 PC에서 고침", "고친 것 받기")
        self.ok(d.views[n["id"]].title.text() == "다른 PC에서 고침", "열려 있는 창에도 바로 보인다")
        two.apply_theme()
        for i in list(d.views):
            d.views[i].hide()
        two.list.show_front()
        two.layout("grid")
        self.wait(150)
        self.shot(two.list, "09_list_dark")
        self.screen("10_desktop_dark")
        s = dialogs.Settings(two)
        s.show()
        for i in range(s.tabs.count()):
            s.tabs.setCurrentIndex(i)
            self.shot(s, f"11_settings{i}_dark")
        s.close()
        two.close_down()

        # 설정 · 상자
        d.apply_theme()
        s = dialogs.Settings(d)
        s.show()
        for i in range(s.tabs.count()):
            s.tabs.setCurrentIndex(i)
            self.shot(s, f"12_settings{i}")
        s.close()
        for name, b in (("13_password", dialogs.NewPassword(None)), ("14_alarm", dialogs.AlarmBox(None, None))):
            b.show()
            self.shot(b, name)
            b.close()
        self.ok(dialogs.parse_keys("Ctrl+Alt+N") == (3, 0x4E) and dialogs.parse_keys("F9") == (0, 0x78) and not dialogs.parse_keys("N"), "단축키 읽기")
        dialogs.bubble("휴지통으로 옮겼어요.", "되돌리기", lambda: None)
        self.shot(dialogs.Bubble.now, "15_bubble")

        # 끄기 → 다시 켜기
        keep = {i: x["updated"] for i, x in d.notes.items()}
        d.close_down()
        again = self.desk("one")
        self.ok({i: x["updated"] for i, x in again.notes.items()} == keep and not again.bad, "껐다 켜도 메모가 그대로")
        again.start()
        self.wait(100)
        self.ok(len(again.views) == sum(1 for x in again.alive() if x["show"]), "보이던 메모가 다시 나타난다")
        again.close_down()

    @staticmethod
    def _blocks(e):
        b = e.document().begin()
        while b.isValid():
            yield b
            b = b.next()
