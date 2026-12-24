@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

rem Só a build da versão do package.json conta como atual. Sem ela, vale o código desta pasta. Build de
rem outra versão fica por último e avisa. Nomes antigos não entram: quem tinha uma build velha na pasta
rem abria ela em vez da atual.
set "VERSION="
for /f "tokens=2 delims=:, " %%V in ('findstr /b /c:"  \"version\":" package.json') do set "VERSION=%%~V"

set "TARGET="
if defined VERSION (
  call :pick "artifacts\personal-beta\windows\Bedrock-UI-Manager-%VERSION%-windows-x64.exe"
  call :pick "beta\builds\windows\Bedrock-UI-Manager-%VERSION%-windows-x64.exe"
  call :pick "release\Bedrock UI Manager %VERSION%.exe"
)
if defined TARGET goto open

if exist "node_modules\electron\dist\electron.exe" if exist "dist\index.html" goto source

call :newest "artifacts\personal-beta\windows\Bedrock-UI-Manager-*-windows-x64.exe"
call :newest "beta\builds\windows\Bedrock-UI-Manager-*-windows-x64.exe"
call :newest "release\Bedrock UI Manager *.exe"
call :pick "release\win-unpacked\Bedrock UI Manager.exe"
if defined TARGET (
  echo Esta pasta não tem a build da versão %VERSION%. Abrindo a que foi encontrada.
  goto open
)

echo Nenhuma versão do Bedrock UI Manager está pronta para abrir nesta pasta.
echo.
if exist "node_modules\electron\dist\electron.exe" (
  echo Falta gerar a interface. Nesta pasta, rode:
  echo   pnpm build
) else (
  echo Para usar o programa, baixe o executável portátil e abra ele direto.
  echo.
  echo Para rodar pelo código-fonte, instale o Node.js e o pnpm e, nesta pasta, rode:
  echo   pnpm install
  echo   pnpm build
)
echo.
echo Depois abra o INICIAR.cmd de novo.
if not defined BUI_INICIAR_TESTE pause
exit /b 1

:open
if defined BUI_INICIAR_TESTE (
  echo ABRIRIA %TARGET%
  exit /b 0
)
start "" "%TARGET%"
exit /b 0

:source
if defined BUI_INICIAR_TESTE (
  echo ABRIRIA O CODIGO DESTA PASTA
  exit /b 0
)
set ELECTRON_RUN_AS_NODE=
start "" "node_modules\electron\dist\electron.exe" .
exit /b 0

:pick
if not defined TARGET if exist "%~1" set "TARGET=%~1"
exit /b

:newest
if defined TARGET exit /b
for /f "delims=" %%F in ('dir /b /a-d /o-d "%~1" 2^>nul') do (
  if not defined TARGET set "TARGET=%~dp1%%F"
)
exit /b
