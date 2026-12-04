#!/usr/bin/env python3
"""
TradeReview 统一构建脚本

支持编译以下目标平台：
  - pc           : Tauri 桌面端 (Windows / macOS / Linux)
  - android      : Tauri 安卓端 (APK / AAB)
  - web          : 前后端分离 Web 端 (前端静态资源 + 独立后端服务)
  - web-frontend : 仅编译 Web 前端 (Vite)
  - web-backend  : 仅编译 Web 后端 (若仓库中存在独立后端目录)
  - all          : 依次编译 pc、android、web

示例：
  python make.py pc
  python make.py android --android-format apk
  python make.py web --api-base https://api.example.com
  python make.py all --out-dir release
"""

from __future__ import annotations

import argparse
import os
import platform
import shutil
import subprocess
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
SRC_TAURI_DIR = ROOT_DIR / "src-tauri"
DEFAULT_OUT_DIR = ROOT_DIR / "release"


def log_info(msg: str) -> None:
    print(f"[INFO] {msg}")


def log_warn(msg: str) -> None:
    print(f"[WARN] {msg}", file=sys.stderr)


def log_error(msg: str) -> None:
    print(f"[ERROR] {msg}", file=sys.stderr)


def log_ok(msg: str) -> None:
    print(f"[OK] {msg}")


def resolve_executable(name: str) -> str:
    """Resolve executable path cleanly across Windows (.cmd/.exe) and POSIX."""
    found = shutil.which(name)
    if not found:
        raise FileNotFoundError(
            f"未找到命令 '{name}'，请确认已安装并加入 PATH 环境变量。"
        )
    return found


def run_cmd(
    cmd: list[str],
    cwd: Path = ROOT_DIR,
    env: dict[str, str] | None = None,
) -> None:
    """Run a command and stream output; raise CalledProcessError on failure."""
    resolved = [resolve_executable(cmd[0]), *cmd[1:]]
    merged_env = os.environ.copy()
    if env:
        merged_env.update(env)

    log_info(f"执行命令: {' '.join(cmd)} (cwd={cwd})")
    subprocess.run(resolved, cwd=str(cwd), env=merged_env, check=True)


def copy_tree_clean(src: Path, dst: Path) -> None:
    """Copy directory src to dst, replacing dst if it already exists."""
    if dst.exists():
        shutil.rmtree(dst)
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copytree(src, dst)


def ensure_node_dependencies(force_install: bool) -> None:
    node_modules = ROOT_DIR / "node_modules"
    if force_install or not node_modules.exists():
        log_info("安装前端依赖 (npm install)...")
        run_cmd(["npm", "install"])


