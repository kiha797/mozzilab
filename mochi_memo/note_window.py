"""바탕화면에 붙는 메모 한 장. 테두리 없는 창이고 그림자 자리(EDGE)를 포함한다.
메모에 적힌 x · y · w · h 는 그림자를 뺀 종이의 자리다."""
from PySide6.QtCore import QEvent, QPointF, QRect, QRectF, QSize, Qt, QTimer
from PySide6.QtGui import QColor, QGuiApplication, QKeySequence, QPainter, QPainterPath, QPen, QShortcut
from PySide6.QtWidgets import QHBoxLayout, QLabel, QLineEdit, QPushButton, QToolButton, QVBoxLayout, QWidget

import model as M
import winext
from look import icon
from note_edit import NoteEdit

EDGE = 9
RADIUS = 11


class Title(QLineEdit):
    """제목 칸: 끌면 창이 움직이고, 가만히 누르면 고친다"""

    def __init__(self, win):
        super().__init__()
        self.win = win
        self.setMaxLength(200)
        self.setFocusPolicy(Qt.FocusPolicy.NoFocus)
        self._down = False

    def mousePressEvent(self, e):
        if self.hasFocus() or e.button() != Qt.MouseButton.LeftButton:
            return super().mousePressEvent(e)
        self._down = True
        self.win.drag_start(e.globalPosition(), "move")

    def mouseMoveEvent(self, e):
        if self._down:
            return self.win.drag_to(e.globalPosition(), e.modifiers())
        super().mouseMoveEvent(e)

    def mouseReleaseEvent(self, e):
        if not self._down:
            return super().mouseReleaseEvent(e)
        self._down = False
        if not self.win.drag_end() and not self.isReadOnly():
            self.setFocusPolicy(Qt.FocusPolicy.StrongFocus)
            self.setFocus(Qt.FocusReason.MouseFocusReason)
            self.setCursorPosition(self.cursorPositionAt(e.position().toPoint()))

    def mouseDoubleClickEvent(self, e):
        if e.button() == Qt.MouseButton.LeftButton:
            self._down = False
            self.clearFocus()
            self.win.toggle_fold()

    def focusOutEvent(self, e):
        super().focusOutEvent(e)
        self.setFocusPolicy(Qt.FocusPolicy.NoFocus)
        self.deselect()

    def keyPressEvent(self, e):
        if e.key() in (Qt.Key.Key_Return, Qt.Key.Key_Enter, Qt.Key.Key_Down) and self.win.edit:
            self.win.edit.setFocus()
            return
        super().keyPressEvent(e)


