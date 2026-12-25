"""이번 배포에서 만들 프로그램을 고른다: 마지막 배포(Releases) 이후에 바뀐 것만.
빌드 설정(release.yml)의 '버전 정하기' 단계에서 실행한다. 직접 실행(Run workflow)하거나 판단이 안 되면 전부 만든다."""
import json
import os
import subprocess

PY = {
    "capture": {"dir": "mochi_capture", "exe": "MochiCapture", "name": "MozziCapture", "extra": ""},
    "pdf": {"dir": "mochi_pdf", "exe": "MochiPDF", "name": "MozziPDF",
            "extra": "--collect-all pypdfium2 --collect-all pypdfium2_raw"},
    "zip": {"dir": "mochi_zip", "exe": "MochiZip", "name": "MozziZip", "extra": "--collect-submodules py7zr"},
    "memo": {"dir": "mochi_memo", "exe": "MochiMemo", "name": "MozziMemo", "extra": ""},
}
CRAFT = {
    "photo": {"app": "photo", "dir": "mochi_photo", "exe": "MochiPhoto", "name": "MozziPhoto", "pkg": "photocraft"},
    "vector": {"app": "vector", "dir": "mochi_vector", "exe": "MochiVector", "name": "MozziVector", "pkg": "vectorcraft"},
}
ALL = set(PY) | set(CRAFT) | {"hwp", "remote"}


def pick(files):
    """바뀐 파일 목록 -> 새로 만들 프로그램"""
    apps = set()
    for f in files:
        if f.endswith(".md") or f == "mochi_hwp/web/mozzi-web.js":   # 설명 글 · 웹 막대(홈페이지 배포 때 넣음)는 새로 만들지 않음
            continue
        top = f.split("/")[0]
        if f == "shared/installer_update.iss":      # 모든 설치파일이 함께 쓰는 파일
            apps |= ALL
        elif top == "shared":                       # 파이썬 프로그램 공통 코드
            apps |= set(PY)
        elif top == "artcraft_kit":
            apps |= set(CRAFT) | {"hwp", "remote"}       # mozzi.rs (로그인 · 광고 · 업데이트) 를 함께 씀
        elif f.startswith("mochi_hwp/desk/"):           # MozziRemote도 같은 연결 코드(mozzi_api.rs · overlay.js)를 씀
            apps |= {"hwp", "remote"}
        elif top.startswith("mochi_") and top[6:] in ALL:
            apps.add(top[6:])
    return apps


def changed_files():
    repo, sha = os.environ["GITHUB_REPOSITORY"], os.environ["GITHUB_SHA"]

    def gh(*args):
        return subprocess.run(["gh", "api", *args], check=True, capture_output=True, text=True).stdout

    last = gh(f"repos/{repo}/releases/latest", "--jq", ".tag_name").strip()
    # GitHub 의 비교 목록은 300개까지만 나와서(통합 웹은 파일이 많음) 두 시점을 직접 받아 비교한다
    def git(*args):
        return subprocess.run(["git", "-c", "core.quotepath=false", *args], check=True, capture_output=True, text=True).stdout

    git("fetch", "-q", "--depth", "1", "origin", f"refs/tags/{last}")
    return git("diff", "--name-only", "--no-renames", "FETCH_HEAD", sha).splitlines()


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "push" or os.environ.get("GITHUB_REF_TYPE") == "tag":
        apps = ALL
    else:
        try:
            apps = pick(changed_files())
        except Exception as e:
            print("바뀐 프로그램을 알 수 없어 전부 만듭니다:", e)
            apps = ALL
    out = {
        "py": json.dumps([v for k, v in PY.items() if k in apps], ensure_ascii=False),
        "craft": json.dumps([v for k, v in CRAFT.items() if k in apps], ensure_ascii=False),
        "hwp": "true" if "hwp" in apps else "false",
        "remote": "true" if "remote" in apps else "false",
        "any": "true" if apps else "false",
    }
    print("만들 프로그램:", ", ".join(sorted(apps)) or "없음")
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
        for k, v in out.items():
            f.write(f"{k}={v}\n")


if __name__ == "__main__":
    main()