def run_dev(args: argparse.Namespace) -> None:
    """Launch Tauri desktop app in dev mode with optional WebView2 CDP port."""
    log_info("=== 启动 PC 调试模式 (Tauri Dev) ===")
    ensure_node_dependencies(args.install)

    env: dict[str, str] = {}
    cdp_port = args.cdp_port
    if cdp_port and cdp_port > 0:
        existing = os.environ.get("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "").strip()
        cdp_flag = f"--remote-debugging-port={cdp_port}"
        env["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = (
            f"{existing} {cdp_flag}".strip() if existing and cdp_flag not in existing else (existing or cdp_flag)
        )
        log_info(f"已开启 WebView2 CDP 远程调试: http://127.0.0.1:{cdp_port}/json")

    run_cmd(["npx", "tauri", "dev", "--", "--bin", "app"], env=env or None)


def build_pc(args: argparse.Namespace) -> None:
    """Build Tauri desktop application (single-file executable by default)."""
    log_info("=== 开始编译 PC 端 (Tauri Desktop) ===")
    ensure_node_dependencies(args.install)

    cmd = ["npx", "tauri", "build"]
    if args.debug:
        cmd.append("--debug")
    if args.pc_bundles:
        cmd.extend(["--bundles", args.pc_bundles])
    else:
        cmd.append("--no-bundle")

    run_cmd(cmd)

    profile = "debug" if args.debug else "release"
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    if args.pc_bundles:
        bundle_dir = SRC_TAURI_DIR / "target" / profile / "bundle"
        copied = 0
        if bundle_dir.exists():
            for artifact in bundle_dir.rglob("*"):
                if artifact.is_file():
                    shutil.copy2(artifact, out_dir / artifact.name)
                    copied += 1
        if copied > 0:
            log_ok(f"PC 端产物已输出至: {out_dir}")
        else:
            log_warn(f"未找到 bundle 产物 ({bundle_dir})，请检查 Tauri 构建输出。")
        return

    src_exe_name = "app.exe" if platform.system() == "Windows" else "app"
    dst_exe_name = "TradeReview.exe" if platform.system() == "Windows" else "TradeReview"
    bin_path = SRC_TAURI_DIR / "target" / profile / src_exe_name
    if not bin_path.is_file():
        raise FileNotFoundError(f"PC 端编译完成但未找到可执行文件: {bin_path}")

    dst_path = out_dir / dst_exe_name
    shutil.copy2(bin_path, dst_path)
    log_ok(f"PC 端单文件可执行程序已输出至: {dst_path}")


def _sdk_candidates() -> list[Path]:
    """Return candidate Android SDK root directories from env and platform defaults."""
    candidates: list[Path] = []
    for env_key in ("ANDROID_HOME", "ANDROID_SDK_ROOT"):
        val = os.environ.get(env_key)
        if val:
            candidates.append(Path(val))

    if platform.system() == "Windows":
        local_app = os.environ.get("LOCALAPPDATA")
        if local_app:
            candidates.append(Path(local_app) / "Android" / "Sdk")
    elif platform.system() == "Darwin":
        candidates.append(Path.home() / "Library" / "Android" / "sdk")
    else:
        candidates.append(Path.home() / "Android" / "Sdk")
    return candidates


def detect_android_sdk() -> Path | None:
    """Locate the first existing Android SDK directory."""
    for p in _sdk_candidates():
        if p.is_dir():
            return p
    return None


def detect_android_ndk(sdk_root: Path | None) -> Path | None:
    """Locate Android NDK from env or inside the detected SDK directory."""
    for env_key in ("NDK_HOME", "ANDROID_NDK_HOME"):
        val = os.environ.get(env_key)
        if val and Path(val).is_dir():
            return Path(val)

    if sdk_root:
        ndk_dir = sdk_root / "ndk"
        if ndk_dir.is_dir():
            versions = sorted((p for p in ndk_dir.iterdir() if p.is_dir()), key=lambda p: p.name, reverse=True)
            if versions:
                return versions[0]
        ndk_bundle = sdk_root / "ndk-bundle"
        if ndk_bundle.is_dir():
            return ndk_bundle
    return None


def check_android_env() -> None:
    """Auto-detect Android SDK / NDK paths into env and verify Tauri Android project."""
    sdk_root = detect_android_sdk()
    if sdk_root and not (os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT")):
        os.environ["ANDROID_HOME"] = str(sdk_root)
        log_info(f"自动探测到 Android SDK: {sdk_root}")
    elif not sdk_root:
        log_warn("未检测到 Android SDK，请安装 Android SDK 或设置 ANDROID_HOME。")

    ndk_root = detect_android_ndk(sdk_root)
    if ndk_root and not (os.environ.get("NDK_HOME") or os.environ.get("ANDROID_NDK_HOME")):
        os.environ["NDK_HOME"] = str(ndk_root)
        log_info(f"自动探测到 Android NDK: {ndk_root}")
    elif not ndk_root:
        log_warn("未检测到 Android NDK，请安装 NDK 或设置 NDK_HOME。")

    android_gen = SRC_TAURI_DIR / "gen" / "android"
    if not android_gen.exists():
        log_info("未检测到 src-tauri/gen/android，正在初始化 Tauri Android 工程...")
        run_cmd(["npx", "tauri", "android", "init"])


def resolve_adb() -> str:
    """Locate adb from PATH or ANDROID_HOME/ANDROID_SDK_ROOT platform-tools."""
    found = shutil.which("adb")
    if found:
        return found

    exe_name = "adb.exe" if platform.system() == "Windows" else "adb"
    for env_key in ("ANDROID_HOME", "ANDROID_SDK_ROOT"):
        sdk_root = os.environ.get(env_key)
        if sdk_root:
            candidate = Path(sdk_root) / "platform-tools" / exe_name
            if candidate.is_file():
                return str(candidate)

    raise FileNotFoundError(
        "未找到 adb 命令，请确认已安装 Android SDK Platform-Tools 并加入 PATH 或设置 ANDROID_HOME。"
    )


def get_connected_adb_devices(adb_bin: str) -> list[str]:
    """Return serial numbers of online Android devices."""
    res = subprocess.run(
        [adb_bin, "devices"],
        capture_output=True,
        text=True,
        check=True,
    )
    devices: list[str] = []
    for line in res.stdout.splitlines()[1:]:
        parts = line.strip().split()
        if len(parts) >= 2 and parts[1] == "device":
            devices.append(parts[0])
    return devices


def pick_apk_to_install(apk_files: list[Path], profile: str | None = None) -> Path:
    """Prefer APK matching build profile and universal ABI, otherwise newest APK."""
    candidates = apk_files
    if profile:
        profile_lower = profile.lower()
        matched = [p for p in candidates if profile_lower in p.as_posix().lower()]
        if matched:
            candidates = matched

    universal = [p for p in candidates if "universal" in p.name.lower()]
    pool = universal or candidates
    return max(pool, key=lambda p: p.stat().st_mtime)


def resolve_apksigner() -> str:
    """Locate apksigner from PATH or Android SDK build-tools."""
    found = shutil.which("apksigner")
    if found:
        return found

    exe_name = "apksigner.bat" if platform.system() == "Windows" else "apksigner"
    for sdk in _sdk_candidates():
        build_tools = sdk / "build-tools"
        if build_tools.is_dir():
            versions = sorted(build_tools.iterdir(), key=lambda p: p.name, reverse=True)
            for ver_dir in versions:
                candidate = ver_dir / exe_name
                if candidate.is_file():
                    return str(candidate)

    raise FileNotFoundError(
        "未找到 apksigner，无法为 unsigned APK 签名。请确认已安装 Android SDK Build-Tools。"
    )


def ensure_debug_keystore() -> Path:
    """Return ~/.android/debug.keystore, generating it via keytool if missing."""
    keystore = Path.home() / ".android" / "debug.keystore"
    if keystore.is_file():
        return keystore

    keystore.parent.mkdir(parents=True, exist_ok=True)
    keytool = resolve_executable("keytool")
    log_info(f"未找到调试签名证书，正在生成: {keystore}")
    subprocess.run(
        [
            keytool,
            "-genkeypair",
            "-v",
            "-keystore",
            str(keystore),
            "-storepass",
            "android",
            "-alias",
            "androiddebugkey",
            "-keypass",
            "android",
            "-keyalg",
            "RSA",
            "-keysize",
            "2048",
            "-validity",
            "10000",
            "-dname",
            "CN=Android Debug,O=Android,C=US",
        ],
        check=True,
    )
    return keystore


def sign_apk_if_unsigned(apk_path: Path) -> Path:
    """Sign an *-unsigned.apk using the local Android debug keystore."""
    if "-unsigned" not in apk_path.stem:
        return apk_path

    apksigner = resolve_apksigner()
    keystore = ensure_debug_keystore()
    signed_path = apk_path.with_name(apk_path.name.replace("-unsigned", "-signed"))

    log_info(f"检测到未签名 APK，正在使用调试证书签名: {signed_path.name}")
    subprocess.run(
        [
            apksigner,
            "sign",
            "--ks",
            str(keystore),
            "--ks-pass",
            "pass:android",
            "--key-pass",
            "pass:android",
            "--ks-key-alias",
            "androiddebugkey",
            "--out",
            str(signed_path),
            str(apk_path),
        ],
        check=True,
    )
    log_ok(f"APK 签名完成: {signed_path}")

    idsig_path = signed_path.with_name(f"{signed_path.name}.idsig")
    if idsig_path.is_file():
        idsig_path.unlink()
    if apk_path.is_file() and apk_path != signed_path:
        apk_path.unlink()

    return signed_path


def install_apk_via_adb(apk_files: list[Path], device: str | None) -> None:
    """Install the built APK onto a connected Android device via adb."""
    if not apk_files:
        raise FileNotFoundError("未找到可安装的 .apk 文件（若仅生成了 .aab，请改用 --android-format apk 或 both）。")

    adb_bin = resolve_adb()
    online_devices = get_connected_adb_devices(adb_bin)
    if not online_devices:
        raise RuntimeError("未检测到已连接且授权的 Android 设备，请检查 USB 调试或 adb devices。")

    target_device = device
    if target_device:
        if target_device not in online_devices:
            raise RuntimeError(
                f"指定的设备 '{target_device}' 未在线。当前在线设备: {', '.join(online_devices)}"
            )
    elif len(online_devices) > 1:
        raise RuntimeError(
            f"检测到多个在线 Android 设备 ({', '.join(online_devices)})，请使用 --adb-device 指定目标设备。"
        )
    else:
        target_device = online_devices[0]

    apk_path = sign_apk_if_unsigned(pick_apk_to_install(apk_files))
    log_info(f"正在通过 adb 安装 APK 到设备 {target_device}: {apk_path.name}")
    cmd = [adb_bin, "-s", target_device, "install", "-r", str(apk_path)]
    subprocess.run(cmd, check=True)
    log_ok(f"APK 已成功安装至设备 {target_device}。")


def build_android(args: argparse.Namespace) -> None:
    """Build Tauri Android APK / AAB."""
    log_info("=== 开始编译安卓端 (Tauri Android) ===")
    ensure_node_dependencies(args.install)
    check_android_env()

    cmd = ["npx", "tauri", "android", "build"]
    if args.debug:
        cmd.append("--debug")
    if args.android_format == "apk":
        cmd.append("--apk")
    elif args.android_format == "aab":
        cmd.append("--aab")
    elif args.android_format == "both":
        cmd.extend(["--apk", "--aab"])

    if args.android_target:
        cmd.extend(["--target", args.android_target])

    run_cmd(cmd)

    outputs_dir = SRC_TAURI_DIR / "gen" / "android" / "app" / "build" / "outputs"
    out_android_dir = Path(args.out_dir)
    out_android_dir.mkdir(parents=True, exist_ok=True)
    for pattern in ("*.apk", "*.aab", "*.idsig"):
        for old_file in out_android_dir.glob(pattern):
            if old_file.is_file():
                old_file.unlink()

    profile = "debug" if args.debug else "release"
    collected_apks: list[Path] = []
    collected = 0
    if outputs_dir.exists():
        if args.android_format in ("apk", "both"):
            apk_candidates = list(outputs_dir.rglob("*.apk"))
            if apk_candidates:
                chosen_apk = pick_apk_to_install(apk_candidates, profile=profile)
                target_apk = out_android_dir / chosen_apk.name
                shutil.copy2(chosen_apk, target_apk)
                try:
                    target_apk = sign_apk_if_unsigned(target_apk)
                except FileNotFoundError as exc:
                    if args.adb_install:
                        raise
                    log_warn(f"{exc} 将保留未签名 APK。")
                collected_apks.append(target_apk)
                collected += 1

        if args.android_format in ("aab", "both"):
            aab_candidates = list(outputs_dir.rglob("*.aab"))
            matched_aab = [
                p for p in aab_candidates if profile in p.as_posix().lower()
            ]
            for artifact in matched_aab or aab_candidates:
                target_file = out_android_dir / artifact.name
                shutil.copy2(artifact, target_file)
                collected += 1

    if collected > 0:
        log_ok(f"安卓端已收集 {collected} 个构建产物至: {out_android_dir}")
    else:
        log_warn(f"未在 {outputs_dir} 下找到 .apk / .aab 产物。")

    if args.adb_install:
        install_apk_via_adb(collected_apks, args.adb_device)


def build_web_frontend(args: argparse.Namespace) -> None:
    """Build standalone Web frontend (Vite static bundle)."""
    log_info("=== 开始编译 Web 前端 (Vite) ===")
    ensure_node_dependencies(args.install)

    env: dict[str, str] = {}
    if args.api_base:
        env["VITE_API_BASE_URL"] = args.api_base
        log_info(f"注入环境变量 VITE_API_BASE_URL={args.api_base}")

    run_cmd(["npm", "run", "build"], env=env)

    dist_dir = ROOT_DIR / "dist"
    out_frontend_dir = Path(args.out_dir)
    if not dist_dir.exists():
        raise FileNotFoundError(f"前端构建完成但未找到输出目录: {dist_dir}")

    out_frontend_dir.mkdir(parents=True, exist_ok=True)
    for item in dist_dir.iterdir():
        target = out_frontend_dir / item.name
        if item.is_dir():
            copy_tree_clean(item, target)
        else:
            shutil.copy2(item, target)
    log_ok(f"Web 前端产物已输出至: {out_frontend_dir}")


def build_web_backend(args: argparse.Namespace) -> None:
    """Build standalone Web backend binary (tradereview-server in src-tauri)."""
    log_info("=== 开始编译 Web 后端 (tradereview-server) ===")
    out_backend_dir = Path(args.out_dir)
    out_backend_dir.mkdir(parents=True, exist_ok=True)

    if args.backend_cmd:
        work_dir = Path(args.backend_dir) if args.backend_dir else SRC_TAURI_DIR
        if not work_dir.is_absolute():
            work_dir = ROOT_DIR / work_dir
        run_cmd(args.backend_cmd.split(), cwd=work_dir)
        log_ok(f"已执行自定义后端构建命令，请检查 {work_dir} 或 {out_backend_dir}")
        return

    cmd = [
        "cargo",
        "build",
        "--no-default-features",
        "--features",
        "web-server",
        "--bin",
        "tradereview-server",
    ]
    if not args.debug:
        cmd.append("--release")

    run_cmd(cmd, cwd=SRC_TAURI_DIR)

    profile = "debug" if args.debug else "release"
    exe_name = "tradereview-server.exe" if platform.system() == "Windows" else "tradereview-server"
    bin_path = SRC_TAURI_DIR / "target" / profile / exe_name
    if not bin_path.is_file():
        raise FileNotFoundError(f"Web 后端编译完成但未找到可执行文件: {bin_path}")

    shutil.copy2(bin_path, out_backend_dir / exe_name)
    log_ok(f"Web 后端已输出至: {out_backend_dir / exe_name}")


def build_web(args: argparse.Namespace) -> None:
    """Build separated Web frontend and backend."""
    build_web_frontend(args)
    build_web_backend(args)


def clean_outputs(out_dir: Path) -> None:
    for path in (ROOT_DIR / "dist", out_dir):
        if path.exists():
            log_info(f"清理目录: {path}")
            shutil.rmtree(path)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="TradeReview 多端统一编译脚本 (PC / Android / 前后端分离 Web)"
    )
    parser.add_argument(
        "targets",
        nargs="*",
        default=[],
        choices=["all", "pc", "android", "web", "web-frontend", "web-backend", "dev"],
        help="要编译或运行的模式，可传入多个 (默认: all；dev 为 PC 调试模式)",
    )
    parser.add_argument(
        "-t",
        "--target",
        dest="opt_targets",
        action="append",
        choices=["all", "pc", "android", "web", "web-frontend", "web-backend", "dev"],
        help="通过选项指定目标，可重复使用 (例如: -t android -t web 或 -t dev)",
    )
    parser.add_argument(
        "--tui",
        action="store_true",
        help="强制启动交互式 TUI 选择菜单 (无参数直接运行 make.py 时默认开启)",
    )
    parser.add_argument(
        "--out-dir",
        default=str(DEFAULT_OUT_DIR),
        help=f"统一构建产物输出目录 (默认: {DEFAULT_OUT_DIR.name})",
    )
    parser.add_argument(
        "--debug",
        action="store_true",
        help="使用 Debug 模式编译 (默认为 Release)",
    )
    parser.add_argument(
        "--install",
        action="store_true",
        help="编译前强制执行 npm install",
    )
    parser.add_argument(
        "--clean",
        action="store_true",
        help="编译前清理 dist 与输出目录",
    )

    # PC options
    parser.add_argument(
        "--pc-bundles",
        default=None,
        help="传递给 tauri build --bundles 的打包格式 (例如: nsis,msi)",
    )
    parser.add_argument(
        "--cdp-port",
        type=int,
        default=9222,
        help="dev 调试模式下 WebView2 CDP 端口 (默认: 9222，传 0 禁用)",
    )

    # Android options
    parser.add_argument(
        "--android-format",
        choices=["apk", "aab", "both"],
        default="apk",
        help="安卓端输出格式 (默认: apk)",
    )
    parser.add_argument(
        "--android-target",
        default=None,
        help="指定安卓目标架构 (例如: aarch64, armv7, i686, x86_64)",
    )
    parser.add_argument(
        "--adb-install",
        action="store_true",
        help="安卓端编译完成后自动使用 adb install -r 安装 APK",
    )
    parser.add_argument(
        "--adb-device",
        default=None,
        help="指定 adb 安装目标设备序列号 (多设备连接时使用)",
    )

    # Web options
    parser.add_argument(
        "--api-base",
        default=None,
        help="Web 前端构建时注入的后端 API 基址 (VITE_API_BASE_URL)",
    )
    parser.add_argument(
        "--backend-dir",
        default=None,
        help="独立 Web 后端目录路径 (默认自动探测 backend/ 或 server/)",
    )
    parser.add_argument(
        "--backend-cmd",
        default=None,
        help="自定义 Web 后端构建命令 (在后端目录下执行)",
    )

    return parser.parse_args()


def enable_windows_vt_mode() -> None:
    """Enable ANSI/VT100 escape sequences on Windows console without spawning cmd.exe."""
    if platform.system() != "Windows":
        return
    try:
        import ctypes

        kernel32 = ctypes.windll.kernel32
        handle = kernel32.GetStdHandle(-11)  # STD_OUTPUT_HANDLE
        mode = ctypes.c_uint32()
        if kernel32.GetConsoleMode(handle, ctypes.byref(mode)):
            kernel32.SetConsoleMode(handle, mode.value | 0x0004)  # ENABLE_VIRTUAL_TERMINAL_PROCESSING
    except Exception:
        pass


def _read_key() -> str:
    """Read a single keypress across Windows (msvcrt) and POSIX (termios)."""
    if platform.system() == "Windows":
        import msvcrt

        ch = msvcrt.getwch()
        if ch == "\x03":
            raise KeyboardInterrupt
        if ch in ("\x00", "\xe0"):
            ext = msvcrt.getwch()
            if ext == "H":
                return "UP"
            if ext == "P":
                return "DOWN"
            return ""
        if ch in ("\r", "\n"):
            return "ENTER"
        if ch == "\x1b":
            return "ESC"
        return ch

    import termios
    import tty

    fd = sys.stdin.fileno()
    old_settings = termios.tcgetattr(fd)
    try:
        tty.setraw(fd)
        ch = sys.stdin.read(1)
        if ch == "\x1b":
            next1 = sys.stdin.read(1)
            if next1 == "[":
                next2 = sys.stdin.read(1)
                if next2 == "A":
                    return "UP"
                if next2 == "B":
                    return "DOWN"
            return "ESC"
        if ch in ("\r", "\n"):
            return "ENTER"
        return ch
    finally:
        termios.tcsetattr(fd, termios.TCSADRAIN, old_settings)


def tui_select(title: str, options: list[tuple[str, str]]) -> str | None:
    """
    Interactive TUI menu selector.
    `options` is a list of (key_id, label). Returns selected key_id or None if cancelled.
    """
    if not (sys.stdin.isatty() and sys.stdout.isatty()):
        print(f"\n=== {title} ===")
        for idx, (_, label) in enumerate(options, start=1):
            print(f"  [{idx}] {label}")
        print("  [0] 退出")
        raw = input("请输入选项编号: ").strip()
        if raw in ("0", "q", "Q", ""):
            return None
        if raw.isdigit() and 1 <= int(raw) <= len(options):
            return options[int(raw) - 1][0]
        return None

    enable_windows_vt_mode()

    cursor = 0
    total = len(options)

    def render() -> None:
        lines = [
            "==================================================",
            f"  {title}",
            "==================================================",
        ]
        for i, (_, label) in enumerate(options):
            num = i + 1
            if i == cursor:
                lines.append(f"\x1b[36m  > [{num}] {label}\x1b[0m")
            else:
                lines.append(f"    [{num}] {label}")
        lines.append("--------------------------------------------------")
        lines.append("  ↑/↓ 选择 | Enter 确认 | 数字键直达 | q/Esc 退出")
        sys.stdout.write("\x1b[2J\x1b[H" + "\n".join(lines) + "\n")
        sys.stdout.flush()

    render()
    while True:
        key = _read_key()
        if key in ("UP", "k", "K", "w", "W"):
            cursor = (cursor - 1) % total
            render()
        elif key in ("DOWN", "j", "J", "s", "S"):
            cursor = (cursor + 1) % total
            render()
        elif key == "ENTER":
            return options[cursor][0]
        elif key in ("q", "Q", "ESC", "0"):
            return None
        elif key.isdigit() and 1 <= int(key) <= total:
            return options[int(key) - 1][0]


def run_tui(args: argparse.Namespace) -> list[str] | None:
    """Launch interactive TUI to choose build target."""
    menu_options = [
        ("dev", "PC 调试运行 (tauri dev + WebView2 CDP)"),
        ("pc", "PC 端"),
        ("android_adb", "安卓端 (编译 + adb 自动安装)"),
        ("web", "Web 端 (前后端分离)"),
        ("all", "全部编译 (PC + 安卓 + Web)"),
    ]
    choice = tui_select("TradeReview 编译目标选择", menu_options)
    if choice is None:
        return None

    print()
    if choice == "android_adb":
        args.adb_install = True
        targets = ["android"]
        try:
            adb_bin = resolve_adb()
            devices = get_connected_adb_devices(adb_bin)
            if len(devices) > 1:
                dev_opts = [(d, f"Android 设备: {d}") for d in devices]
                picked = tui_select("检测到多台设备，请选择 adb 安装目标", dev_opts)
                if picked is None:
                    return None
                args.adb_device = picked
        except FileNotFoundError:
            pass
    elif choice == "all":
        targets = ["pc", "android", "web"]
    else:
        targets = [choice]

    return targets


def main() -> int:
    args = parse_args()
    out_dir = Path(args.out_dir)

    cli_targets = list(args.targets) + list(args.opt_targets or [])
    try:
        if args.tui or (len(sys.argv) == 1 and not cli_targets):
            selected = run_tui(args)
            if not selected:
                log_info("已取消编译。")
                return 0
            targets = selected
        else:
            targets = cli_targets or ["all"]
            if "all" in targets:
                targets = ["pc", "android", "web"]
            else:
                targets = list(dict.fromkeys(targets))

        if args.clean:
            clean_outputs(out_dir)

        handlers = {
            "dev": run_dev,
            "pc": build_pc,
            "android": build_android,
            "web": build_web,
            "web-frontend": build_web_frontend,
            "web-backend": build_web_backend,
        }

        for target in targets:
            handlers[target](args)
    except KeyboardInterrupt:
        print()
        log_info("已取消编译。")
        return 0
    except subprocess.CalledProcessError as exc:
        log_error(f"命令执行失败 (退出码 {exc.returncode}): {exc.cmd}")
        return exc.returncode or 1
    except Exception as exc:
        log_error(str(exc))
        return 1

    log_ok("所有指定目标处理完成。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
