"""메모 글 편집기 (QTextEdit). 줄 모양(체크 상자 · 글머리표 · 번호)은 문단 속성으로 기억하고 표시는 직접 그린다.
저장 형식은 model.py 의 body 와 같다."""
import base64
import json
import re

from PySide6.QtCore import QBuffer, QByteArray, QIODevice, QMimeData, QPointF, QRectF, QSizeF, Qt, Signal
from PySide6.QtGui import (QColor, QFont, QFontMetricsF, QImage, QPainter, QPen, QPyTextObject, QSyntaxHighlighter,
                           QTextBlockFormat, QTextCharFormat, QTextCursor, QTextFormat)
from PySide6.QtWidgets import QApplication, QTextEdit

import model as M

P_KIND = QTextFormat.Property.UserProperty.value + 1      # 문단: 줄 모양
P_ON = P_KIND + 1                                         # 문단: 체크했는지
P_PIC = P_KIND + 2                                        # 사진: 번호
P_WIDTH = P_KIND + 3                                      # 사진: 폭 %
PIC = QTextFormat.ObjectTypes.UserObject.value + 1
ADJUST = QTextFormat.Property.FontSizeAdjustment.value
INK = QTextFormat.Property.ForegroundBrush.value
OBJ = "\ufffc"
INDENT = 26
SIZES = {"s": -1, "l": 1, "x": 2}
MIME = "application/x-mozzimemo"
URL = re.compile(r"\bhttps?://[^\s<>\"'`]+|\bwww\.[^\s<>\"'`]+\.[^\s<>\"'`]+", re.A)
TAIL = ".,)]}!?;:'\""
AUTO = [(re.compile(r"^[-*•]$"), "dot", False), (re.compile(r"^\[ ?\]$"), "todo", False),
        (re.compile(r"^\[[xX]\]$"), "todo", True), (re.compile(r"^1[.)]$"), "num", False)]


def u16(s):
    """Qt 가 세는 글자 수 (그림 글자는 두 칸)"""
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def part(text, start, n):
    return text.encode("utf-16-le", "surrogatepass")[start * 2:(start + n) * 2].decode("utf-16-le", "replace")


def image_from_url(data_url):
    img = QImage()
    img.loadFromData(QByteArray(base64.b64decode(data_url.split(",", 1)[1])))
    return img


def image_to_url(img, limit=1600):
    """긴 쪽 1600 까지 줄여서 그림 자료로. 작은 그림은 PNG, 사진은 WebP(안 되면 JPG)"""
    if max(img.width(), img.height()) > limit:
        img = img.scaled(limit, limit, Qt.AspectRatioMode.KeepAspectRatio, Qt.TransformationMode.SmoothTransformation)

    def enc(fmt, q):
        ba = QByteArray()
        buf = QBuffer(ba)
        buf.open(QIODevice.OpenModeFlag.WriteOnly)
        return bytes(ba.data()) if img.save(buf, fmt, q) else b""

    kind, data = "png", enc("PNG", -1)
    if len(data) > 300_000 or not data:
        for k, f in (("webp", "WEBP"), ("jpeg", "JPG")):
            d = enc(f, 86)
            if d:
                kind, data = k, d
                break
    return f"data:image/{kind};base64," + base64.b64encode(data).decode("ascii") if data else None


class Picture(QPyTextObject):
    """글 사이에 들어가는 사진. 폭은 메모 폭의 % 라서 메모 크기를 바꾸면 함께 바뀐다"""

    def __init__(self, edit):
        super().__init__(edit)
        self.edit = edit

    def intrinsicSize(self, doc, pos, fmt):
        img = self.edit.image(fmt.property(P_PIC))
        room = max(40.0, doc.textWidth() - doc.documentMargin() * 2 - 2)
        w = room * (fmt.property(P_WIDTH) or 100) / 100
        return QSizeF(w, 60) if img.isNull() else QSizeF(w, w * img.height() / max(1, img.width()) + 4)

    def drawObject(self, p, rect, doc, pos, fmt):
        img = self.edit.image(fmt.property(P_PIC))
        r = QRectF(rect).adjusted(0, 2, 0, -2)
        p.save()
        p.setRenderHint(QPainter.RenderHint.SmoothPixmapTransform)
        if img.isNull():
            p.setPen(QColor("#94A3B8"))
            p.drawRect(r)
            p.drawText(r, Qt.AlignmentFlag.AlignCenter, "사진을 읽지 못했어요")
        else:
            p.drawImage(r, img)
        p.restore()


