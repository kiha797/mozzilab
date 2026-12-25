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
import { UniverSheetsTablePlugin, UniverSheetsTableUIPlugin } from "@univerjs/preset-sheets-table";
import koCore from "@univerjs/preset-sheets-core/locales/ko-KR";
import koFilter from "@univerjs/preset-sheets-filter/locales/ko-KR";
import koSort from "@univerjs/preset-sheets-sort/locales/ko-KR";
import koFind from "@univerjs/preset-sheets-find-replace/locales/ko-KR";
import koCf from "@univerjs/preset-sheets-conditional-formatting/locales/ko-KR";
import koDv from "@univerjs/preset-sheets-data-validation/locales/ko-KR";
import koDraw from "@univerjs/preset-sheets-drawing/locales/ko-KR";
import koNote from "@univerjs/preset-sheets-note/locales/ko-KR";
import koLink from "@univerjs/preset-sheets-hyper-link/locales/ko-KR";
import koTable from "@univerjs/preset-sheets-table/locales/ko-KR";
import "@univerjs/preset-sheets-core/lib/index.css";
import "@univerjs/preset-sheets-filter/lib/index.css";
import "@univerjs/preset-sheets-sort/lib/index.css";
import "@univerjs/preset-sheets-find-replace/lib/index.css";
import "@univerjs/preset-sheets-conditional-formatting/lib/index.css";
import "@univerjs/preset-sheets-data-validation/lib/index.css";
import "@univerjs/preset-sheets-drawing/lib/index.css";
import "@univerjs/preset-sheets-note/lib/index.css";
import "@univerjs/preset-sheets-hyper-link/lib/index.css";
import "@univerjs/preset-sheets-table/lib/index.css";
// 리본 · 단축키 · 직접 만든 기능(피벗 · 스파크라인 · 윤곽선 …)이 엔진 안쪽과 이야기할 때 쓰는 부품
import { ICommandService, IUndoRedoService, IPermissionService, IContextService, CommandType, InterceptorEffectEnum, RANGE_TYPE, numfmt } from "@univerjs/core";
import { INTERCEPTOR_POINT, RangeThemeStyle, SheetInterceptorService, SheetsSelectionsService, WorksheetProtectionRuleModel } from "@univerjs/sheets";
import { IEditorBridgeService, ISheetClipboardService, SheetScrollManagerService, SheetSkeletonManagerService } from "@univerjs/sheets-ui";
import { IRenderManagerService } from "@univerjs/engine-render";
import { IContextMenuService, ILayoutService, IShortcutService, ISidebarService } from "@univerjs/ui";
import { IDefinedNamesService, IDescriptionService, IFunctionService } from "@univerjs/engine-formula";
import { SheetTableService, TableManager } from "@univerjs/sheets-table";
import { SheetsNoteModel } from "@univerjs/sheets-note";
import "@univerjs/sheets-table/facade";
import { defaultTheme } from "@univerjs/themes";
import { ISheetDrawingService } from "@univerjs/sheets-drawing";
import { IDrawingManagerService } from "@univerjs/drawing";
export const IN = { ICommandService, IUndoRedoService, IPermissionService, IContextService, CommandType, InterceptorEffectEnum, RANGE_TYPE, INTERCEPTOR_POINT, RangeThemeStyle, SheetInterceptorService, SheetsSelectionsService, WorksheetProtectionRuleModel, IEditorBridgeService, ISheetClipboardService, SheetScrollManagerService, SheetSkeletonManagerService, IRenderManagerService, IContextMenuService, ILayoutService, IShortcutService, ISidebarService, IDefinedNamesService, IDescriptionService, IFunctionService, SheetTableService, TableManager, SheetsNoteModel, ISheetDrawingService, IDrawingManagerService };
export { numfmt };

export function start(container, { theme, table, ...opts } = {}) {
  return createUniver({
    ...(theme ? { theme: { ...defaultTheme, ...theme } } : {}),
    locale: LocaleType.KO_KR,
    locales: { [LocaleType.KO_KR]: mergeLocales(koCore, koFilter, koSort, koFind, koCf, koDv, koDraw, koNote, koLink, koTable) },
    presets: [
      UniverSheetsCorePreset({ container, ...opts }),
      UniverSheetsFilterPreset(), UniverSheetsSortPreset(), UniverSheetsFindReplacePreset(), UniverSheetsConditionalFormattingPreset(),
      UniverSheetsDataValidationPreset(), UniverSheetsDrawingPreset(), UniverSheetsNotePreset(), UniverSheetsHyperLinkPreset(), { plugins: [table ? [UniverSheetsTablePlugin, table] : UniverSheetsTablePlugin, [UniverSheetsTableUIPlugin, { hideAnchor: true }]] },
    ],
  }).univerAPI;
}
