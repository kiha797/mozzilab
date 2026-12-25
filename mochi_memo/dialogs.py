"""안내 말풍선 · 물음 상자 · 비밀번호 · 알림 · 설정 창"""
import time
from datetime import datetime, timedelta

from PySide6.QtCore import QDateTime, QLocale, QSize, Qt, QTimer
from PySide6.QtGui import QFontDatabase, QGuiApplication, QKeySequence
from PySide6.QtWidgets import (QDialog, QFileDialog, QHBoxLayout, QKeySequenceEdit, QLabel, QLineEdit, QListWidget, QListWidgetItem,
                               QMessageBox, QPushButton, QTabWidget, QVBoxLayout, QWidget)

import brand
import model as M
from look import Combo, DateTime, Switch, icon
from ui import app_icon

TOP = Qt.WindowType.WindowStaysOnTopHint
EVERY = [("", "한 번만"), ("day", "매일"), ("week", "매주"), ("month", "매달")]


# ───── 오른쪽 아래에 잠깐 뜨는 안내 ─────
class Bubble(QWidget):
    now = None

    def __init__(self, text, action, fn, msec):
        super().__init__(None, Qt.WindowType.FramelessWindowHint | Qt.WindowType.Tool | TOP)
        self.setAttribute(Qt.WidgetAttribute.WA_ShowWithoutActivating)
        self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground)
        out = QVBoxLayout(self)
        out.setContentsMargins(0, 0, 0, 0)
        box = QWidget()
        box.setObjectName("bubble")
        box.setStyleSheet("QWidget#bubble { background: #0F172A; border: 1px solid #334155; border-radius: 10px; }"
                          "QLabel { color: #F8FAFC; } QPushButton { background: transparent; border: none; color: #B9C0FF; padding: 2px 6px; }"
                          "QPushButton:hover { background: #1E293B; color: #FFFFFF; }")
        out.addWidget(box)
        h = QHBoxLayout(box)
        h.setContentsMargins(16, 11, 12 if action else 16, 11)
        say = QLabel(text)
        say.setTextFormat(Qt.TextFormat.PlainText)
        if say.sizeHint().width() > 380:
            say.setWordWrap(True)
            say.setFixedWidth(380)
        h.addWidget(say)
        if action:
            b = QPushButton(action)
            b.clicked.connect(lambda: (self.close(), fn()))
            h.addWidget(b)
        self.adjustSize()
        a = (QGuiApplication.screenAt(self.cursor().pos()) or QGuiApplication.primaryScreen()).availableGeometry()
        self.move(a.right() - self.width() - 18, a.bottom() - self.height() - 18)
        QTimer.singleShot(msec, self.close)


def bubble(text, action="", fn=None, msec=0):
    if Bubble.now:
        Bubble.now.close()
        Bubble.now.deleteLater()
    Bubble.now = Bubble(text, action, fn, msec or (7000 if action else 3500))
    Bubble.now.show()


def show_toast(title, message, path=None, msec=4000):
    """공용 업데이트 코드(shared/updater.py)가 부르는 안내를 같은 모양으로"""
    bubble(f"{title}\n{message}", msec=msec)


# ───── 물음 상자 ─────
def ask(parent, title, text, buttons, warn=False):
    """buttons: [(글, 값, 모양)] 마지막이 기본. 닫으면 None"""
    box = QMessageBox(QMessageBox.Icon.Warning if warn else QMessageBox.Icon.NoIcon, title, text, QMessageBox.StandardButton.NoButton, parent)
    box.setTextFormat(Qt.TextFormat.PlainText)
    box.setWindowIcon(app_icon())
    box.setWindowFlag(TOP, True)
    made = {}
    for text_, value, *style in buttons:
        b = box.addButton(text_, QMessageBox.ButtonRole.RejectRole if value is None else QMessageBox.ButtonRole.AcceptRole)
        b.setIcon(b.icon().__class__())
        if style:
            b.setObjectName(style[0])
        made[b] = value
        if value is None:
            box.setEscapeButton(b)
    box.setDefaultButton(list(made)[-1])
    box.exec()
    return next((v for b, v in made.items() if b is box.clickedButton()), None)


