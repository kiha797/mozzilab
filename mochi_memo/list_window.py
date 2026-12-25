"""메모 목록 창: 찾기 · 거르기 · 순서 · 여러 개 고르기"""
from datetime import datetime

from PySide6.QtCore import QEvent, QRect, QRectF, QSize, Qt, QTimer
from PySide6.QtGui import QColor, QFont, QFontMetrics, QPainter, QPainterPath, QPen
from PySide6.QtWidgets import (QAbstractItemView, QHBoxLayout, QLabel, QLineEdit, QListWidget, QListWidgetItem, QPushButton,
                               QStyle, QStyledItemDelegate, QVBoxLayout, QWidget)

import brand
import look
import model as M
from ads import AdCard
from look import icon, palette
from ui import app_icon, mochi_pixmap

ROLE = Qt.ItemDataRole.UserRole
FILTERS = [("all", "전체"), ("show", "보임"), ("hide", "숨김"), ("trash", "휴지통")]


def ago(ms):
    d, now = datetime.fromtimestamp(ms / 1000), datetime.now()
    if d.date() == now.date():
        return f"{'오전' if d.hour < 12 else '오후'} {(d.hour % 12) or 12}:{d.minute:02d}"
    return f"{d.month}월 {d.day}일" if d.year == now.year else f"{d.year}. {d.month}. {d.day}."


