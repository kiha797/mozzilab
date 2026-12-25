"""색 · 아이콘 · 창 모양"""
from PySide6.QtCore import QPointF, QRectF, QSize, Qt
from PySide6.QtGui import QColor, QGuiApplication, QIcon, QPainter, QPen
from PySide6.QtWidgets import QCheckBox, QComboBox, QDateTimeEdit, QMenu

import ui
from icons import PATHS

LIGHT = {"bg": "#F6F7FB", "card": "#FFFFFF", "ink": "#0F172A", "ink2": "#475569", "ink3": "#64748B", "line": "#E2E8F0",
         "soft": "#EEF0FF", "brand": "#4F5BFF", "brand2": "#3D48E6", "hover": "#F1F4FA"}
DARK = {"bg": "#14171E", "card": "#1C212B", "ink": "#EEF1F7", "ink2": "#C2C9D6", "ink3": "#929BAD", "line": "#2F3643",
        "soft": "#2A3060", "brand": "#4F5BFF", "brand2": "#B9C0FF", "hover": "#262C38"}
_cache = {}


def is_dark(theme):
    if theme in ("light", "dark"):
        return theme == "dark"
    try:
        return QGuiApplication.styleHints().colorScheme() == Qt.ColorScheme.Dark
    except AttributeError:
        return False


def palette(theme):
    return DARK if is_dark(theme) else LIGHT


def apply_scheme(theme):
    """메뉴 · 물음 창처럼 운영체제가 그리는 부분의 밝기도 맞춘다"""
    hints = QGuiApplication.styleHints()
    if hasattr(hints, "setColorScheme"):
        hints.setColorScheme({"light": Qt.ColorScheme.Light, "dark": Qt.ColorScheme.Dark}.get(theme, Qt.ColorScheme.Unknown))


def icon(name, color="#475569", width=1.9):
    if name == "more":
        width = 3.4                      # 점 세 개는 굵어야 보인다
    key = (name, color, width)
    if key not in _cache:
        body = f'<path d="{PATHS[name]}"/>'
        ic = QIcon()
        for size in (16, 24, 32, 48):
            ic.addPixmap(ui._render(ui._svg(body, color, width), size), QIcon.Mode.Normal)
            ic.addPixmap(ui._render(ui._svg(body, _fade(color), width), size), QIcon.Mode.Disabled)
        _cache[key] = ic
    return _cache[key]


def menu(parent=None):
    """모서리가 둥근 메뉴"""
    m = QMenu(parent)
    m.setWindowFlags(m.windowFlags() | Qt.WindowType.FramelessWindowHint | Qt.WindowType.NoDropShadowWindowHint)
    m.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground)
    return m


class Switch(QCheckBox):
    """켜고 끄는 스위치"""

    def sizeHint(self):
        return QSize(42, 24)

    minimumSizeHint = sizeHint

    def hitButton(self, pos):
        return self.rect().contains(pos)

    def paintEvent(self, _):
        p = QPainter(self)
        p.setRenderHint(QPainter.RenderHint.Antialiasing)
        on = self.isChecked()
        r = QRectF(1.5, 1.5, 39, 21)
        p.setPen(QPen(QColor("#4F5BFF"), 1.5) if self.hasFocus() else Qt.PenStyle.NoPen)
        p.setBrush(QColor("#4F5BFF") if on else QColor(127, 135, 150, 130))
        p.drawRoundedRect(r, 10.5, 10.5)
        p.setPen(Qt.PenStyle.NoPen)
        p.setBrush(QColor("#FFFFFF"))
        p.drawEllipse(QPointF(30 if on else 12, 12), 7.6, 7.6)


def _chevron(w):
    p = QPainter(w)
    p.setRenderHint(QPainter.RenderHint.Antialiasing)
    p.setPen(QPen(QColor(127, 135, 150), 1.7, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap, Qt.PenJoinStyle.RoundJoin))
    x, y = w.width() - 16, w.height() / 2
    p.drawPolyline([QPointF(x - 4, y - 2), QPointF(x, y + 2), QPointF(x + 4, y - 2)])


class Combo(QComboBox):
    def paintEvent(self, e):
        super().paintEvent(e)
        _chevron(self)

    def wheelEvent(self, e):
        e.ignore()                          # 창을 굴리다가 값이 바뀌지 않게


class DateTime(QDateTimeEdit):
    def paintEvent(self, e):
        super().paintEvent(e)
        _chevron(self)


def run_menu(m, pos):
    """메뉴를 띄운다 (한곳에 모아 두어 점검할 때 바꿔 끼운다)"""
    m.exec(pos)


def _fade(color):
    return "#A3ACBA" if QColor(color).lightness() < 128 else "#7C8799"


