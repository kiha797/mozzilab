"""MozziMemo - 프로그램 시작 파일.
바탕화면에 메모를 띄우고, 트레이(작업 표시줄 오른쪽 아래)에서 기다린다."""
import os
import sys

# 모찌LAB. 프로그램들이 함께 쓰는 코드(로그인 · 광고 · 업데이트)는 ../shared 폴더에 있다
sys.path.insert(1, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "shared"))

from PySide6.QtCore import QAbstractNativeEventFilter, QTimer  # noqa: E402
from PySide6.QtNetwork import QLocalServer, QLocalSocket  # noqa: E402
from PySide6.QtWidgets import QApplication, QSystemTrayIcon  # noqa: E402

import account as account_mod  # noqa: E402
import dialogs  # noqa: E402
import look  # noqa: E402
import toast  # noqa: E402
import updater as updater_mod  # noqa: E402
import winapi  # noqa: E402
import winext  # noqa: E402
from ads import AdManager  # noqa: E402
from appconfig import AppConfig, app_dir  # noqa: E402
from brand import APP_ID, APP_NAME, APP_VERSION, SERVER_URL  # noqa: E402
from desk import DEFAULTS, Desk  # noqa: E402
from dialogs import HOTKEYS, ask, bubble, parse_keys  # noqa: E402
from live import LiveLink  # noqa: E402
from ui import app_icon  # noqa: E402

toast.show_toast = dialogs.show_toast          # 업데이트 안내도 같은 모양으로


def _always_light(cls):
    """공용 로그인 · 업데이트 창은 흰 바탕으로 만들어져 있어 어두운 화면에서도 밝은 글자색을 쓰지 않게 한다"""
    init = cls.__init__

    def wrapped(self, *a, **k):
        init(self, *a, **k)
        self.setStyleSheet(look.sheet("light") + "QDialog { background: white; }" + self.styleSheet())
    cls.__init__ = wrapped


_always_light(account_mod.LoginDialog)
_always_light(updater_mod.UpdateDialog)


class HotkeyFilter(QAbstractNativeEventFilter):
    """윈도우가 보내는 '단축키 눌림(WM_HOTKEY)'을 받는다"""

    def __init__(self, callback):
        super().__init__()
        self.callback = callback

    def nativeEventFilter(self, event_type, message):
        if winapi.IS_WIN and bytes(event_type) == b"windows_generic_MSG":
            from ctypes import wintypes
            msg = wintypes.MSG.from_address(int(message))
            if msg.message == winapi.WM_HOTKEY:
                QTimer.singleShot(0, lambda hk=int(msg.wParam): self.callback(hk))
                return True, 0
        return False, 0