class Card(QStyledItemDelegate):
    """목록의 메모 카드 한 장"""

    def __init__(self, win):
        super().__init__(win)
        self.win = win

    def _text(self, n):
        name, body = M.label(n), "" if n["lock"] and not n["body"] else M.plain(n)
        if not n["title"].strip():
            rows = [x for x in body.split("\n") if x.strip()]
            body = "\n".join(rows[1:])
        q = self.win.q.lower().split()
        at = body.lower().find(q[0]) if q else -1
        return name, ("… " + body[at - 15:]) if at > 40 else body

    def sizeHint(self, opt, index):
        n = self.win.ctl.notes.get(index.data(ROLE))
        w = self.win.view.viewport().width() - 4
        lines = min(2, len([x for x in self._text(n)[1].split("\n") if x.strip()])) if n else 0
        if lines == 1 and QFontMetrics(self._font(9)).horizontalAdvance(self._text(n)[1].strip()) > w - 44:
            lines = 2
        return QSize(w, 62 + lines * 18)

    def _font(self, pt, bold=False):
        f = QFont(self.win.font())
        f.setPointSizeF(pt)
        f.setBold(bold)
        return f

    def paint(self, p, opt, index):
        n = self.win.ctl.notes.get(index.data(ROLE))
        if not n:
            return
        _, _, back, dark = M.color_of(n["color"])
        c = palette(self.win.ctl.cfg["theme"])
        ink = QColor("#F8FAFC" if dark else "#1F2937")
        p.save()
        p.setRenderHint(QPainter.RenderHint.Antialiasing)
        r = QRectF(opt.rect).adjusted(10, 4, -8, -4)
        dim = 1.0 if n["show"] or n["deleted"] else 0.6
        p.setOpacity(dim)
        path = QPainterPath()
        path.addRoundedRect(r, 11, 11)
        p.fillPath(path, QColor(back))
        p.setPen(QPen(QColor(127, 127, 127, 45), 1))
        p.drawPath(path)
        if opt.state & QStyle.StateFlag.State_Selected:
            p.setOpacity(1)
            p.setPen(QPen(QColor(c["brand"]), 2))
            p.drawRoundedRect(r.adjusted(-1, -1, 1, 1), 12, 12)
            p.setOpacity(dim)
        name, body = self._text(n)
        x, w = r.x() + 12, r.width() - 24
        self._line(p, self._font(10, True), ink, QRectF(x, r.y() + 8, w - 26, 20), name)
        y, soft = r.y() + 30, QColor(ink)
        soft.setAlpha(205)
        f = self._font(9)
        fm, rows = QFontMetrics(f), []
        for line in (s.strip() for s in body.split("\n") if s.strip()):
            while line and len(rows) < 2:
                k = len(line)
                while k > 1 and fm.horizontalAdvance(line[:k]) > w:
                    k -= 1
                if len(rows) == 1:
                    rows.append(fm.elidedText(line, Qt.TextElideMode.ElideRight, int(w)))
                    break
                rows.append(line[:k])
                line = line[k:]
            if len(rows) == 2:
                break
        for s in rows:
            self._line(p, f, soft, QRectF(x, y, w, 18), s)
            y += 18
        soft.setAlpha(170)
        info = [(None, f"{max(1, -(-(n['deleted'] + M.KEEP - M.now()) // M.DAY))}일 뒤 지워짐" if n["deleted"]
                 else ago(n["created" if self.win.ctl.cfg["sort"] == "created" else "updated"]))]
        td = M.todos(n)
        info += [("check", f"{td[0]}/{td[1]}")] if td else []
        info += [("lock" if self.win.ctl.shut(n) else "open", "")] if n["lock"] else []
        info += [("bell", self.win.ctl.when(n["alarm"]))] if n["alarm"] else []
        info += [("image", "")] if M.has_image(n) else []
        info += [("pin", "")] if n["top"] else []
        f = self._font(8.5)
        fm, x = QFontMetrics(f), int(x)
        y = int(r.bottom()) - 23
        for ic, s in info:
            if ic:
                icon(ic, "#F8FAFC" if dark else "#475569").paint(p, QRect(x, y + 1, 13, 13))
                x += 16
            p.setFont(f)
            p.setPen(soft)
            p.drawText(QRect(x, y, 240, 16), Qt.AlignmentFlag.AlignVCenter, s)
            x += fm.horizontalAdvance(s) + (9 if s else 5)
        if not n["deleted"]:
            icon("eye" if n["show"] else "off", "#F8FAFC" if dark else "#475569").paint(p, self.eye(opt.rect).adjusted(6, 6, -6, -6))
        p.restore()

    def eye(self, rect):
        return QRect(rect.right() - 8 - 32, rect.top() + 6, 28, 28)

    def _line(self, p, font, ink, r, text):
        """찾는 글에 노란 칠을 하면서 한 줄 쓰기"""
        p.setFont(font)
        fm = QFontMetrics(font)
        text = fm.elidedText(text, Qt.TextElideMode.ElideRight, int(r.width()))
        low = text.lower()
        for w in self.win.q.lower().split():
            at = low.find(w)
            while at >= 0:
                a, b = fm.horizontalAdvance(text[:at]), fm.horizontalAdvance(text[:at + len(w)])
                p.fillRect(QRectF(r.x() + a, r.y() + 1, b - a, r.height() - 2), QColor(255, 214, 0, 120))
                at = low.find(w, at + len(w))
        p.setPen(ink)
        p.drawText(r, Qt.AlignmentFlag.AlignVCenter | Qt.AlignmentFlag.AlignLeft, text)


