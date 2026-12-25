"""MozziRemote에 들어가는 오픈소스 부품(Rust crate)의 라이선스 원문을 한 파일로 모은다 (라이선스 의무).
사용법 (저장소 맨 위에서):  python mochi_remote/collect_licenses.py <출력 폴더>
Windows 용 빌드에 실제로 들어가는 부품만 모은다."""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
NAMES = ("license", "licence", "copying", "notice", "unlicense", "copyright")


def main(out_dir):
    meta = json.loads(subprocess.run(
        ["cargo", "metadata", "--format-version", "1", "--filter-platform", "x86_64-pc-windows-msvc"],
        cwd=HERE, check=True, capture_output=True, text=True, encoding="utf-8").stdout)
    used = {n["id"] for n in meta["resolve"]["nodes"]}
    parts, count = [], 0
    for p in sorted(meta["packages"], key=lambda p: (p["name"], p["version"])):
        if p["id"] not in used or p.get("source") is None:      # 우리 코드는 빼고
            continue
        root = os.path.dirname(p["manifest_path"])
        texts = []
        for f in sorted(os.listdir(root)):
            if f.lower().startswith(NAMES) and os.path.isfile(os.path.join(root, f)):
                with open(os.path.join(root, f), encoding="utf-8", errors="replace") as fh:
                    texts.append(f"--- {f} ---\n{fh.read().strip()}\n")
        head = f"{p['name']} {p['version']}  ({p.get('license') or p.get('license_file') or '라이선스 표기 없음'})"
        if p.get("repository"):
            head += f"\n{p['repository']}"
        parts.append("=" * 78 + "\n" + head + "\n\n" + ("\n".join(texts) or "(라이선스 원문 파일 없음 — 위 표기 참고)\n"))
        count += 1
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, "THIRD_PARTY_LICENSES.txt"), "w", encoding="utf-8", newline="\n") as f:
        f.write("MozziRemote에 쓰인 오픈소스 구성 요소와 라이선스 원문\n\n" + "\n".join(parts))
    print(f"라이선스 {count}개 부품을 모았어요 → {out_dir}")


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")   # Windows 에서도 한글 출력
    main(sys.argv[1] if len(sys.argv) > 1 else "dist/licenses")