class Controller(Desk):
    def __init__(self, app):
        self.app = app
        cfg = AppConfig(APP_ID, DEFAULTS)
        cfg["hotkeys"] = {**DEFAULTS["hotkeys"], **cfg["hotkeys"]}
        self.api = account_mod.Api()
        self.account = account_mod.Account(cfg, self.api)
        super().__init__(cfg, app_dir(APP_ID), AdManager(cfg, self.api, self.account))
        self._was_in = self.account.logged_in
        self.account.changed.connect(self._account_changed)
        self.account.refresh()
        self.ads.fetch()
        self.live = LiveLink(self.account)
        self._timer(self.account.refresh, 10 * 60 * 1000)
        self.updater = updater_mod.Updater(cfg, on_quit=self.quit, busy=self._busy)
        QTimer.singleShot(8000, self.updater.check)
        self._tray()
        self.filter = HotkeyFilter(self._hotkey)
        app.installNativeEventFilter(self.filter)
        self.registered, self.failed = [], []
        app.commitDataRequest.connect(self._session_end)
        app.styleHints().colorSchemeChanged.connect(lambda *_: self.cfg["theme"] == "auto" and QTimer.singleShot(0, self.apply_theme))
        app.screenAdded.connect(lambda _: QTimer.singleShot(1500, self._screens))
        app.screenRemoved.connect(lambda _: QTimer.singleShot(1500, self._screens))
        if getattr(sys, "frozen", False):
            winext.autostart(cfg["autostart"], APP_ID)
        self.apply_theme()
        self.start()
        self.apply_hotkeys(say=True)

    # ---------- 트레이 ----------
    def _tray(self):
        self.tray = QSystemTrayIcon(app_icon(), self.app)
        self.tray.setToolTip(f"{APP_NAME} - 누르면 메모가 맨 앞으로 나와요")
        self.menu = look.menu()
        self.menu.aboutToShow.connect(self._fill_menu)
        self._fill_menu()
        self.tray.setContextMenu(self.menu)
        self.tray.activated.connect(self._tray_click)
        self.tray.show()

    def _fill_menu(self):
        m, ink = self.menu, look.palette(self.cfg["theme"])["ink2"]
        m.clear()
        keys = self.cfg["hotkeys"]

        def add(ic, text, fn, key=""):
            m.addAction(look.icon(ic, ink), text + (f"    {keys[key]}" if key and keys.get(key) else ""), fn)
        add("plus", "새 메모", lambda: self.create(), "new")
        add("list", "메모 목록", self.show_list, "list")
        add("pop", "모든 메모 맨 앞으로", self.all_front, "front")
        if any(n["show"] for n in self.alive()):
            add("off", "모두 숨기기", self.swap_all, "hide")
        else:
            add("eye", "모두 보이기", self.swap_all, "hide")
        m.addSeparator()
        add("gear", "설정", self.show_settings)
        add("undo", "업데이트 확인", lambda: self.updater.check(manual=True))
        m.addSeparator()
        add("x", "끝내기", self.quit)

    def _tray_click(self, reason):
        R = QSystemTrayIcon.ActivationReason
        if reason == R.Trigger:
            self.all_front()
        elif reason == R.DoubleClick:
            self.show_list()

    # ---------- 단축키 ----------
    def apply_hotkeys(self, say=False):
        for i in self.registered:
            winapi.unregister_hotkey(i)
        self.registered, self.failed = [], []
        if not winapi.IS_WIN:
            return
        for i, (k, name) in enumerate(HOTKEYS, start=1):
            p = parse_keys(self.cfg["hotkeys"].get(k))
            if not p:
                continue
            if winapi.register_hotkey(i, *p):
                self.registered.append(i)
            else:
                self.failed.append(f"{name} ({self.cfg['hotkeys'][k]})")
        if say and self.failed and self.failed != self.cfg["hot_failed"]:
            bubble("다른 프로그램이 쓰고 있어 켜지 못한 단축키가 있어요.\n" + "\n".join(self.failed), "바꾸기", lambda: self.show_settings(3), 9000)
        self.cfg["hot_failed"] = self.failed
        self.cfg.save()

    def _hotkey(self, i):
        if self.app.activeModalWidget():
            return
        {"new": self.create, "front": self.all_front, "hide": self.swap_all, "list": self.show_list}[HOTKEYS[i - 1][0]]()

    def option(self, key, value):
        super().option(key, value)
        if key == "autostart" and getattr(sys, "frozen", False):
            winext.autostart(value, APP_ID)

    def show_settings(self, page=0):
        for i in self.registered:                 # 설정 창에서 같은 키를 눌러 볼 수 있게 잠시 푼다
            winapi.unregister_hotkey(i)
        self.registered = []
        self.cfg["hot_failed"] = []
        super().show_settings(page)
        self.apply_hotkeys(say=True)

    # ---------- 계정 · 업데이트 ----------
    def _account_changed(self):
        self.ads.fetch()
        if self.account.logged_in and not self._was_in:
            self.updater.check()
        self._was_in = self.account.logged_in

    def about_links(self):
        a = self.account
        me = [(f"{a.name} 님 · 마이페이지", a.open_mypage), ("로그아웃", self._logout)] if a.logged_in else [("모찌LAB. 로그인", self._login)]
        return [("업데이트 확인", lambda: self.updater.check(manual=True)), ("웹에서 쓰는 메모 열기", lambda: a.open_web("/app/memo/")), *me]

    def _login(self):
        if self.account.login(self.app.activeModalWidget()) and self.account.logged_in:
            bubble(f"로그인했어요. {self.account.name} 님")

    def _logout(self):
        if ask(self.app.activeModalWidget(), APP_NAME, "로그아웃할까요? 메모는 그대로 남아요.", [("취소", None), ("로그아웃", True, "main")]):
            self.account.logout()

    def _busy(self):
        """글을 쓰는 중이거나 상자가 열려 있으면 업데이트를 미룬다"""
        import winext
        if self.app.activeModalWidget() or self.app.activePopupWidget():
            return True
        return bool(self.app.activeWindow()) and winext.idle_seconds() < 60

    # ---------- 화면이 바뀜 · 끝내기 ----------
    def _screens(self):
        for w in list(self.views.values()):
            w.place()

    def _session_end(self, _):
        self.leaving = True
        self.settle()
        QTimer.singleShot(15000, lambda: setattr(self, "leaving", False))      # 윈도우 끄기를 취소한 경우

    def quit(self):
        if self.leaving:
            return
        for i in self.registered:
            winapi.unregister_hotkey(i)
        self.tray.hide()
        self.close_down()
        self.cfg.save()
        self.app.quit()


DEFAULTS["hot_failed"] = []


def main():
    if "--selftest" in sys.argv:
        import selftest
        return selftest.run(sys.argv[sys.argv.index("--selftest") + 1:])
    winapi.set_app_id(APP_ID)
    app = QApplication(sys.argv)
    app.setApplicationName(APP_NAME)
    app.setApplicationVersion(APP_VERSION)
    app.setOrganizationDomain(SERVER_URL.split("//")[-1])
    app.setQuitOnLastWindowClosed(False)
    app.setWindowIcon(app_icon())
    app.setStyle("Fusion")

    # 이미 켜져 있으면 켜져 있는 쪽의 목록을 열고 끝낸다
    sock = QLocalSocket()
    sock.connectToServer(APP_ID)
    if sock.waitForConnected(300):
        sock.write(b"show")
        sock.flush()
        sock.waitForBytesWritten(300)
        return 0
    QLocalServer.removeServer(APP_ID)
    server = QLocalServer()
    server.listen(APP_ID)
    ctl = Controller(app)

    def again():
        conn = server.nextPendingConnection()
        conn.readyRead.connect(lambda: (conn.readAll(), ctl.all_front(), ctl.show_list()))
    server.newConnection.connect(again)
    if "--hidden" not in sys.argv:           # 윈도우와 함께 켜질 때는 메모만 띄운다
        ctl.show_list()
    return app.exec()


if __name__ == "__main__":
    sys.exit(main())
