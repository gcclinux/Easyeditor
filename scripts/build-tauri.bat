@echo off
setlocal
cd /d "%~dp0\.."

set "CMD="
set "REQ_ARCH="
set "NOSIGN=0"

:parse_args
if "%~1"=="" goto :args_done
if /i "%~1"=="dev" (
    set "CMD=dev"
    shift
    goto :parse_args
)
if /i "%~1"=="--dev" (
    set "CMD=dev"
    shift
    goto :parse_args
)
if /i "%~1"=="build" (
    set "CMD=build"
    shift
    goto :parse_args
)
if /i "%~1"=="--build" (
    set "CMD=build"
    shift
    goto :parse_args
)
if /i "%~1"=="--nosign" (
    set "NOSIGN=1"
    shift
    goto :parse_args
)
if /i "%~1"=="--no-sign" (
    set "NOSIGN=1"
    shift
    goto :parse_args
)
if /i "%~1"=="--arch" (
    if "%~2"=="" goto :missing_arch
    set "REQ_ARCH=%~2"
    shift
    shift
    goto :parse_args
)
if /i "%~1"=="-h" goto :usage_ok
if /i "%~1"=="--help" goto :usage_ok
if "%~1"=="/?" goto :usage_ok

echo Error: Unknown argument "%~1".
goto :usage_err

:args_done
if "%CMD%"=="" goto :usage_ok

set "HOST_SDK_ARCH=x64"
set "HOST_EFFECTIVE_ARCH=amd64"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" (
    set "HOST_SDK_ARCH=arm64"
    set "HOST_EFFECTIVE_ARCH=arm64"
) else if /i "%PROCESSOR_ARCHITEW6432%"=="ARM64" (
    set "HOST_SDK_ARCH=arm64"
    set "HOST_EFFECTIVE_ARCH=arm64"
)

set "EFFECTIVE_ARCH=%HOST_EFFECTIVE_ARCH%"
set "WIX_ARCH=%HOST_SDK_ARCH%"
set "TAURI_TARGET="

if defined REQ_ARCH (
    if /i "%REQ_ARCH%"=="amd64" (
        set "EFFECTIVE_ARCH=amd64"
        set "WIX_ARCH=x64"
        set "TAURI_TARGET=x86_64-pc-windows-msvc"
    ) else if /i "%REQ_ARCH%"=="x64" (
        set "EFFECTIVE_ARCH=amd64"
        set "WIX_ARCH=x64"
        set "TAURI_TARGET=x86_64-pc-windows-msvc"
    ) else if /i "%REQ_ARCH%"=="arm64" (
        set "EFFECTIVE_ARCH=arm64"
        set "WIX_ARCH=arm64"
        set "TAURI_TARGET=aarch64-pc-windows-msvc"
    ) else (
        echo Error: Unsupported architecture "%REQ_ARCH%". Use amd64 or arm64.
        endlocal & exit /b 1
    )
)

echo Setting up build environment...

REM Add Rust and LLVM/Clang to PATH
set "PATH=%PATH%;%USERPROFILE%\.cargo\bin"
if exist "C:\Program Files\LLVM\bin" set "PATH=%PATH%;C:\Program Files\LLVM\bin"

REM Add WiX Toolset to PATH
set "PATH=%PATH%;%CD%\src-tauri\target\release\wix\%WIX_ARCH%\wix"
if defined TAURI_TARGET set "PATH=%PATH%;%CD%\src-tauri\target\%TAURI_TARGET%\release\wix\%WIX_ARCH%\wix"

REM Check if TAURI_WINDOWS_SIGNTOOL_PATH is already defined
if defined TAURI_WINDOWS_SIGNTOOL_PATH goto :skip_signtool

set "SIGNTOOL_DIR="
if exist "C:\Program Files (x86)\Windows Kits\10\bin\10.0.26100.0\%HOST_SDK_ARCH%\signtool.exe" set "SIGNTOOL_DIR=C:\Program Files (x86)\Windows Kits\10\bin\10.0.26100.0\%HOST_SDK_ARCH%"
if defined SIGNTOOL_DIR goto :signtool_found

for /d %%D in ("C:\Program Files (x86)\Windows Kits\10\bin\10.*") do (
    if exist "%%~D\%HOST_SDK_ARCH%\signtool.exe" set "SIGNTOOL_DIR=%%~D\%HOST_SDK_ARCH%"
)
if defined SIGNTOOL_DIR goto :signtool_found

if exist "%LOCALAPPDATA%\Microsoft\WindowsSDK\bin\Windows Kits\10\bin\10.0.26100.0\%HOST_SDK_ARCH%\signtool.exe" set "SIGNTOOL_DIR=%LOCALAPPDATA%\Microsoft\WindowsSDK\bin\Windows Kits\10\bin\10.0.26100.0\%HOST_SDK_ARCH%"

:signtool_found
if defined SIGNTOOL_DIR (
    set "TAURI_WINDOWS_SIGNTOOL_PATH=%SIGNTOOL_DIR%\signtool.exe"
    set "PATH=%PATH%;%SIGNTOOL_DIR%"
)

:skip_signtool

set "TARGET_ARGS="
if defined TAURI_TARGET set "TARGET_ARGS=--target %TAURI_TARGET%"

if "%CMD%"=="dev" goto :dev
if "%CMD%"=="build" goto :build

:usage_ok
call :print_usage
endlocal & exit /b 0

:usage_err
call :print_usage
endlocal & exit /b 1

:missing_arch
echo Error: --Arch requires a value ^<amd64^|arm64^>.
endlocal & exit /b 1

:print_usage
echo Usage: scripts\build-tauri.bat [command] [options]
echo.
echo Commands:
echo   build, --build    Build the Tauri application
echo   dev, --dev        Start Tauri development server
echo.
echo Options:
echo   --Arch ^<amd64^|arm64^>  Target architecture (defaults to host architecture)
echo   --nosign               Skip Windows code signing during build
goto :eof

:build
set "WEBKIT_DISABLE_DMABUF_RENDERER=1"
set "WEBKIT_DISABLE_COMPOSITING_MODE=1"
echo Building Tauri application for Windows (%EFFECTIVE_ARCH%)...

if defined CI (
    echo [CI Environment] Overriding certificateThumbprint to skip signing...
    call npx tauri build %TARGET_ARGS% --config "{\"bundle\":{\"windows\":{\"certificateThumbprint\":null}}}"
) else if "%NOSIGN%"=="1" (
    echo [NoSign Requested] Overriding certificateThumbprint to skip signing...
    call npx tauri build %TARGET_ARGS% --config "{\"bundle\":{\"windows\":{\"certificateThumbprint\":null}}}"
) else if defined TARGET_ARGS (
    call npx tauri build %TARGET_ARGS%
) else (
    call npm run tauri build
)
set "BUILD_EXIT=%ERRORLEVEL%"
echo Build finished.
endlocal & exit /b %BUILD_EXIT%

:dev
set "WEBKIT_DISABLE_DMABUF_RENDERER=1"
set "WEBKIT_DISABLE_COMPOSITING_MODE=1"
echo Starting Tauri development server (%EFFECTIVE_ARCH%)...
if defined TARGET_ARGS (
    call npx tauri dev %TARGET_ARGS%
) else (
    call npm run tauri dev
)
set "DEV_EXIT=%ERRORLEVEL%"
endlocal & exit /b %DEV_EXIT%