class Box(QDialog):
    def __init__(self, parent, title, width=360):
        super().__init__(parent)
        self.setWindowTitle(title)
        self.setWindowIcon(app_icon())
        self.setWindowFlag(TOP, True)
        self.setWindowFlag(Qt.WindowType.WindowContextHelpButtonHint, False)
        self.setMinimumWidth(width)
        self.v = QVBoxLayout(self)
        self.v.setContentsMargins(20, 18, 20, 16)
        self.v.setSpacing(10)

    def say(self, text):
        t = QLabel(text)
        t.setObjectName("dim")
        t.setWordWrap(True)
        self.v.addWidget(t)
        return t

    def ends(self, buttons):
        row = QHBoxLayout()
        row.addStretch(1)
        for text, fn, *style in buttons:
            b = QPushButton(text)
            b.setAutoDefault(bool(style))
            b.setDefault(bool(style))
            if style:
                b.setObjectName(style[0])
            b.clicked.connect(lambda _=False, fn=fn: fn())
            row.addWidget(b)
        self.v.addSpacing(4)
        self.v.addLayout(row)


class NewPassword(Box):
    def __init__(self, parent):
        super().__init__(parent, "이 메모 잠그기")
        self.a, self.b = QLineEdit(), QLineEdit()
        for e, name, hint in ((self.a, "비밀번호", "4자 이상"), (self.b, "한 번 더", "")):
            e.setEchoMode(QLineEdit.EchoMode.Password)
            e.setPlaceholderText(hint)
            self.v.addWidget(QLabel(name))
            self.v.addWidget(e)
        self.bad = QLabel("")
        self.bad.setStyleSheet("color: #DC2626;")
        self.v.addWidget(self.bad)
        self.say("비밀번호를 잊으면 저희도 열어 드릴 수 없어요. 꼭 따로 적어 두세요.")
        self.ends([("취소", self.reject), ("잠그기", self._ok, "main")])

    def _ok(self):
        if len(self.a.text()) < 4:
            return self.bad.setText("비밀번호는 4자 이상으로 적어 주세요.")
        if self.a.text() != self.b.text():
            return self.bad.setText("두 비밀번호가 서로 달라요.")
        self.accept()


def new_password(parent):
    d = NewPassword(parent)
    return d.a.text() if d.exec() else None


