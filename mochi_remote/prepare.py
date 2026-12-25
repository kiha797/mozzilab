"""MozziRemote 빌드 준비: 로그인 · 광고 · 자동 업데이트 공통 코드(src/mozzi.rs)를 만들고 버전 번호를 넣는다.
사용법 (저장소 맨 위에서):  python mochi_remote/prepare.py 1.3.10
(아이콘은 brand/make_brand.py 가 mochi_remote/icons 에 만들어 둔다)"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "artcraft_kit"))
from apply import mozzi_core  # noqa: E402  (다른 모찌 프로그램과 같은 코드)

APP = {"slug": "remote", "app_id": "MochiRemote", "name": "MozziRemote"}


def main(version):
    api = open(os.path.join(ROOT, "mochi_hwp", "desk", "mozzi_api.rs"), encoding="utf-8").read()
    with open(os.path.join(HERE, "src", "mozzi.rs"), "w", encoding="utf-8", newline="\n") as f:
        f.write(mozzi_core(APP, version) + api)
    conf_p = os.path.join(HERE, "tauri.conf.json")
    conf = json.load(open(conf_p, encoding="utf-8"))
    conf["version"] = version
    with open(conf_p, "w", encoding="utf-8", newline="\n") as f:
        json.dump(conf, f, ensure_ascii=False, indent=2)
        f.write("\n")
    cargo_p = os.path.join(HERE, "Cargo.toml")
    cargo = open(cargo_p, encoding="utf-8").read()
    with open(cargo_p, "w", encoding="utf-8", newline="\n") as f:
        f.write(re.sub(r'^version = "[^"]+"', f'version = "{version}"', cargo, count=1, flags=re.M))
    print(f"MozziRemote {version} 빌드 준비 완료")


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")   # Windows 에서도 한글 출력
    main(sys.argv[1] if len(sys.argv) > 1 else "1.0.0")