class Rows(QListWidget):
    def __init__(self, win):
        super().__init__()
        self.win = win
        self.setItemDelegate(Card(win))
        self.setSelectionMode(QAbstractItemView.SelectionMode.ExtendedSelection)
        self.setVerticalScrollMode(QAbstractItemView.ScrollMode.ScrollPerPixel)
        self.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        self.setDefaultDropAction(Qt.DropAction.MoveAction)
        self.setMouseTracking(True)
        self._eye = None

    def _eye_at(self, pos):
        it = self.itemAt(pos)
        return it if it and self.itemDelegate().eye(self.visualItemRect(it)).contains(pos) else None

    def mousePressEvent(self, e):
        self._eye = self._eye_at(e.position().toPoint()) if e.button() == Qt.MouseButton.LeftButton else None
        if self._eye is None:
            super().mousePressEvent(e)

    def mouseReleaseEvent(self, e):
        if self._eye is not None:
            it, self._eye = self._eye, None
            if self._eye_at(e.position().toPoint()) is it:
                self.win.ctl.toggle_show(it.data(ROLE))
            return
        super().mouseReleaseEvent(e)
        it = self.itemAt(e.position().toPoint())
        if e.button() == Qt.MouseButton.LeftButton and it and not e.modifiers() and len(self.selectedItems()) == 1:
            self.win.open_note(it.data(ROLE), False)

    def mouseDoubleClickEvent(self, e):
        it = self.itemAt(e.position().toPoint())
        if it and self._eye_at(e.position().toPoint()) is None:
            self.win.open_note(it.data(ROLE), True)

    def mouseMoveEvent(self, e):
        self.viewport().setCursor(Qt.CursorShape.PointingHandCursor if self.itemAt(e.position().toPoint()) else Qt.CursorShape.ArrowCursor)
        super().mouseMoveEvent(e)

    def dropEvent(self, e):
        super().dropEvent(e)
        QTimer.singleShot(0, self.win.reorder)

    def keyPressEvent(self, e):
        ids = [i.data(ROLE) for i in self.selectedItems()]
        if e.key() == Qt.Key.Key_Delete and ids:
            return self.win.delete(ids)
        if e.key() in (Qt.Key.Key_Return, Qt.Key.Key_Enter) and ids:
            return self.win.open_note(ids[0], True)
        super().keyPressEvent(e)

    def resizeEvent(self, e):
        super().resizeEvent(e)
        self.scheduleDelayedItemsLayout()