def sheet(theme):
    c = palette(theme)
    return f"""
    * {{ font-family: 'Malgun Gothic', '맑은 고딕', 'Segoe UI', sans-serif; font-size: 10pt; color: {c['ink']}; }}
    QToolTip {{ background: {c['card']}; color: {c['ink']}; border: 1px solid {c['line']}; padding: 4px 6px; }}
    QWidget#panel, QDialog, QMessageBox {{ background: {c['card']}; }}
    QPushButton {{ background: {c['card']}; border: 1px solid {c['line']}; border-radius: 8px; padding: 6px 12px;
        font-weight: 600; color: {c['ink2']}; }}
    QPushButton:hover {{ background: {c['soft']}; color: {c['brand2']}; }}
    QPushButton:disabled {{ color: {c['ink3']}; }}
    QPushButton#main, QPushButton#primary {{ background: {c['brand']}; border-color: {c['brand']}; color: white; }}
    QPushButton#main:hover, QPushButton#primary:hover {{ background: #3D48E6; color: white; }}
    QPushButton#flat {{ border: none; background: transparent; padding: 5px 8px; }}
    QPushButton#flat:hover {{ background: {c['hover']}; }}
    QPushButton#flat:checked {{ background: {c['soft']}; color: {c['brand2']}; }}
    QPushButton::menu-indicator {{ width: 0; image: none; }}
    QLineEdit, QComboBox, QDateTimeEdit, QKeySequenceEdit {{ background: {c['card']}; border: 1px solid {c['line']};
        border-radius: 8px; padding: 5px 8px; min-height: 22px; color: {c['ink']};
        selection-background-color: {c['brand']}; selection-color: white; }}
    QLineEdit:focus, QComboBox:focus, QDateTimeEdit:focus {{ border-color: {c['brand']}; }}
    QLineEdit#find {{ background: {c['bg']}; }}
    QKeySequenceEdit {{ border: none; padding: 0; background: transparent; }}
    QComboBox::drop-down, QDateTimeEdit::drop-down {{ border: none; background: transparent; width: 26px; }}
    QComboBox::down-arrow, QDateTimeEdit::down-arrow {{ image: none; }}
    QSlider::groove:horizontal {{ height: 4px; border-radius: 2px; background: {c['line']}; }}
    QSlider::sub-page:horizontal {{ background: {c['brand']}; border-radius: 2px; }}
    QSlider::handle:horizontal {{ width: 14px; height: 14px; margin: -5px 0; border-radius: 7px; background: {c['brand']}; }}
    QComboBox QAbstractItemView {{ background: {c['card']}; color: {c['ink']}; border: 1px solid {c['line']};
        selection-background-color: {c['soft']}; selection-color: {c['brand2']}; }}
    QLabel, QCheckBox {{ background: transparent; }}
    QLabel#dim {{ color: {c['ink3']}; font-size: 9pt; }}
    QLabel#h {{ font-size: 13pt; font-weight: 700; }}
    QMenu {{ background: {c['card']}; border: 1px solid {c['line']}; border-radius: 10px; padding: 5px; }}
    QMenu::item {{ padding: 7px 22px 7px 10px; border-radius: 6px; color: {c['ink']}; }}
    QMenu::item:selected {{ background: {c['soft']}; color: {c['brand2']}; }}
    QMenu::item:disabled {{ color: {c['ink3']}; background: transparent; }}
    QMenu::icon {{ padding-left: 8px; }}
    QMenu::separator {{ height: 1px; background: {c['line']}; margin: 5px 6px; }}
    QTabWidget::pane {{ border: none; border-top: 1px solid {c['line']}; }}
    QTabBar::tab {{ background: transparent; color: {c['ink3']}; font-weight: 600; padding: 9px 16px;
        border-bottom: 2px solid transparent; }}
    QTabBar::tab:selected {{ color: {c['brand2']}; border-bottom: 2px solid {c['brand']}; }}
    QListWidget {{ background: {c['bg']}; border: none; outline: 0; }}
    QListWidget#rows {{ background: {c['card']}; border: 1px solid {c['line']}; border-radius: 8px; }}
    QListWidget#rows::item {{ padding: 6px 8px; color: {c['ink']}; }}
    QListWidget#rows::item:selected {{ background: {c['soft']}; color: {c['brand2']}; }}
    QScrollBar:vertical {{ background: transparent; width: 10px; margin: 0; }}
    QScrollBar::handle:vertical {{ background: rgba(127,127,127,110); border-radius: 3px; min-height: 28px; margin: 1px 2px; }}
    QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical {{ height: 0; }}
    QScrollBar::add-page:vertical, QScrollBar::sub-page:vertical {{ background: transparent; }}
    """
