// MozziCell 의 표 엔진 묶음. `node web/cell-src/build.mjs <node_modules 폴더>` 로 web/public/cell/engine.{js,css} 를 만든다.
import { createUniver, LocaleType, mergeLocales } from "@univerjs/presets";
import { UniverSheetsCorePreset } from "@univerjs/preset-sheets-core";
import { UniverSheetsFilterPreset } from "@univerjs/preset-sheets-filter";
import { UniverSheetsSortPreset } from "@univerjs/preset-sheets-sort";
import { UniverSheetsFindReplacePreset } from "@univerjs/preset-sheets-find-replace";
import { UniverSheetsConditionalFormattingPreset } from "@univerjs/preset-sheets-conditional-formatting";
import { UniverSheetsDataValidationPreset } from "@univerjs/preset-sheets-data-validation";
import { UniverSheetsDrawingPreset } from "@univerjs/preset-sheets-drawing";
import { UniverSheetsNotePreset } from "@univerjs/preset-sheets-note";
import { UniverSheetsHyperLinkPreset } from "@univerjs/preset-sheets-hyper-link";
import koCore from "@univerjs/preset-sheets-core/locales/ko-KR";
import koFilter from "@univerjs/preset-sheets-filter/locales/ko-KR";
import koSort from "@univerjs/preset-sheets-sort/locales/ko-KR";
import koFind from "@univerjs/preset-sheets-find-replace/locales/ko-KR";
import koCf from "@univerjs/preset-sheets-conditional-formatting/locales/ko-KR";
import koDv from "@univerjs/preset-sheets-data-validation/locales/ko-KR";
import koDraw from "@univerjs/preset-sheets-drawing/locales/ko-KR";
import koNote from "@univerjs/preset-sheets-note/locales/ko-KR";
import koLink from "@univerjs/preset-sheets-hyper-link/locales/ko-KR";
import "@univerjs/preset-sheets-core/lib/index.css";
import "@univerjs/preset-sheets-filter/lib/index.css";
import "@univerjs/preset-sheets-sort/lib/index.css";
import "@univerjs/preset-sheets-find-replace/lib/index.css";
import "@univerjs/preset-sheets-conditional-formatting/lib/index.css";
import "@univerjs/preset-sheets-data-validation/lib/index.css";
import "@univerjs/preset-sheets-drawing/lib/index.css";
import "@univerjs/preset-sheets-note/lib/index.css";
import "@univerjs/preset-sheets-hyper-link/lib/index.css";

export function start(container, opts = {}) {
  return createUniver({
    locale: LocaleType.KO_KR,
    locales: { [LocaleType.KO_KR]: mergeLocales(koCore, koFilter, koSort, koFind, koCf, koDv, koDraw, koNote, koLink) },
    presets: [
      UniverSheetsCorePreset({ container, ...opts }),
      UniverSheetsFilterPreset(), UniverSheetsSortPreset(), UniverSheetsFindReplacePreset(), UniverSheetsConditionalFormattingPreset(),
      UniverSheetsDataValidationPreset(), UniverSheetsDrawingPreset(), UniverSheetsNotePreset(), UniverSheetsHyperLinkPreset(),
    ],
  }).univerAPI;
}
