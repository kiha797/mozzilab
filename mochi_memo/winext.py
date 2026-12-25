"""메모 창에만 쓰는 윈도우 기능 (공용 winapi.py 를 고치면 다른 프로그램까지 새로 만들어지므로 따로 둔다)"""
import ctypes
import sys

IS_WIN = sys.platform == "win32"
_TOP, _NOTOP = -1, -2
_FLAGS = 0x0001 | 0x0002 | 0x0010            # 크기 그대로 · 자리 그대로 · 활성화하지 않음


def _pos(win, after):
    fn = ctypes.windll.user32.SetWindowPos
    fn.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_uint]
    fn(int(win.winId()), after, 0, 0, 0, 0, _FLAGS)


def _native():
    from PySide6.QtGui import QGuiApplication
    return IS_WIN and QGuiApplication.platformName() == "windows"


def set_topmost(win, on):
    """창을 다시 만들지 않고 항상 위를 켜고 끈다 (깜박이지 않게)"""
    if _native():
        _pos(win, _TOP if on else _NOTOP)
    else:
        from PySide6.QtCore import Qt
        win.setWindowFlag(Qt.WindowType.WindowStaysOnTopHint, on)
        win.show()


def bring_front(win, keep_top):
    """다른 프로그램을 쓰는 중이어도 창을 맨 앞으로 가져온다"""
    if _native():
        _pos(win, _TOP)
        if not keep_top:
            _pos(win, _NOTOP)
    win.raise_()


def idle_seconds():
    """키보드 · 마우스를 쓰지 않은 시간(초)"""
    if not IS_WIN:
        return 0

    class Info(ctypes.Structure):
        _fields_ = [("size", ctypes.c_uint), ("tick", ctypes.c_uint)]
    i = Info(ctypes.sizeof(Info), 0)
    if not ctypes.windll.user32.GetLastInputInfo(ctypes.byref(i)):
        return 0
    return ((ctypes.windll.kernel32.GetTickCount() - i.tick) & 0xFFFFFFFF) / 1000


def sound():
    if IS_WIN:
        import winsound
        winsound.PlaySound("SystemExclamation", winsound.SND_ALIAS | winsound.SND_ASYNC)


def autostart(on, name):
    """윈도우를 켤 때 같이 켜기. 새 윈도우 계정에는 등록 자리(Run)가 없을 수 있어 먼저 만든다"""
    import winapi
    if IS_WIN and on:
        import winreg
        try:
            winreg.CreateKeyEx(winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\Run", 0, winreg.KEY_SET_VALUE).Close()
        except OSError:
            pass
    return winapi.set_autostart(on, name)