# ───── 알림 ─────
class AlarmBox(Box):
    def __init__(self, parent, alarm):
        super().__init__(parent, "알림")
        self.wipe = False
        row = QHBoxLayout()
        for text, fn in (("10분 뒤", lambda t: t + timedelta(minutes=10)), ("1시간 뒤", lambda t: t + timedelta(hours=1)),
                         ("내일 아침 9시", lambda t: (t + timedelta(days=1)).replace(hour=9, minute=0))):
            b = QPushButton(text)
            b.setAutoDefault(False)
            b.clicked.connect(lambda _=False, fn=fn: self._set(fn(datetime.now()).timestamp() * 1000))
            row.addWidget(b)
        self.v.addLayout(row)
        self.at = DateTime()
        self.at.setLocale(QLocale(QLocale.Language.Korean))
        self.at.setCalendarPopup(True)
        self.at.setDisplayFormat("yyyy년 M월 d일  AP h:mm")
        self.v.addWidget(self.at)
        self.every = Combo()
        for k, t in EVERY:
            self.every.addItem(t, k)
        self.v.addWidget(self.every)
        half = 600000
        self._set(alarm["at"] if alarm else -(-(M.now() + 3 * half) // half) * half)
        self.every.setCurrentIndex(max(0, self.every.findData(alarm["every"] if alarm else "")))
        self.say(f"{brand.APP_NAME}가 켜져 있으면(오른쪽 아래 아이콘) 언제든 알려 드려요. PC를 꺼 둔 동안 지난 알림은 다시 켤 때 보여 드립니다.")
        self.ends(([("알림 지우기", self._wipe)] if alarm else []) + [("취소", self.reject), ("맞추기", self.accept, "main")])

    def _set(self, ms):
        self.at.setDateTime(QDateTime.fromMSecsSinceEpoch(int(ms)))

    def _wipe(self):
        self.wipe = True
        self.accept()

    def value(self):
        t = self.at.dateTime().toMSecsSinceEpoch()
        return {"at": t - t % 60000, "every": self.every.currentData()}


def alarm_box(parent, alarm):
    """맞춘 알림, 지우면 "del", 그만두면 None"""
    d = AlarmBox(parent, alarm)
    return None if not d.exec() else "del" if d.wipe else d.value()


class RingBox(QWidget):
    """울린 알림. 누를 때까지 닫히지 않는다"""
    live = {}

    def __init__(self, nid, text, again, ok):
        super().__init__(None, Qt.WindowType.FramelessWindowHint | Qt.WindowType.Tool | TOP)
        self.setAttribute(Qt.WidgetAttribute.WA_ShowWithoutActivating)
        self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground)
        out = QVBoxLayout(self)
        out.setContentsMargins(0, 0, 0, 0)
        box = QWidget()
        box.setObjectName("ring")
        box.setStyleSheet("QWidget#ring { background: #FFFFFF; border: 2px solid #4F5BFF; border-radius: 12px; } QLabel { color: #0F172A; }"
                          "QPushButton { background: #FFFFFF; color: #475569; border: 1px solid #E2E8F0; }"
                          "QPushButton#main { background: #4F5BFF; color: #FFFFFF; border-color: #4F5BFF; }")
        out.addWidget(box)
        v = QVBoxLayout(box)
        v.setContentsMargins(18, 14, 14, 14)
        v.setSpacing(12)
        row = QHBoxLayout()
        pic = QLabel()
        pic.setPixmap(icon("bell", "#4F5BFF").pixmap(QSize(22, 22)))
        say = QLabel(text)
        say.setTextFormat(Qt.TextFormat.PlainText)
        say.setWordWrap(True)
        say.setFixedWidth(260)
        say.setStyleSheet("font-weight: 700; font-size: 11pt;")
        row.addWidget(pic, 0, Qt.AlignmentFlag.AlignTop)
        row.addWidget(say)
        v.addLayout(row)
        row = QHBoxLayout()
        row.addStretch(1)
        for t, fn, name in (("10분 뒤 다시", again, ""), ("확인", ok, "main")):
            b = QPushButton(t)
            b.setObjectName(name)
            b.clicked.connect(lambda _=False, fn=fn: (self.done(nid), fn()))
            row.addWidget(b)
        v.addLayout(row)
        self.adjustSize()

    @classmethod
    def ring(cls, nid, text, again, ok):
        cls.done(nid)
        w = cls.live[nid] = cls(nid, text, again, ok)
        a = QGuiApplication.primaryScreen().availableGeometry()
        y = a.bottom() - 18 - sum(x.height() + 10 for x in cls.live.values())
        w.move(a.right() - w.width() - 18, max(a.top(), y))
        w.show()

    @classmethod
    def done(cls, nid):
        w = cls.live.pop(nid, None)
        if w:
            w.close()
            w.deleteLater()


# ───── 단축키 글 ↔ 윈도우 값 ─────
def parse_keys(text):
    """「Ctrl+Alt+N」 → (보조키, 키값). 쓸 수 없으면 None"""
    p = [x.strip() for x in (text or "").split("+") if x.strip()]
    mods = {"Ctrl": 2, "Alt": 1, "Shift": 4, "Meta": 8}
    if not p or any(x not in mods for x in p[:-1]):
        return None
    m, k = sum(mods[x] for x in set(p[:-1])), p[-1].upper()
    if len(k) == 1 and k.isascii() and k.isalnum():
        vk = ord(k)
    elif k[:1] == "F" and k[1:].isdigit() and 1 <= int(k[1:]) <= 24:
        vk = 0x6F + int(k[1:])
    else:
        return None
    if not m & (2 | 1 | 8) and vk < 0x70:
        return None
    return m, vk


# ───── 설정 ─────
SIZES = [("220x200", "작게"), ("300x280", "보통"), ("340x360", "크게"), ("440x480", "아주 크게")]
HOTKEYS = [("new", "새 메모"), ("front", "모든 메모 맨 앞으로"), ("hide", "모두 숨기기 · 다시 보이기"), ("list", "메모 목록 열기")]
KEYS = [("Ctrl+N", "새 메모"), ("Ctrl+F", "메모 찾기"), ("Ctrl+W", "이 메모 숨기기"), ("Ctrl+B · I · U", "굵게 · 기울임 · 밑줄"),
        ("Ctrl+Shift+X", "취소선"), ("Ctrl+Shift+9 · 8 · 7", "체크 상자 · 글머리표 · 번호"), ("Ctrl+Enter", "체크하기"),
        ("Ctrl+Z · Y", "되돌리기 · 다시 하기"), ("[] · - · 1. 다음에 띄어쓰기", "체크 상자 · 글머리표 · 번호로 바꾸기"),
        ("머리줄 두 번 누르기", "접기 · 펼치기"), ("Alt 누르고 옮기기", "자석 끄고 자유롭게")]


class Settings(Box):
    def __init__(self, ctl, page=0):
        super().__init__(None, f"{brand.APP_NAME} 설정", 500)
        self.ctl, self.cfg = ctl, ctl.cfg
        self.tabs = QTabWidget()
        self.tabs.setDocumentMode(True)
        self.tabs.tabBar().setDrawBase(False)
        self.v.setContentsMargins(16, 10, 16, 14)
        self.v.addWidget(self.tabs, 1)
        self._general()
        self._note()
        self._data()
        self._keys()
        self._about()
        self.tabs.setCurrentIndex(page)
        self.ends([("닫기", self.accept, "main")])

    # ---------- 부품 ----------
    def _page(self, name):
        w = QWidget()
        v = QVBoxLayout(w)
        v.setContentsMargins(4, 14, 4, 4)
        v.setSpacing(11)
        self.tabs.addTab(w, name)
        return v

    @staticmethod
    def _row(v, title, hint, w):
        row = QHBoxLayout()
        text = QVBoxLayout()
        text.setSpacing(1)
        text.addWidget(QLabel(title))
        if hint:
            s = QLabel(hint)
            s.setObjectName("dim")
            s.setWordWrap(True)
            text.addWidget(s)
        row.addLayout(text, 1)
        row.addWidget(w, 0, Qt.AlignmentFlag.AlignVCenter)
        v.addLayout(row)
        return w

    def _check(self, v, key, title, hint=""):
        c = Switch()
        c.setAccessibleName(title)
        c.setChecked(bool(self.cfg[key]))
        c.toggled.connect(lambda on: self.ctl.option(key, on))
        return self._row(v, title, hint, c)

    def _pick(self, v, title, hint, rows, now, fn):
        c = Combo()
        c.setMinimumWidth(170)
        c.setMaxVisibleItems(18)
        for k, t in rows:
            c.addItem(t, k)
        c.setCurrentIndex(max(0, c.findData(now)))
        c.currentIndexChanged.connect(lambda _: fn(c.currentData()))
        return self._row(v, title, hint, c)

    # ---------- 쪽 ----------
    def _general(self):
        v, o = self._page("일반"), self.ctl.option
        self._check(v, "autostart", "윈도우를 켤 때 함께 켜기", "켜 두면 PC를 켤 때마다 메모가 그 자리에 다시 나타나요.")
        self._pick(v, "화면 밝기", "", [("auto", "윈도우 설정 따라가기"), ("light", "밝게"), ("dark", "어둡게")], self.cfg["theme"],
                   lambda x: o("theme", x))
        self._check(v, "magnet", "자석처럼 붙이기", "메모를 옮길 때 화면 끝과 다른 메모에 맞춰 줘요.")
        self._check(v, "taskbar", "메모를 작업 표시줄에 보이기", "켜면 메모마다 작업 표시줄에 단추가 생기고 Alt+Tab으로도 고를 수 있어요.")
        self._check(v, "sound", "알림 소리")
        v.addStretch(1)

    def _note(self):
        v, o = self._page("메모"), self.ctl.option
        self._pick(v, "새 메모 색", "마지막에 고른 색으로 만들어요.", [(c[0], c[1]) for c in M.COLORS], self.cfg["color"], lambda x: o("color", x))
        self._pick(v, "새 메모 크기", "", SIZES, f"{self.cfg['w']}x{self.cfg['h']}",
                   lambda x: (o("w", int(x.split("x")[0])), o("h", int(x.split("x")[1]))))
        self._pick(v, "글자 크기", "", [(n, f"{n}px") for n in (13, 14, 15, 16, 18, 20, 22)], self.cfg["size"], lambda x: o("size", x))
        fonts = [f for f in QFontDatabase.families() if not f.startswith("@") and not QFontDatabase.isPrivateFamily(f)]
        self._pick(v, "글꼴", "이 PC에 설치된 글꼴이에요.", [("", "기본 글꼴"), *((f, f) for f in fonts)], self.cfg["font"], lambda x: o("font", x))
        self._pick(v, "잠긴 메모 다시 잠그기", "열어 둔 채 쓰지 않으면 저절로 잠가요.",
                   [(1, "1분 뒤"), (5, "5분 뒤"), (15, "15분 뒤"), (0, "숨기거나 끌 때만")], self.cfg["relock"], lambda x: o("relock", x))
        v.addStretch(1)

    def _data(self):
        v, c = self._page("데이터"), self.ctl
        s = QLabel("메모는 이 PC 안에만 암호화해서 보관해요. 서버로 보내지 않습니다.\n백업 파일은 웹 메모(통합 웹)에서도 열 수 있어요.")
        s.setObjectName("dim")
        s.setWordWrap(True)
        v.addWidget(s)
        row = QHBoxLayout()
        for t, fn, name in (("백업 파일 만들기", lambda: c.export(None, self), "main"), ("백업 파일 가져오기", lambda: c.import_file(None, self), "")):
            b = QPushButton(t)
            b.setObjectName(name)
            b.setAutoDefault(False)
            b.clicked.connect(lambda _=False, fn=fn: fn())
            row.addWidget(b)
        row.addStretch(1)
        v.addLayout(row)
        v.addWidget(QLabel("자동 백업 (최근 14개)"))
        self.backs = QListWidget()
        self.backs.setObjectName("rows")
        self.backs.setMinimumHeight(96)
        self.backs.setMaximumHeight(170)
        for b in c.store.backups():
            it = QListWidgetItem(f"{when_text(b['at'])}  ·  {b['count']}개" + (f"  ·  {b['why']}" if b["why"] else ""))
            it.setData(Qt.ItemDataRole.UserRole, b["path"])
            self.backs.addItem(it)
        if not self.backs.count():
            self.backs.addItem("아직 없어요. 하루에 한 번 저절로 남겨요.")
        v.addWidget(self.backs, 1)
        back = QPushButton("고른 백업으로 되돌리기")
        back.setAutoDefault(False)
        back.clicked.connect(self._restore)
        v.addWidget(back, 0, Qt.AlignmentFlag.AlignLeft)
        v.addWidget(QLabel("여러 PC의 메모 맞추기"))
        self.sync_say = QLabel("")
        self.sync_say.setObjectName("dim")
        self.sync_say.setWordWrap(True)
        v.addWidget(self.sync_say)
        row = QHBoxLayout()
        pick = QPushButton("폴더 고르기")
        pick.clicked.connect(self._folder)
        self.sync_off = QPushButton("그만 맞추기")
        self.sync_off.clicked.connect(lambda: (c.set_folder(""), self._sync_text()))
        for b in (pick, self.sync_off):
            b.setAutoDefault(False)
            row.addWidget(b)
        row.addStretch(1)
        v.addLayout(row)
        self._sync_text()

    def _sync_text(self):
        f = self.cfg["folder"]
        self.sync_off.setVisible(bool(f))
        self.sync_say.setText((f"맞추는 폴더: {f}\n{self.ctl.sync_say}" if f else
                               "클라우드 드라이브의 내 PC 폴더를 고르면, 같은 폴더를 고른 다른 PC와 메모가 같아져요.")
                              + "\n그 폴더의 파일은 암호화하지 않으니, 남이 보면 안 되는 메모는 비밀번호로 잠가 두세요.")

    def _folder(self):
        d = QFileDialog.getExistingDirectory(self, "메모를 맞출 폴더 고르기", self.cfg["folder"] or self.cfg.start_dir())
        if d:
            self.ctl.set_folder(d)
            self._sync_text()

    def _restore(self):
        it = self.backs.currentItem()
        path = it and it.data(Qt.ItemDataRole.UserRole)
        if not path:
            return bubble("되돌릴 백업을 목록에서 골라 주세요.")
        self.ctl.restore(self.ctl.store.read_backup(path), "이 백업", self)

    def _keys(self):
        v = self._page("단축키")
        v.setSpacing(6)
        s = QLabel("어떤 프로그램을 쓰는 중이어도 되는 단축키예요. 칸을 누르고 원하는 키를 함께 눌러 바꾸세요.")
        s.setObjectName("dim")
        s.setWordWrap(True)
        v.addWidget(s)
        self.hot = {}
        for k, t in HOTKEYS:
            e = QKeySequenceEdit(QKeySequence(self.cfg["hotkeys"].get(k, "")))
            if hasattr(e, "setMaximumSequenceLength"):
                e.setMaximumSequenceLength(1)
            if hasattr(e, "setClearButtonEnabled"):
                e.setClearButtonEnabled(True)
            e.setFixedWidth(170)
            e.editingFinished.connect(lambda k=k: self._hot(k))
            self.hot[k] = self._row(v, t, "", e)
        self.hot_say = QLabel("")
        self.hot_say.setStyleSheet("color: #DC2626;")
        self.hot_say.setWordWrap(True)
        v.addWidget(self.hot_say)
        head = QLabel("메모를 쓰는 중에")
        head.setStyleSheet("font-weight: 700;")
        v.addWidget(head)
        for k, t in KEYS:
            w = QLabel(k)
            w.setObjectName("dim")
            name = QLabel(t)
            name.setStyleSheet("font-size: 9pt;")
            row = QHBoxLayout()
            row.addWidget(name, 1)
            row.addWidget(w)
            v.addLayout(row)
        v.setSpacing(5)
        v.addStretch(1)

    def _hot(self, k):
        text = self.hot[k].keySequence().toString(QKeySequence.SequenceFormat.PortableText).split(", ")[0]
        if text and not parse_keys(text):
            self.hot_say.setText("Ctrl · Alt · Shift와 글자 · 숫자 · F키를 함께 눌러 주세요.")
            self.hot[k].setKeySequence(QKeySequence(self.cfg["hotkeys"].get(k, "")))
            return
        self.hot_say.setText("")
        self.ctl.option("hotkeys", {**self.cfg["hotkeys"], k: text})

    def _about(self):
        v, c = self._page("정보"), self.ctl
        row = QHBoxLayout()
        pic = QLabel()
        pic.setPixmap(app_icon().pixmap(QSize(52, 52)))
        name = QLabel(brand.APP_NAME)
        name.setObjectName("h")
        text = QVBoxLayout()
        text.setSpacing(0)
        text.addWidget(name)
        ver = QLabel(f"버전 {brand.APP_VERSION} · {brand.BRAND_NAME}")
        ver.setObjectName("dim")
        text.addWidget(ver)
        row.addWidget(pic)
        row.addSpacing(6)
        row.addLayout(text, 1)
        v.addLayout(row)
        for t, fn in c.about_links():
            b = QPushButton(t)
            b.setAutoDefault(False)
            b.clicked.connect(lambda _=False, fn=fn: fn())
            v.addWidget(b)
        v.addStretch(1)
        s = QLabel("새 버전은 저절로 받아 설치해요. 메모는 그대로 남습니다.\n쓰인 공개 소프트웨어의 라이선스는 설치 폴더의 licenses 안에 있어요.")
        s.setObjectName("dim")
        s.setWordWrap(True)
        v.addWidget(s)


def when_text(d):
    """12월 25일 오후 3:05"""
    return f"{d.month}월 {d.day}일 {'오전' if d.hour < 12 else '오후'} {(d.hour % 12) or 12}:{d.minute:02d}"


def alarm_text(a):
    return when_text(datetime.fromtimestamp(a["at"] / 1000)) + {"day": " · 매일", "week": " · 매주", "month": " · 매달"}.get(a["every"], "")


def stamp():
    return time.strftime("%Y-%m-%d_%H%M")