class NoteWindow(QWidget):
    def __init__(self, ctl, note):
        super().__init__(None)
        self.ctl, self.n = ctl, note
        self.edit = self.pw = None
        self._drag = None
        self._ring = 0
        self._hover = False
        self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground)
        self.setMouseTracking(True)
        self.setWindowFlags(self._flags())
        self.setMinimumSize(1, 1)
        root = QVBoxLayout(self)
        root.setContentsMargins(EDGE, EDGE, EDGE, EDGE)
        root.setSpacing(0)
        self.head = QWidget()
        self.head.setFixedHeight(M.HEAD)
        self.head.setCursor(Qt.CursorShape.SizeAllCursor)
        self.head_row = QHBoxLayout(self.head)
        self.head_row.setContentsMargins(5, 2, 5, 2)
        self.head_row.setSpacing(0)
        root.addWidget(self.head)
        self.body = QVBoxLayout()
        self.body.setContentsMargins(0, 0, 0, 0)
        root.addLayout(self.body, 1)
        self.foot = QWidget()
        self.foot.setFixedHeight(31)
        self.foot.setObjectName("foot")
        root.addWidget(self.foot)
        self.build()
        for keys, fn in (("Ctrl+N", lambda: ctl.create(self.n)), ("Ctrl+F", ctl.show_find), ("Ctrl+W", lambda: ctl.hide(self.n))):
            QShortcut(QKeySequence(keys), self, fn)
        self.place()

    # ---------- 만들기 ----------
    def _flags(self):
        f = Qt.WindowType.FramelessWindowHint | Qt.WindowType.NoDropShadowWindowHint
        f |= Qt.WindowType.Window if self.ctl.cfg["taskbar"] else Qt.WindowType.Tool
        return f | Qt.WindowType.WindowStaysOnTopHint if self.n["top"] else f

    def _btn(self, name, tip, fn, check=False):
        b = QToolButton()
        b.setToolTip(tip)
        b.setAccessibleName(tip)
        b.setProperty("ic", name)
        b.setCheckable(check)
        b.setAutoRaise(True)
        b.setCursor(Qt.CursorShape.PointingHandCursor)
        b.setFocusPolicy(Qt.FocusPolicy.NoFocus)
        b.clicked.connect(lambda *_: fn(b))
        return b

    @staticmethod
    def _wipe(lay):
        while lay.count():
            w = lay.takeAt(0).widget()
            if w:
                w.hide()
                w.deleteLater()

    def build(self):
        """메모를 잠그거나 열 때 안쪽을 다시 만든다"""
        n, c = self.n, self.ctl
        self._wipe(self.head_row)
        self._wipe(self.body)
        if self.foot.layout() is not None:
            self._wipe(self.foot.layout())
        shut = c.shut(n)
        self.edit = self.pw = None
        self.title = Title(self)
        self.title.setText(n["title"])
        self.title.setReadOnly(shut)
        self.title.textEdited.connect(self._title)
        self.tools = [self._btn("plus", "새 메모 (Ctrl+N)", lambda _: c.create(n))]
        self.head_row.addWidget(self.tools[0])
        self.head_row.addWidget(self.title, 1)
        self.bell = self._btn("bell", "", lambda _: c.alarm_box(n))
        self.head_row.addWidget(self.bell)
        if n["lock"] and not shut:
            self.head_row.addWidget(self._btn("open", "다시 잠그기", lambda _: c.relock(n)))
        self.pin = self._btn("pin", "항상 위에 두기", lambda _: self.toggle_top(), True)
        more = self._btn("more", "색 · 더 보기", lambda b: c.more_menu(n, b.mapToGlobal(b.rect().bottomLeft())))
        close = self._btn("x", "숨기기 (목록에는 남아요)", lambda _: c.hide(n))
        for b in (self.pin, more, close):
            self.head_row.addWidget(b)
        self.tools += [more, close]
        if shut:
            self._lock_box()
        else:
            self.edit = NoteEdit(n["images"])
            self.edit.load(n["body"])
            self.body.addWidget(self.edit)
            self.edit.edited.connect(self._edited)
            self.edit.state.connect(self._sync_tools)
            self.edit.pictures.connect(lambda l: c.add_pictures(n, l))
            self.edit.link.connect(c.link_menu)
            self.edit.picture_menu.connect(lambda at, pos: c.picture_menu(n, at, pos))
            self._foot()
        self.paint_look()

    def _foot(self):
        row = self.foot.layout()
        if row is None:
            row = QHBoxLayout(self.foot)
        row.setContentsMargins(5, 2, 5, 3)
        row.setSpacing(0)
        e, c = self.edit, self.ctl
        self.marks = {}

        def add(key, name, tip, fn, check=True):
            b = self._btn(name, tip, fn, check)
            if len(name) == 1:
                b.setProperty("ic", None)
                b.setText(name)
                f = b.font()
                f.setBold(key == "b" or name == "가")
                f.setItalic(key == "i")
                f.setUnderline(key == "u")
                f.setStrikeOut(key == "s")
                b.setProperty("face", key)
                b.setFont(f)
            self.marks[key] = b
            row.addWidget(b, 1)

        add("todo", "check", "체크 상자 (Ctrl+Shift+9)", lambda _: e.set_kind("todo"))
        add("dot", "dot", "글머리표 (Ctrl+Shift+8)", lambda _: e.set_kind("dot"))
        add("num", "num", "번호 (Ctrl+Shift+7)", lambda _: e.set_kind("num"))
        add("pic", "image", "사진 넣기", lambda _: c.pick_pictures(self.n), False)
        add("b", "B", "굵게 (Ctrl+B)", lambda _: e.style("b"))
        add("i", "I", "기울임 (Ctrl+I)", lambda _: e.style("i"))
        add("u", "U", "밑줄 (Ctrl+U)", lambda _: e.style("u"))
        add("s", "S", "취소선 (Ctrl+Shift+X)", lambda _: e.style("s"))
        add("z", "가", "글자 크기", lambda b: c.size_menu(e, b.mapToGlobal(b.rect().bottomLeft())), False)
        add("c", "ink", "글자색", lambda b: c.ink_menu(e, b.mapToGlobal(b.rect().bottomLeft())), False)
        add("undo", "undo", "되돌리기 (Ctrl+Z)", lambda _: e.undo(), False)
        add("redo", "redo", "다시 하기 (Ctrl+Y)", lambda _: e.redo(), False)

    def _lock_box(self):
        box = QWidget()
        v = QVBoxLayout(box)
        v.setContentsMargins(14, 4, 14, 8)
        v.setSpacing(6)
        v.addStretch(1)
        if self.n["h"] >= 170:
            pic = QLabel()
            pic.setPixmap(icon("lock", self._ink()).pixmap(QSize(26, 26)))
            v.addWidget(pic, 0, Qt.AlignmentFlag.AlignHCenter)
        row = QHBoxLayout()
        row.setSpacing(6)
        self.pw = QLineEdit()
        self.pw.setObjectName("pw")
        self.pw.setEchoMode(QLineEdit.EchoMode.Password)
        self.pw.setPlaceholderText("비밀번호")
        self.pw.setFixedHeight(32)
        self.pw.setMaximumWidth(200)
        go = QPushButton("열기")
        go.setFixedHeight(32)
        self.pw.returnPressed.connect(self._try_open)
        go.clicked.connect(self._try_open)
        row.addStretch(1)
        row.addWidget(self.pw, 8)
        row.addWidget(go)
        row.addStretch(1)
        v.addLayout(row)
        self.pw_say = QLabel("")
        self.pw_say.setAlignment(Qt.AlignmentFlag.AlignCenter)
        v.addWidget(self.pw_say)
        v.addStretch(1)
        self.body.addWidget(box)

    def _try_open(self):
        if self.pw and self.pw.text() and not self.ctl.unlock(self.n, self.pw.text()):
            self.pw_say.setText("비밀번호가 달라요.")
            self.pw.selectAll()

    # ---------- 모양 ----------
    def _ink(self):
        return "#F8FAFC" if M.color_of(self.n["color"])[3] else "#1F2937"

    def paint_look(self):
        n, ink = self.n, self._ink()
        back = M.color_of(n["color"])[2]
        soft = "rgba(255,255,255,46)" if ink != "#1F2937" else "rgba(15,23,42,26)"
        self.setStyleSheet(
            f"QToolButton {{ border: none; border-radius: 6px; padding: 0; background: transparent; color: {ink}; }}"
            f"QToolButton:hover, QToolButton:checked {{ background: {soft}; }}"
            f"QLineEdit {{ background: transparent; border: none; color: {ink}; font-weight: 700; padding: 0 4px; min-height: 0; }}"
            f"QLineEdit:focus {{ background: rgba(255,255,255,70); border-radius: 6px; }}"
            f"QLineEdit#pw {{ background: rgba(255,255,255,140); border: 1px solid rgba(127,127,127,130); border-radius: 8px;"
            f" padding: 0 9px; color: #0F172A; font-weight: 400; }}"
            f"QPushButton {{ background: rgba(255,255,255,170); border: 1px solid rgba(127,127,127,130); border-radius: 8px; padding: 0 12px;"
            f" color: #0F172A; font-weight: 600; }} QPushButton:hover {{ background: #FFFFFF; }}"
            f"QLabel {{ color: {ink}; }}"
            f"QScrollBar::handle:vertical {{ background: {soft}; }}")
        for b in self.findChildren(QToolButton):
            name = b.property("ic")
            b.setFixedHeight(27)
            if b.parent() is self.foot:
                b.setMinimumWidth(18)
            else:
                b.setFixedWidth(27)
            b.setIconSize(QSize(16, 16))
            if name:
                b.setIcon(icon(name, ink))
            face = b.property("face")
            if face:
                b.setStyleSheet("font-size: 9.5pt; font-weight: %d; font-style: %s; text-decoration: %s;" % (
                    800 if face in "bz" else 600, "italic" if face == "i" else "normal",
                    {"u": "underline", "s": "line-through"}.get(face, "none")))
        if self.edit:
            self.edit.look(ink, back, self.ctl.cfg["size"], self.ctl.cfg["font"])
            self._sync_tools()
        self.pin.setChecked(n["top"])
        self.bell.setVisible(bool(n["alarm"]))
        if n["alarm"]:
            self.bell.setToolTip("알림 " + self.ctl.when(n["alarm"]))
        self.setWindowTitle(M.label(n))
        self._show_tools()
        self.update()

    def _show_tools(self):
        """쓰지 않을 때는 단추를 숨겨 종이처럼 보이게"""
        on = self.isActiveWindow() or self._hover
        for b in self.tools:
            b.setVisible(on)
        self.pin.setVisible(on or self.n["top"])
        self.title.setPlaceholderText(M.label(self.n) if self.n["fold"] or self.ctl.shut(self.n) else "제목" if on else "")
        self.foot.setVisible(bool(self.edit) and self.isActiveWindow() and not self.n["fold"])

    def _sync_tools(self):
        if not self.edit or not self.foot.isVisible():
            return
        s, doc = self.edit.now(), self.edit.document()
        for k in ("b", "i", "u", "s"):
            self.marks[k].setChecked(bool(s.get(k)))
        for k in M.KINDS:
            self.marks[k].setChecked(s["t"] == k)
        self.marks["undo"].setEnabled(doc.isUndoAvailable())
        self.marks["redo"].setEnabled(doc.isRedoAvailable())

    def paintEvent(self, _):
        p = QPainter(self)
        p.setRenderHint(QPainter.RenderHint.Antialiasing)
        r = QRectF(self.rect()).adjusted(EDGE, EDGE, -EDGE, -EDGE)
        paper = QPainterPath()
        paper.addRoundedRect(r, RADIUS, RADIUS)
        out = QPainterPath()
        out.addRect(QRectF(self.rect()))
        p.save()
        p.setClipPath(out.subtracted(paper))
        p.setPen(Qt.PenStyle.NoPen)
        for i in range(1, EDGE):
            p.setBrush(QColor(15, 23, 42, 9 if self.isActiveWindow() else 6))
            p.drawRoundedRect(r.adjusted(-i, -i + 2, i, min(i + 1, EDGE)), RADIUS + i, RADIUS + i)
        p.restore()
        c = QColor(M.color_of(self.n["color"])[2])
        c.setAlphaF(self.n["alpha"] / 100)
        p.fillPath(paper, c)
        p.save()
        p.setClipRect(QRectF(r.x(), r.y(), r.width(), M.HEAD))
        p.fillPath(paper, QColor(127, 127, 127, 24))
        p.restore()
        if self.foot.isVisible():
            y = r.bottom() - self.foot.height()
            p.setPen(QPen(QColor(127, 127, 127, 60), 1))
            p.drawLine(QPointF(r.x() + 1, y), QPointF(r.right() - 1, y))
        if self._ring % 2:
            p.setPen(QPen(QColor("#4F5BFF"), 3))
            p.setBrush(Qt.BrushStyle.NoBrush)
            p.drawRoundedRect(r.adjusted(-1.5, -1.5, 1.5, 1.5), RADIUS + 1, RADIUS + 1)

    def ring(self):
        """알림이 울린 메모를 깜박여 눈에 띄게"""
        self._ring = 11

        def tick():
            self._ring -= 1
            self.update()
            if self._ring > 0:
                QTimer.singleShot(450, tick)
        tick()

    # ---------- 자리 · 크기 ----------
    def paper(self):
        n = self.n
        return QRect(n["x"], n["y"], n["w"], M.HEAD if n["fold"] else n["h"])

    def place(self):
        """적힌 자리에 놓는다. 모니터를 뺐거나 해상도가 바뀌어 화면 밖이면 가까운 화면 안으로 (적힌 자리는 그대로 둔다)"""
        r = self.paper()
        grip = QRect(r.x(), r.y(), r.width(), M.HEAD)
        if not any((s.availableGeometry() & grip).width() >= 60 and (s.availableGeometry() & grip).height() >= 16
                   for s in QGuiApplication.screens()):
            a = (QGuiApplication.screenAt(r.center()) or QGuiApplication.primaryScreen()).availableGeometry()
            r.moveTo(max(a.left(), min(r.x(), a.right() - r.width())), max(a.top(), min(r.y(), a.bottom() - r.height())))
        show = not self.n["fold"]
        for i in range(self.body.count()):
            w = self.body.itemAt(i).widget()
            if w:
                w.setVisible(show)
        self._show_tools()
        self.setGeometry(r.adjusted(-EDGE, -EDGE, EDGE, EDGE))
        self.update()

    def toggle_fold(self):
        self.n["fold"] = not self.n["fold"]
        self.place()
        self.ctl.touch(self.n)

    def toggle_top(self):
        self.n["top"] = not self.n["top"]
        self.pin.setChecked(self.n["top"])
        winext.set_topmost(self, self.n["top"])
        self.ctl.touch(self.n)

    def fit(self):
        """글이 모두 보이는 높이로"""
        if not self.edit:
            return
        self.n["fold"] = False
        self.place()
        a = self.screen().availableGeometry()
        need = int(self.edit.full_height()) + M.HEAD + self.foot.height() + 4
        self.n["h"] = max(96, min(need, a.height() - 24))
        self.n["y"] = max(a.top(), min(self.n["y"], a.bottom() - self.n["h"]))
        self.place()
        self.ctl.touch(self.n)

    # ---------- 끌기 ----------
    def _zone(self, pos):
        """창 가장자리의 어느 쪽인지: l r t b 를 이은 글"""
        r = self.rect()
        near = EDGE + 2
        z = "l" if pos.x() < near else "r" if pos.x() > r.width() - near else ""
        if not self.n["fold"]:
            z += "t" if pos.y() < near else "b" if pos.y() > r.height() - near else ""
            far = 20
            if z in ("r", "b") and pos.x() > r.width() - far and pos.y() > r.height() - far:
                z = "rb"
        return z

    def drag_start(self, gpos, zone):
        g = self.geometry().adjusted(EDGE, EDGE, -EDGE, -EDGE)
        self._drag = {"zone": zone, "at": gpos, "x": g.x(), "y": g.y(), "w": self.n["w"], "h": self.n["h"], "on": False,
                      "others": self.ctl.boxes(self.n)}

    def drag_to(self, gpos, mods):
        d = self._drag
        if not d:
            return
        dx, dy = gpos.x() - d["at"].x(), gpos.y() - d["at"].y()
        if not d["on"] and abs(dx) + abs(dy) < 5:
            return
        d["on"] = True
        n = self.n
        magnet = self.ctl.cfg["magnet"] and not mods & Qt.KeyboardModifier.AltModifier
        scr = (QGuiApplication.screenAt(gpos.toPoint()) or self.screen()).availableGeometry()
        area = (scr.x(), scr.y(), scr.width(), scr.height())
        if d["zone"] == "move":
            x, y = d["x"] + dx, d["y"] + dy
            if magnet:
                x, y = M.snap((x, y, n["w"], self.paper().height()), d["others"], area)
            n["x"], n["y"] = int(round(x)), int(round(y))
        else:
            z, o = d["zone"], d["others"]
            left, top, right, bottom = d["x"], d["y"], d["x"] + d["w"], d["y"] + d["h"]

            def near(v, lines):
                hit = min(lines, key=lambda k: abs(k - v), default=v) if magnet else v
                return hit if abs(hit - v) < 9 else v
            if "r" in z:
                right = max(left + 160, near(right + dx, [area[0] + area[2], *(b[0] + b[2] for b in o), *(b[0] - 8 for b in o)]))
            if "l" in z:
                left = min(right - 160, near(left + dx, [area[0], *(b[0] for b in o), *(b[0] + b[2] + 8 for b in o)]))
            if "b" in z:
                bottom = max(top + 96, near(bottom + dy, [area[1] + area[3], *(b[1] + b[3] for b in o), *(b[1] - 8 for b in o)]))
            if "t" in z:
                top = min(bottom - 96, near(top + dy, [area[1], *(b[1] for b in o), *(b[1] + b[3] + 8 for b in o)]))
            n["x"], n["y"], n["w"] = int(left), int(top), int(right - left)
            if not n["fold"]:
                n["h"] = int(bottom - top)
        self.setGeometry(self.paper().adjusted(-EDGE, -EDGE, EDGE, EDGE))

    def drag_end(self):
        d, self._drag = self._drag, None
        moved = bool(d and d["on"])
        if moved:
            self.ctl.touch(self.n)
        return moved

    def mousePressEvent(self, e):
        if e.button() == Qt.MouseButton.LeftButton:
            pos = e.position()
            zone = self._zone(pos)
            if zone or pos.y() < EDGE + M.HEAD:
                self.drag_start(e.globalPosition(), zone or "move")

    def mouseMoveEvent(self, e):
        if self._drag:
            return self.drag_to(e.globalPosition(), e.modifiers())
        z, C = self._zone(e.position()), Qt.CursorShape
        self.setCursor({"l": C.SizeHorCursor, "r": C.SizeHorCursor, "t": C.SizeVerCursor, "b": C.SizeVerCursor, "lt": C.SizeFDiagCursor,
                        "rb": C.SizeFDiagCursor, "rt": C.SizeBDiagCursor, "lb": C.SizeBDiagCursor}.get(z, C.ArrowCursor))

    def mouseReleaseEvent(self, _):
        self.drag_end()

    def mouseDoubleClickEvent(self, e):
        if e.button() == Qt.MouseButton.LeftButton and EDGE < e.position().y() < EDGE + M.HEAD:
            self._drag = None
            self.toggle_fold()

    # ---------- 바뀜 ----------
    def _title(self, t):
        self.n["title"] = t
        self.setWindowTitle(M.label(self.n))
        self.ctl.touch(self.n, True)

    def _edited(self):
        self.n["body"] = self.edit.body()
        self.setWindowTitle(M.label(self.n))
        self.ctl.touch(self.n, True)
        self._sync_tools()

    def focus_text(self):
        if self.edit:
            self.edit.setFocus()
            self.edit.moveCursor(self.edit.textCursor().MoveOperation.End)
        elif self.pw:
            self.pw.setFocus()

    def changeEvent(self, e):
        if e.type() == QEvent.Type.ActivationChange and hasattr(self, "pin"):
            self._show_tools()
            self._sync_tools()
            self.update()
            if self.isActiveWindow():
                self.ctl.focused(self.n)
        super().changeEvent(e)

    def enterEvent(self, e):
        self._hover = True
        self._show_tools()
        super().enterEvent(e)

    def leaveEvent(self, e):
        self._hover = False
        self._show_tools()
        super().leaveEvent(e)

    def closeEvent(self, e):
        """Alt+F4: 지우지 않고 숨긴다"""
        if not self.ctl.leaving and self.n["show"]:
            e.ignore()
            QTimer.singleShot(0, lambda: self.ctl.hide(self.n))
            return
        super().closeEvent(e)
