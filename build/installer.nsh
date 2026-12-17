; Included by the NSIS installer electron-builder makes (electron-builder.yml, nsis.include).
; Saved as UTF-8 with BOM so makensis reads the accents.

; Uninstalling asks whether to erase the person's data. Never when the uninstaller runs as part of
; installing a newer version over this one (isUpdated), and silent uninstalls keep everything.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Apagar também os seus dados?$\n$\nSão as conversas importadas, o que o Recall tirou delas, a conexão com o WhatsApp e o motor local baixado.$\n$\nEscolha Não para manter tudo: instalando o Recall de novo, ele abre do jeito que estava." /SD IDNO IDNO recall_keep_data
      SetShellVarContext current
      RMDir /r "$APPDATA\recall"
      RMDir /r "$LOCALAPPDATA\Recall"
    recall_keep_data:
  ${endIf}
!macroend