class SlimAd(AdCard):
    """목록 아래의 낮은 광고 띠. 창 폭에 맞춰 늘어나고, 글이 길면 글자를 줄여 다 보이게 한다"""

    def __init__(self, ads):
        super().__init__(ads, QSize(336, 62))
        self.setMinimumWidth(300)
        self.setMaximumWidth(620)

    def paintEvent(self, e):
        pm = self.ads.image(self.ad) if self.ad else None
        if not self.ad or (pm and not pm.isNull()):
            return super().paintEvent(e)
        p = QPainter(self)
        p.setRenderHint(QPainter.RenderHint.Antialiasing)
        path, r = QPainterPath(), QRectF(self.rect())
        path.addRoundedRect(r, 10, 10)
        base = QColor(self.ad.get("bg_color") or "#4f5bff")
        p.fillPath(path, base)
        pic = mochi_pixmap(46)
        p.drawPixmap(12, (self.height() - pic.height()) // 2 + 2, pic)
        ink = QColor("#0F172A" if base.lightness() > 185 else "#FFFFFF")
        x = 70
        room, f = self.width() - x - 34, QFont(self.font())
        for text, y, bold, sizes in ((self.ad.get("title", ""), 11, True, (10.5, 10, 9.5, 9, 8.5)), (self.ad.get("subtitle", ""), 32, False, (9, 8.5))):
            f.setBold(bold)
            for size in sizes:
                f.setPointSizeF(size)
                if QFontMetrics(f).horizontalAdvance(text) <= room:
                    break
            p.setFont(f)
            p.setPen(ink)
            p.drawText(QRectF(x, y, room, 20), Qt.AlignmentFlag.AlignVCenter, QFontMetrics(f).elidedText(text, Qt.TextElideMode.ElideRight, room))
        f.setBold(True)
        f.setPointSizeF(7)
        p.setFont(f)
        ink.setAlpha(190)
        p.setPen(ink)
        p.drawText(r.adjusted(0, 6, -9, 0), Qt.AlignmentFlag.AlignRight | Qt.AlignmentFlag.AlignTop, "광고")


class ListWindow(QWidget):
    def __init__(self, ctl):
        super().__init__(None)
        self.ctl, self.q, self.which = ctl, "", "all"
        self.setObjectName("panel")
        self.setAttribute(Qt.WidgetAttribute.WA_StyledBackground)
        self.setWindowTitle(f"{brand.APP_NAME} 메모 목록")
        self.setWindowIcon(app_icon())
        self.setMinimumSize(360, 420)
        self.setAcceptDrops(True)
        v = QVBoxLayout(self)
        v.setContentsMargins(0, 0, 0, 0)
        v.setSpacing(0)
        top = QWidget()
        t = QVBoxLayout(top)
        t.setContentsMargins(12, 12, 12, 8)
        t.setSpacing(8)
        row = QHBoxLayout()
        row.setSpacing(6)
        self.new_btn = QPushButton(" 새 메모")
        self.new_btn.setObjectName("main")
        self.new_btn.clicked.connect(lambda: ctl.create())
        self.tidy = self._flat("grid", "정리", "메모 정리하기", self._tidy_menu)
        self.all_btn = self._flat("eye", "", "모두 보이기 · 숨기기", self._all_menu)
        self.set_btn = self._flat("gear", "", "설정", ctl.show_settings)
        row.addWidget(self.new_btn)
        row.addWidget(self.tidy)
        row.addStretch(1)
        row.addWidget(self.all_btn)
        row.addWidget(self.set_btn)
        t.addLayout(row)
        self.find = QLineEdit()
        self.find.setObjectName("find")
        self.find.setPlaceholderText("제목 · 내용 찾기")
        self.find.setClearButtonEnabled(True)
        self.find.textChanged.connect(self._search)
        self.find.installEventFilter(self)
        t.addWidget(self.find)
        row = QHBoxLayout()
        row.setSpacing(2)
        self.flt = {}
        for k, name in FILTERS:
            b = QPushButton(name)
            b.setObjectName("flat")
            b.setCheckable(True)
            b.clicked.connect(lambda _=False, k=k: self.set_filter(k))
            self.flt[k] = b
            row.addWidget(b)
        row.addStretch(1)
        self.sort_btn = QPushButton()
        self.sort_btn.setObjectName("flat")
        self.sort_btn.clicked.connect(self._sort_menu)
        row.addWidget(self.sort_btn)
        t.addLayout(row)
        v.addWidget(top)
        self.view = Rows(self)
        self.view.itemSelectionChanged.connect(self._many)
        self.view.setContextMenuPolicy(Qt.ContextMenuPolicy.CustomContextMenu)
        self.view.customContextMenuRequested.connect(self._context)
        v.addWidget(self.view, 1)
        self.none = QLabel("")
        self.none.setObjectName("dim")
        self.none.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.none.setWordWrap(True)
        self.none.setParent(self.view)
        self.bulk = QWidget()
        b = QHBoxLayout(self.bulk)
        b.setContentsMargins(12, 6, 12, 6)
        b.setSpacing(5)
        self.count = QLabel("")
        b.addWidget(self.count, 1)
        self.bulk_row = b
        self.bulk.hide()
        v.addWidget(self.bulk)
        self.ad = SlimAd(ctl.ads)
        self.ad_box = QWidget()
        a = QHBoxLayout(self.ad_box)
        a.setContentsMargins(12, 6, 12, 10)
        a.addWidget(self.ad)
        v.addWidget(self.ad_box)
        self.ad_timer = QTimer(self)
        self.ad_timer.timeout.connect(self.refresh_ads)
        self.ad_timer.start(60_000)
        ctl.ads.changed.connect(self.refresh_ads)
        g = ctl.cfg.get("geometry")
        if g and len(g) == 4:
            self.setGeometry(*g)
        else:
            self.resize(384, 660)
        self.dress()

    # ---------- 모양 ----------
    def _flat(self, ic, text, tip, fn):
        b = QPushButton(" " + text if text else "")
        b.setObjectName("flat")
        b.setProperty("ic", ic)
        b.setToolTip(tip)
        b.setAccessibleName(tip)
        b.clicked.connect(lambda: fn())
        return b

    def dress(self):
        c = palette(self.ctl.cfg["theme"])
        self.new_btn.setIcon(icon("plus", "#FFFFFF", 2.3))
        for b in (self.tidy, self.all_btn, self.set_btn):
            b.setIcon(icon(b.property("ic"), c["ink2"]))
            b.setIconSize(QSize(18, 18))
        self.refresh()

    def refresh_ads(self):
        show = self.ctl.ads.show_ads
        self.ad_box.setVisible(show)
        if show and (self.isVisible() or self.ad.ad is None):
            self.ad.set_ad(self.ctl.ads.pick("banner"))

    # ---------- 목록 ----------
    def refresh(self):
        notes = list(self.ctl.notes.values())
        live = [n for n in notes if not n["deleted"]]
        shown = sum(1 for n in live if n["show"])
        for k, cnt in (("all", len(live)), ("show", shown), ("hide", len(live) - shown), ("trash", len(notes) - len(live))):
            self.flt[k].setText(dict(FILTERS)[k] + (f" {cnt}" if cnt else ""))
            self.flt[k].setChecked(k == self.which)
        sort = self.ctl.cfg["sort"]
        self.sort_btn.setText(dict(M.SORTS)[sort] + " ▾")
        rows = M.find(notes, self.q, self.which, sort)
        ids, v = [n["id"] for n in rows], self.view
        if ids != [v.item(i).data(ROLE) for i in range(v.count())]:
            keep = {i.data(ROLE) for i in v.selectedItems()}
            y = v.verticalScrollBar().value()
            v.blockSignals(True)
            v.clear()
            for i in ids:
                it = QListWidgetItem()
                it.setData(ROLE, i)
                v.addItem(it)
                it.setSelected(i in keep)
            v.blockSignals(False)
            v.verticalScrollBar().setValue(y)
            self._many()
        drag = sort == "manual" and not self.q and self.which != "trash"
        v.setDragDropMode(QAbstractItemView.DragDropMode.InternalMove if drag else QAbstractItemView.DragDropMode.NoDragDrop)
        v.scheduleDelayedItemsLayout()
        v.viewport().update()
        self.none.setText("" if rows else "찾는 메모가 없어요." if self.q else
                          "휴지통이 비어 있어요.\n버린 메모는 30일 동안 여기 있어요." if self.which == "trash" else
                          "숨긴 메모가 없어요." if self.which == "hide" else "아직 메모가 없어요.\n[새 메모]를 눌러 적어 보세요.")
        self.none.setGeometry(20, 60, max(100, v.width() - 40), 60)
        self.none.setVisible(not rows)

    def _search(self, t):
        self.q = t.strip()
        self.refresh()

    def set_filter(self, k):
        self.which = k
        self.view.clearSelection()
        self.refresh()

    def reorder(self):
        """끌어서 바꾼 순서를 적는다"""
        v, top = self.view, M.now()
        for i in range(v.count()):
            n = self.ctl.notes.get(v.item(i).data(ROLE))
            if n and n["order"] != top - i * 1000:
                n["order"] = top - i * 1000
                self.ctl.touch(n)

    def open_note(self, nid, write):
        n = self.ctl.notes.get(nid)
        if not n:
            return
        if n["deleted"]:
            if write:
                self._trash_menu([n], self.cursor().pos())
            return
        self.ctl.reveal(n, write)
        if not write:
            self.activateWindow()

    def delete(self, ids):
        rows = [self.ctl.notes[i] for i in ids if i in self.ctl.notes]
        if rows and rows[0]["deleted"]:
            self.ctl.gone(rows, ask=self)
        else:
            self.ctl.bin(rows)

    # ---------- 여러 개 고르기 ----------
    def picked(self):
        return [self.ctl.notes[i.data(ROLE)] for i in self.view.selectedItems() if i.data(ROLE) in self.ctl.notes]

    def _many(self):
        rows = self.picked()
        trash = self.which == "trash"
        self.bulk.setVisible(len(rows) > 1 or (trash and self.view.count() > 0))
        while self.bulk_row.count() > 1:
            w = self.bulk_row.takeAt(1).widget()
            w.hide()
            w.deleteLater()
        c = self.ctl

        def add(text, fn):
            b = QPushButton(text)
            b.setStyleSheet("padding: 4px 8px;")
            b.clicked.connect(lambda: (fn(self.picked()), self.refresh()))
            self.bulk_row.addWidget(b)
            return b
        self.count.setText(f"{len(rows)}개" if rows else "")
        if trash:
            if rows:
                add("되살리기", c.revive)
                add("완전히 지우기", lambda l: c.gone(l, ask=self))
            else:
                add("휴지통 비우기", lambda _: c.gone([n for n in c.notes.values() if n["deleted"]], ask=self))
        elif len(rows) > 1:
            add("색", lambda l: c.color_menu(l, self.cursor().pos()))
            add("보이기", lambda l: [c.reveal(n, False) for n in l])
            add("숨기기", lambda l: [c.hide(n) for n in l])
            add("파일로", c.export)
            add("버리기", c.bin)

    # ---------- 메뉴 ----------
    def _menu_at(self, b, items):
        m = look.menu(self)
        for x in items:
            if x is None:
                m.addSeparator()
            else:
                a = m.addAction(x[0], x[1])
                if len(x) > 2:
                    a.setCheckable(True)
                    a.setChecked(x[2])
        look.run_menu(m, b.mapToGlobal(b.rect().bottomLeft()))

    def _tidy_menu(self):
        c = self.ctl
        self._menu_at(self.tidy, [("바둑판으로", lambda: c.layout("grid")), ("위쪽부터", lambda: c.layout("top")),
                                  ("왼쪽부터", lambda: c.layout("left")), ("겹쳐 놓기", lambda: c.layout("stack")), None,
                                  ("지금 배치 기억하기", c.keep_places), ("기억한 배치로", c.use_places), None,
                                  ("자석처럼 붙이기", lambda: c.option("magnet", not c.cfg["magnet"]), c.cfg["magnet"])])

    def _all_menu(self):
        c = self.ctl
        self._menu_at(self.all_btn, [("모두 보이기", lambda: c.show_all(True)), ("모두 숨기기", lambda: c.show_all(False)),
                                     ("모든 메모 맨 앞으로", c.all_front)])

    def _sort_menu(self):
        self._menu_at(self.sort_btn, [(t, lambda k=k: self.ctl.option("sort", k), self.ctl.cfg["sort"] == k) for k, t in M.SORTS])

    def _context(self, pos):
        it = self.view.itemAt(pos)
        n = it and self.ctl.notes.get(it.data(ROLE))
        if not n:
            return
        at = self.view.viewport().mapToGlobal(pos)
        if n["deleted"]:
            self._trash_menu(self.picked() or [n], at)
        else:
            self.ctl.more_menu(n, at)

    def _trash_menu(self, rows, at):
        m = look.menu(self)
        m.addAction("되살리기", lambda: self.ctl.revive(rows))
        m.addAction("완전히 지우기", lambda: self.ctl.gone(rows, ask=self))
        look.run_menu(m, at)

    # ---------- 창 ----------
    def eventFilter(self, o, e):
        if o is self.find and e.type() == QEvent.Type.KeyPress:
            if e.key() == Qt.Key.Key_Escape:
                self.find.clear()
                return True
            if e.key() in (Qt.Key.Key_Return, Qt.Key.Key_Enter) and self.view.count():
                self.open_note(self.view.item(0).data(ROLE), True)
                return True
            if e.key() == Qt.Key.Key_Down and self.view.count():
                self.view.setFocus()
                self.view.setCurrentRow(0)
                return True
        return super().eventFilter(o, e)

    def show_front(self, find=False):
        self.refresh()
        self.refresh_ads()
        self.showNormal()
        self.raise_()
        self.activateWindow()
        if find:
            self.find.setFocus()
            self.find.selectAll()

    def dragEnterEvent(self, e):
        if e.mimeData().hasUrls():
            e.acceptProposedAction()

    def dropEvent(self, e):
        paths = [u.toLocalFile() for u in e.mimeData().urls() if u.isLocalFile()]
        if paths:
            e.acceptProposedAction()
            QTimer.singleShot(0, lambda: self.ctl.take_files(paths))

    def closeEvent(self, e):
        if self.isVisible():
            g = self.geometry()
            self.ctl.cfg["geometry"] = [g.x(), g.y(), g.width(), g.height()]
            self.ctl.cfg.save()
        super().closeEvent(e)
        self.ctl.list_closed()