class Dress(QSyntaxHighlighter):
    """끝낸 일의 취소선과 인터넷 주소 밑줄 (글의 모양 자체는 바꾸지 않는다)"""

    def __init__(self, doc, edit):
        super().__init__(doc)
        self.edit = edit

    def highlightBlock(self, text):
        on = bool(self.currentBlock().blockFormat().property(P_ON))
        soft = QColor(self.edit.ink)
        soft.setAlpha(140)
        if on:
            f = QTextCharFormat()
            f.setFontStrikeOut(True)
            f.setForeground(soft)
            self.setFormat(0, u16(text), f)
        for m in URL.finditer(text):
            f = QTextCharFormat()
            f.setFontUnderline(True)
            if on:
                f.setFontStrikeOut(True)
                f.setForeground(soft)
            self.setFormat(u16(text[:m.start()]), u16(m.group().rstrip(TAIL)), f)


class NoteEdit(QTextEdit):
    edited = Signal()
    state = Signal()                       # 커서 자리 모양이 바뀜 (도구 단추 맞추기)
    pictures = Signal(list)                # 넣을 사진 [QImage]
    link = Signal(str, object, bool)       # 주소, 화면 자리, Ctrl 을 눌렀는지
    picture_menu = Signal(int, object)     # 글자 자리, 화면 자리

    def __init__(self, images):
        super().__init__()
        self.images = images               # {번호: data 주소}. 메모와 같은 사전을 함께 쓴다
        self._cache = {}
        self.ink = "#1F2937"
        self.back = "#FFF3B0"
        self._last = None
        self._loading = False
        self._drag = None
        self.setFrameShape(QTextEdit.Shape.NoFrame)
        self.setAcceptRichText(False)
        self.setTabChangesFocus(False)
        self.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        self.setTabStopDistance(32)
        self.viewport().setAutoFillBackground(False)
        self.viewport().setMouseTracking(True)
        self.setPlaceholderText("여기에 적어 주세요")
        doc = self.document()
        doc.setDocumentMargin(10)
        self._pic = Picture(self)
        doc.documentLayout().registerHandler(PIC, self._pic)
        self.dress = Dress(doc, self)
        self.textChanged.connect(self._changed)
        self.cursorPositionChanged.connect(lambda: self.state.emit())
        self.currentCharFormatChanged.connect(lambda _: self.state.emit())

    # ---------- 모양 ----------
    def look(self, ink, back, size, family):
        self.ink, self.back = ink, back
        fam = (family or "Malgun Gothic").replace("'", "")
        self.setStyleSheet(f"QTextEdit {{ background: transparent; border: none; color: {ink}; "
                           f"font-family: '{fam}', 'Malgun Gothic'; font-size: {size * 0.75:.2f}pt; "
                           f"selection-background-color: rgba(79,91,255,110); selection-color: {ink}; }}")
        c = QColor(ink)
        c.setAlpha(110)
        pal = self.palette()
        pal.setColor(pal.ColorRole.PlaceholderText, c)
        self.setPalette(pal)
        self._quiet(self.dress.rehighlight)

    def _quiet(self, fn):
        was, self._loading = self._loading, True
        try:
            fn()
        finally:
            self._loading = was

    def image(self, pid):
        if pid not in self._cache:
            src = self.images.get(pid)
            self._cache[pid] = image_from_url(src) if src else QImage()
        return self._cache[pid]

    @staticmethod
    def _block(t="p", on=False):
        f = QTextBlockFormat()
        if t != "img":                      # 사진 줄은 늘리지 않는다 (사진 높이에도 곱해져 빈 공간이 생김)
            f.setLineHeight(128, QTextBlockFormat.LineHeightTypes.ProportionalHeight.value)
        if t in M.KINDS:
            f.setProperty(P_KIND, t)
            f.setLeftMargin(INDENT)
            if on:
                f.setProperty(P_ON, True)
        return f

    @staticmethod
    def _chars(y):
        f = QTextCharFormat()
        if y.get("b"):
            f.setFontWeight(QFont.Weight.Bold)
        if y.get("i"):
            f.setFontItalic(True)
        if y.get("u"):
            f.setFontUnderline(True)
        if y.get("s"):
            f.setFontStrikeOut(True)
        if y.get("c"):
            f.setForeground(QColor(y["c"]))
        if y.get("z"):
            f.setProperty(ADJUST, SIZES[y["z"]])
        return f

    @staticmethod
    def _style(f):
        y = {}
        if f.fontWeight() >= 600:
            y["b"] = 1
        if f.fontItalic():
            y["i"] = 1
        if f.fontUnderline():
            y["u"] = 1
        if f.fontStrikeOut():
            y["s"] = 1
        if f.hasProperty(INK):
            y["c"] = f.foreground().color().name().upper()
        z = {-1: "s", 1: "l", 2: "x"}.get(f.property(ADJUST) if f.hasProperty(ADJUST) else 0)
        if z:
            y["z"] = z
        return y

    # ---------- 자료 ↔ 화면 ----------
    def load(self, body):
        def go():
            self._cache.clear()
            doc = self.document()
            doc.setUndoRedoEnabled(False)
            self.clear()
            self._write(QTextCursor(doc), body, first=True)
            doc.setUndoRedoEnabled(True)
            self.moveCursor(QTextCursor.MoveOperation.Start)
        self._quiet(go)
        self._last = self.read()

    def _write(self, cur, body, first):
        for i, b in enumerate(body):
            bf = self._block(b["t"], bool(b.get("on")))
            if i or not first:
                cur.insertBlock(bf, QTextCharFormat())
            else:
                cur.setBlockFormat(bf)
                cur.setBlockCharFormat(QTextCharFormat())
            if b["t"] == "img":
                f = QTextCharFormat()
                f.setObjectType(PIC)
                f.setProperty(P_PIC, b["id"])
                f.setProperty(P_WIDTH, b["w"])
                cur.insertText(OBJ, f)
            for s, y in b.get("r", []):
                cur.insertText(s, self._chars(y))

    def _rows(self, block, a=0, b=None):
        """문단 하나 → 저장할 줄들 (글과 사진이 섞여 있으면 나뉜다)"""
        text, bf = block.text(), block.blockFormat()
        end = u16(text) if b is None else b
        t, rows, runs = bf.property(P_KIND) or "p", [], []

        def flush():
            r = {"t": t, "r": M.join_runs(runs)}
            if t == "todo" and bf.property(P_ON):
                r["on"] = 1
            rows.append(r)
            runs.clear()

        for fr in block.textFormats():
            s, e = max(a, fr.start), min(end, fr.start + fr.length)
            if e <= s:
                continue
            if fr.format.objectType() == PIC:
                if runs:
                    flush()
                rows.append({"t": "img", "id": fr.format.property(P_PIC), "w": int(fr.format.property(P_WIDTH) or 100)})
            else:
                piece = part(text, s, e - s).replace("\u2028", " ").replace("\u00a0", " ")
                if piece:
                    runs.append([piece, self._style(fr.format)])
        if runs or not rows:
            flush()
        return rows

    def read(self):
        out, b = [], self.document().begin()
        while b.isValid():
            out += self._rows(b)
            b = b.next()
        return out or M.empty()

    def read_selection(self):
        cur = self.textCursor()
        a, z = cur.selectionStart(), cur.selectionEnd()
        out, b = [], self.document().findBlock(a)
        while b.isValid() and b.position() <= z:
            out += self._rows(b, max(0, a - b.position()), min(u16(b.text()), z - b.position()))
            b = b.next()
        if len(out) == 1 and out[0]["t"] != "img":
            out[0] = {"t": "p", "r": out[0]["r"]}
        return out

    def insert_rows(self, rows):
        cur = self.textCursor()
        cur.beginEditBlock()
        cur.removeSelectedText()
        kind = cur.block().blockFormat().property(P_KIND)
        if kind and all(b["t"] == "p" for b in rows):            # 체크 상자 줄에 여러 줄을 붙이면 줄마다 체크 상자
            rows = [rows[0], *({**b, "t": kind} for b in rows[1:])]
        blank = not cur.block().text()
        if rows[0]["t"] == "p" and (not blank or len(rows) == 1 or kind):
            for s, y in rows[0]["r"]:
                cur.insertText(s, self._chars(y))
            self._write(cur, rows[1:], first=False)
        else:
            self._write(cur, rows, first=blank)
        if rows[-1]["t"] == "img":
            cur.insertBlock(self._block(), QTextCharFormat())
        cur.endEditBlock()
        self.setTextCursor(cur)
        self.ensureCursorVisible()

    def add_pictures(self, pairs):
        """[(번호, data 주소)]"""
        self.images.update(pairs)
        self.insert_rows([{"t": "img", "id": pid, "w": 100} for pid, _ in pairs])

    def _changed(self):
        if self._loading:
            return
        body = self.read()
        if body != self._last:
            self._last = body
            self.edited.emit()

    def body(self):
        return self._last if self._last is not None else self.read()

    # ---------- 꾸미기 ----------
    def _blocks(self, cur):
        b, end, out = self.document().findBlock(cur.selectionStart()), cur.selectionEnd(), []
        while b.isValid() and b.position() <= end:
            out.append(b)
            b = b.next()
        return out

    def set_kind(self, t):
        cur = self.textCursor()
        rows = [b for b in self._blocks(cur) if OBJ not in b.text()]
        off = all((b.blockFormat().property(P_KIND) or "p") == t for b in rows)
        cur.beginEditBlock()
        for b in rows:
            on = bool(b.blockFormat().property(P_ON)) and t == "todo"
            QTextCursor(b).setBlockFormat(self._block("p" if off else t, on))
        cur.endEditBlock()
        self._quiet(self.dress.rehighlight)
        self.viewport().update()
        self.state.emit()

    def toggle_check(self, block=None):
        b = block or self.textCursor().block()
        if b.blockFormat().property(P_KIND) == "todo":
            QTextCursor(b).setBlockFormat(self._block("todo", not b.blockFormat().property(P_ON)))
            self._quiet(lambda: self.dress.rehighlightBlock(b))
            self.viewport().update()

    def style(self, key, value=None):
        """key: b i u s(누를 때마다 켜고 끔) · c 글자색 · z 크기 (빈 값이면 원래대로)"""
        cur = self.textCursor()
        if not cur.hasSelection():
            y = self._style(self.currentCharFormat())
            self._flip(y, key, value, not y.get(key))
            self.setCurrentCharFormat(self._chars(y))
            return self.setFocus()
        spans = []
        for b in self._blocks(cur):
            for fr in b.textFormats():
                s = max(cur.selectionStart(), b.position() + fr.start)
                e = min(cur.selectionEnd(), b.position() + fr.start + fr.length)
                if e > s and fr.format.objectType() != PIC:
                    spans.append((s, e, self._style(fr.format)))
        on = not all(y.get(key) for _, _, y in spans)
        edit = QTextCursor(self.document())
        edit.beginEditBlock()
        for s, e, y in spans:
            self._flip(y, key, value, on)
            edit.setPosition(s)
            edit.setPosition(e, QTextCursor.MoveMode.KeepAnchor)
            edit.setCharFormat(self._chars(y))
        edit.endEditBlock()
        self.state.emit()

    @staticmethod
    def _flip(y, key, value, on):
        v = (1 if on else None) if key in "bius" else value
        if v:
            y[key] = v
        else:
            y.pop(key, None)

    def now(self):
        kind = self.textCursor().block().blockFormat().property(P_KIND) or "p"
        return {**self._style(self.currentCharFormat()), "t": kind}

    # ---------- 키보드 ----------
    def keyPressEvent(self, e):
        K, mod, key = Qt.Key, e.modifiers(), e.key()
        ctrl = bool(mod & Qt.KeyboardModifier.ControlModifier)
        shift = bool(mod & Qt.KeyboardModifier.ShiftModifier)
        cur = self.textCursor()
        block = cur.block()
        kind = block.blockFormat().property(P_KIND)
        if ctrl and not shift and key in (K.Key_B, K.Key_I, K.Key_U):
            return self.style({K.Key_B: "b", K.Key_I: "i", K.Key_U: "u"}[key])
        if ctrl and shift and key == K.Key_X:
            return self.style("s")
        if ctrl and shift:
            t = {K.Key_7: "num", K.Key_8: "dot", K.Key_9: "todo", K.Key_Ampersand: "num", K.Key_Asterisk: "dot",
                 K.Key_ParenLeft: "todo"}.get(key)
            if t:
                return self.set_kind(t)
        if key in (K.Key_Return, K.Key_Enter):
            if ctrl:
                return self.toggle_check()
            if kind and not block.text() and not cur.hasSelection():
                return self._plain(block)
            cur.beginEditBlock()
            cur.removeSelectedText()
            bf = cur.block().blockFormat()
            kind, on, start = bf.property(P_KIND) or "p", bool(bf.property(P_ON)), cur.positionInBlock() == 0
            if on and start:                                   # 줄 맨 앞에서 나누면 체크는 글을 따라간다
                cur.setBlockFormat(self._block(kind))
            cur.insertBlock(self._block(kind, on and start))
            for b in (cur.block(), cur.block().previous()):
                if OBJ in b.text():
                    QTextCursor(b).setBlockFormat(self._block("img"))
            cur.endEditBlock()
            self.setTextCursor(cur)
            return self.ensureCursorVisible()
        if key == K.Key_Backspace and kind and not cur.hasSelection() and cur.positionInBlock() == 0:
            return self._plain(block)
        if key == K.Key_Space and not ctrl and not kind and not cur.hasSelection():
            head = part(block.text(), 0, cur.positionInBlock())
            hit = next((a for a in AUTO if a[0].match(head)), None)
            if hit:
                cur.beginEditBlock()
                cur.movePosition(QTextCursor.MoveOperation.StartOfBlock, QTextCursor.MoveMode.KeepAnchor)
                cur.removeSelectedText()
                cur.setBlockFormat(self._block(hit[1], hit[2]))
                cur.endEditBlock()
                self.setTextCursor(cur)
                self.viewport().update()
                return self.state.emit()
        super().keyPressEvent(e)

    def _plain(self, block):
        QTextCursor(block).setBlockFormat(self._block())
        self._quiet(lambda: self.dress.rehighlightBlock(block))
        self.viewport().update()
        self.state.emit()

    # ---------- 복사 · 붙여 넣기 ----------
    def createMimeDataFromSelection(self):
        rows, m = self.read_selection(), QMimeData()
        one = len(rows) == 1 and rows[0]["t"] != "img"
        m.setText(M.line_text(rows[0]) if one else "\r\n".join(M.lines_text(rows)))
        m.setHtml(self.textCursor().selection().toHtml())
        m.setData(MIME, QByteArray(json.dumps(rows, ensure_ascii=False).encode("utf-8")))
        return m

    def canInsertFromMimeData(self, m):
        return m.hasText() or m.hasImage() or m.hasUrls() or m.hasFormat(MIME)

    def insertFromMimeData(self, m):
        if m.hasFormat(MIME):
            try:
                rows = M.clean_body(json.loads(bytes(m.data(MIME).data()).decode("utf-8")))
                return self.insert_rows([b for b in rows if b["t"] != "img" or b["id"] in self.images] or M.empty())
            except ValueError:
                pass
        files = [u.toLocalFile() for u in m.urls() if u.isLocalFile()] if m.hasUrls() else []
        if files:
            return self.pictures.emit([i for i in map(QImage, files) if not i.isNull()])
        if m.hasText() and m.text():
            return self.insert_rows(text_rows(m.text()))
        if m.hasImage():
            img = m.imageData()
            img = img.toImage() if hasattr(img, "toImage") else QImage(img)
            if not img.isNull():
                self.pictures.emit([img])

    # ---------- 사진 ----------
    def _shift(self):
        return QPointF(-self.horizontalScrollBar().value(), -self.verticalScrollBar().value())

    def picture_at(self, pos):
        """마우스 자리의 사진 → (글자 자리, 화면 안 네모)"""
        b = self.cursorForPosition(pos.toPoint()).block()
        for fr in b.textFormats():
            if fr.format.objectType() == PIC:
                at = b.position() + fr.start
                r = self.picture_rect(at)
                if r and r.contains(pos):
                    return at, r
        return None

    def picture_rect(self, at):
        b = self.document().findBlock(at)
        lay = b.layout()
        line = lay.lineForTextPosition(at - b.position())
        if not line.isValid():
            return None
        x = line.cursorToX(at - b.position())
        x = x[0] if isinstance(x, tuple) else x
        size = self._pic.intrinsicSize(self.document(), at, self.format_at(at))
        return QRectF(lay.position() + self._shift() + QPointF(x, line.y() + line.ascent() - size.height()), size)

    def format_at(self, at):
        c = QTextCursor(self.document())
        c.setPosition(at + 1)
        return c.charFormat()

    def _pick(self, at):
        c = QTextCursor(self.document())
        c.setPosition(at)
        c.setPosition(at + 1, QTextCursor.MoveMode.KeepAnchor)
        return c

    def set_picture_width(self, at, w):
        f = self.format_at(at)
        f.setProperty(P_WIDTH, int(max(10, min(100, w))))
        self._pick(at).setCharFormat(f)

    def remove_picture(self, at):
        c = self._pick(at)
        c.beginEditBlock()
        c.removeSelectedText()
        if not c.block().text() and c.block().next().isValid():
            c.deleteChar()
        c.endEditBlock()

    # ---------- 마우스 ----------
    def _check_at(self, pos):
        b = self.cursorForPosition(pos.toPoint()).block()
        if b.blockFormat().property(P_KIND) != "todo" or not b.layout().lineCount():
            return None
        top = b.layout().position().y() + self._shift().y()
        left = self.document().documentMargin()
        tall = b.layout().lineAt(0).height() + 6
        return b if left - 4 <= pos.x() < left + INDENT - 2 and top <= pos.y() <= top + tall else None

    @staticmethod
    def _corner(pos, r):
        return pos.x() > r.right() - 18 and pos.y() > r.bottom() - 18

    def mousePressEvent(self, e):
        self._drag = None
        if e.button() == Qt.MouseButton.LeftButton:
            pos = e.position()
            b = self._check_at(pos)
            if b:
                self.toggle_check(b)
                self._drag = ("check",)
                return
            hit = self.picture_at(pos)
            if hit:
                at, r = hit
                self._drag = ("size", at, pos.x(), r.width()) if self._corner(pos, r) else ("pic", at)
                return
        super().mousePressEvent(e)

    def mouseMoveEvent(self, e):
        pos = e.position()
        if self._drag:
            if self._drag[0] == "size":
                room = max(40.0, self.document().textWidth() - self.document().documentMargin() * 2 - 2)
                self.set_picture_width(self._drag[1], (self._drag[3] + pos.x() - self._drag[2]) / room * 100)
            return
        if e.buttons() == Qt.MouseButton.NoButton:
            C, hit = Qt.CursorShape, self.picture_at(pos)
            if hit:
                shape = C.SizeFDiagCursor if self._corner(pos, hit[1]) else C.PointingHandCursor
            else:
                shape = C.PointingHandCursor if self._check_at(pos) or self.url_at(pos) else C.IBeamCursor
            self.viewport().setCursor(shape)
        super().mouseMoveEvent(e)

    def mouseReleaseEvent(self, e):
        d, self._drag = self._drag, None
        if d:
            if d[0] == "pic":
                self.picture_menu.emit(d[1], e.globalPosition().toPoint())
            return
        super().mouseReleaseEvent(e)
        if e.button() == Qt.MouseButton.LeftButton and not self.textCursor().hasSelection():
            url = self.url_at(e.position())
            if url:
                self.link.emit(url, e.globalPosition().toPoint(), bool(e.modifiers() & Qt.KeyboardModifier.ControlModifier))

    def url_at(self, pos):
        at = self.document().documentLayout().hitTest(pos - self._shift(), Qt.HitTestAccuracy.ExactHit)
        if at < 0:
            return None
        b = self.document().findBlock(at)
        text, k = b.text(), at - b.position()
        for m in URL.finditer(text):
            u, a = m.group().rstrip(TAIL), u16(text[:m.start()])
            if a <= k <= a + u16(u):
                return u if u.lower().startswith("http") else "https://" + u
        return None

    # ---------- 줄 앞 표시 그리기 ----------
    def paintEvent(self, e):
        super().paintEvent(e)
        p = QPainter(self.viewport())
        p.setRenderHint(QPainter.RenderHint.Antialiasing)
        off, doc = self._shift(), self.document()
        font = QFont(doc.defaultFont())
        half = QFontMetricsF(font).capHeight() / 2
        left, bottom, n = doc.documentMargin() + off.x(), self.viewport().height(), 0
        b = doc.begin()
        while b.isValid():
            kind = b.blockFormat().property(P_KIND)
            n = n + 1 if kind == "num" else 0
            lay = b.layout()
            top = lay.position().y() + off.y()
            if top > bottom:
                break
            if kind and lay.lineCount() and top + 60 > 0:
                line = lay.lineAt(0)
                base = top + line.y() + line.ascent()
                self._mark(p, kind, bool(b.blockFormat().property(P_ON)), n, left, base, base - half, font)
            b = b.next()
        p.end()

    def _mark(self, p, kind, on, n, x, base, mid, font):
        ink = QColor(self.ink)
        if kind == "dot":
            p.setPen(Qt.PenStyle.NoPen)
            p.setBrush(ink)
            p.drawEllipse(QPointF(x + 12, mid), 2.6, 2.6)
        elif kind == "num":
            p.setPen(ink)
            p.setFont(font)
            s = f"{n}."
            p.drawText(QPointF(x + 21 - QFontMetricsF(font).horizontalAdvance(s), base), s)
        else:
            r = QRectF(x + 2.5, mid - 7.5, 15, 15)
            ink.setAlpha(150)
            p.setPen(QPen(Qt.PenStyle.NoPen) if on else QPen(ink, 1.6))
            p.setBrush(ink if on else QColor(0, 0, 0, 0))
            p.drawRoundedRect(r, 4, 4)
            if on:
                p.setPen(QPen(QColor(self.back), 2, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap, Qt.PenJoinStyle.RoundJoin))
                p.setBrush(QColor(0, 0, 0, 0))
                o = r.topLeft()
                p.drawPolyline([o + QPointF(3.6, 7.8), o + QPointF(6.5, 10.6), o + QPointF(11.5, 4.8)])

    def full_height(self):
        """글이 모두 보이는 높이"""
        return self.document().size().height() + 4


def text_rows(t):
    rows = []
    for line in t.replace("\r\n", "\n").replace("\r", "\n").rstrip("\n").split("\n"):
        m = re.match(r"^\[([ xX])\] (.*)$", line)
        if m:
            rows.append({"t": "todo", "r": [[m[2], {}]] if m[2] else [], **({"on": 1} if m[1] != " " else {})})
        else:
            rows.append({"t": "p", "r": [[line, {}]] if line else []})
    return rows


def copy_text(t):
    QApplication.clipboard().setText(t)
