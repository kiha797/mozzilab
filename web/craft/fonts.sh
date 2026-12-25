#!/usr/bin/env bash
# 웹판에 함께 넣을 무료 한글 글꼴(모두 OFL-1.1)을 고정된 판으로 받는다:  fonts.sh <저장할 폴더>
set -euo pipefail
OUT="$1"; mkdir -p "$OUT/licenses"
G=https://raw.githubusercontent.com/google/fonts/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl
get() { curl --proto '=https' -fsSL --retry 4 -o "$2" "$1"; }
for f in nanumgothic/NanumGothic-Regular nanumgothic/NanumGothic-Bold nanummyeongjo/NanumMyeongjo-Regular nanummyeongjo/NanumMyeongjo-Bold \
         blackhansans/BlackHanSans-Regular dohyeon/DoHyeon-Regular jua/Jua-Regular nanumpenscript/NanumPenScript-Regular; do
  get "$G/$f.ttf" "$OUT/$(basename "$f").ttf"
  get "$G/$(dirname "$f")/OFL.txt" "$OUT/$(dirname "$f")-OFL.txt"
done
T="$(mktemp -d)"
get https://registry.npmjs.org/pretendard/-/pretendard-1.3.9.tgz "$T/p.tgz"
tar xzf "$T/p.tgz" -C "$T"
cp "$T"/package/dist/public/static/alternative/Pretendard-{Regular,SemiBold}.ttf "$OUT/"
cp "$T/package/dist/LICENSE.txt" "$OUT/pretendard-OFL.txt"
