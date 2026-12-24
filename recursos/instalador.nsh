; Anota desde dónde se instaló, para encontrar la carpeta "contenido" en el primer arranque
!macro customInstall
  ${ifNot} ${isUpdated}
    FileOpen $0 "$INSTDIR\resources\origen.txt" w
    FileWriteUTF16LE $0 "$EXEDIR"
    FileClose $0
  ${endIf}
!macroend
