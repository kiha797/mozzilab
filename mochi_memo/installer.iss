; MozziMemo 설치 프로그램 (Inno Setup 6)
; 직접 만들 때: 3_build_exe.bat 실행 후 이 파일을 Inno Setup 으로 열고 [Build] > [Compile]
; (GitHub 에서는 .github/workflows/release.yml 이 자동으로 만듭니다)
#define MyAppName "MozziMemo"
#ifndef MyAppVersion
  #define MyAppVersion "1.0.0"
#endif
#define MyAppPublisher "모찌LAB. (MozziLab)"
#define MyAppExeName "MochiMemo.exe"

[Setup]
AppId={{6E1C0B52-93D4-4B7A-8A35-2F0D7C4E51A9}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL=https://mozzilab.labelpos.com
DefaultDirName={autopf}\MochiMemo
DefaultGroupName={#MyAppName}
OutputDir=installer_output
OutputBaseFilename=MochiMemo_Setup
SetupIconFile=assets\app.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
PrivilegesRequiredOverridesAllowed=dialog

[Languages]
Name: "korean"; MessagesFile: "compiler:Languages\Korean.isl"

[Tasks]
Name: "desktopicon"; Description: "바탕화면에 바로가기 만들기"; GroupDescription: "추가 작업:"

[Files]
Source: "dist\MochiMemo\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{group}\{#MyAppName} 제거"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "MozziMemo 지금 실행"; Flags: nowait postinstall skipifsilent
; 자동 업데이트(조용히 설치)가 끝나면 메모만 다시 띄운다 (목록 창은 열지 않음).
; 관리자 권한으로 켜지면 탐색기에서 사진을 끌어다 놓을 수 없어서 원래 사용자 권한으로 켠다
Filename: "{app}\{#MyAppExeName}"; Parameters: "--hidden"; Flags: nowait runasoriginaluser; Check: WizardSilent

[UninstallRun]
Filename: "taskkill"; Parameters: "/f /im {#MyAppExeName}"; Flags: runhidden; RunOnceId: "KillApp"

; 자동 업데이트 때는 설치 화면 대신 "업데이트하고 있어요" 창
#include "..\shared\installer_update.iss"

{ 제거할 때 메모를 함께 지울지 묻는다. 기본은 남기기, 조용히 제거하면 묻지 않고 남긴다 }
procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usPostUninstall then
  begin
    RegDeleteValue(HKEY_CURRENT_USER, 'Software\Microsoft\Windows\CurrentVersion\Run', 'MochiMemo');
    if (not UninstallSilent) and DirExists(ExpandConstant('{userappdata}\MochiMemo')) then
      if MsgBox('적어 둔 메모와 자동 백업도 함께 지울까요?' + #13#10 + #13#10 +
                '[아니요]를 누르면 메모를 남겨 두어, 다시 설치했을 때 그대로 나타납니다.' + #13#10 +
                '[예]를 누르면 메모를 되살릴 수 없습니다.', mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
        DelTree(ExpandConstant('{userappdata}\MochiMemo'), True, True, True);
  end;
end;
