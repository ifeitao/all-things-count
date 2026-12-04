#!/usr/bin/env python3
"""把这本书构建成可以在线阅读的网页版，发布到 GitHub Pages；
EPUB / PDF 作为 GitHub Release 的附件。

  python3 scripts/web.py build            # 导出插图 → 渲染 HTML → 压图（+EPUB）
  python3 scripts/web.py pages            # build，然后把纯网页版推到 gh-pages 分支
  python3 scripts/web.py release v2026.12 # build，然后把 EPUB/PDF 传到 GitHub Release
  python3 scripts/web.py serve            # 本地起个静态服务预览 _output（127.0.0.1:8123）

构建顺序是有原因的：
  1. .excalidraw 源文件要先导出成 PNG（scripts/export-png.js），excalidraw.lua 会把引用改写成
     /built_assets/<slug>/<file>.png；
  2. Quarto 渲染时第 13 章的 python 代码块要执行（画直方图），所以 jupyter 必须在 PATH 上——
     项目自带的 .venv 就为这个存在（uv venv --system-site-packages + uv pip install jupyter）；
  3. 渲染完再压图：书里有 2400×1792、3168×1344 这种手机翻拍稿，原样 10MB 一张。
"""

import argparse
import os
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "_output")
EPUB_DIR = os.path.join(ROOT, "_output-epub")
PDF_DIR = os.path.join(ROOT, "_output-pdf")
RELEASES = os.path.join(ROOT, "_release")      # 只有发布附件（EPUB/PDF），不进网页版
STAGE = os.path.join(ROOT, "_pages-stage")
VENV_BIN = os.path.join(ROOT, ".venv", "bin")

ASSET_EPUB = "all-things-count.epub"          # 附件用 ASCII 名，下载链接才不乱码
ASSET_PDF = "all-things-count.pdf"

# 压图阈值：超过这个体积的 PNG 才处理
BIG_PNG_BYTES = 250 * 1024
MAX_WIDTH = 1600
JPEG_QUALITY = 82


def run(cmd, **kw):
    print("$ " + " ".join(cmd) if isinstance(cmd, list) else "$ " + cmd)
    env = dict(os.environ)
    if os.path.isdir(VENV_BIN):
        env["PATH"] = VENV_BIN + os.pathsep + env.get("PATH", "")
    subprocess.run(cmd, cwd=ROOT, check=True, env=env, **kw)


def export_pngs():
    run(["npm", "run", "export:png"])


def render_html():
    run(["quarto", "render", "--to", "html"])


def _single_artifact(folder, ext):
    found = [f for f in os.listdir(folder) if f.endswith(ext)]
    if not found:
        raise SystemExit("%s 里没找到 %s 文件" % (folder, ext))
    return os.path.join(folder, found[0])


def render_epub():
    """单独渲染 EPUB 到临时目录：`quarto render --to <单个格式>` 会清空输出目录，
    所以不能和 HTML 混在同一次渲染里。"""
    if os.path.isdir(EPUB_DIR):
        shutil.rmtree(EPUB_DIR)
    run(["quarto", "render", "--to", "epub", "--output-dir", EPUB_DIR])
    os.makedirs(RELEASES, exist_ok=True)
    dst = os.path.join(RELEASES, ASSET_EPUB)
    shutil.copy2(_single_artifact(EPUB_DIR, ".epub"), dst)
    optimize_epub(dst)
    print("  epub → %s (%.1f MB)" % (ASSET_EPUB, os.path.getsize(dst) / 1e6))


def render_pdf():
    """PDF 走 typst（本机装了 typst；xelatex 那套要 TinyTeX，没装）。"""
    if os.path.isdir(PDF_DIR):
        shutil.rmtree(PDF_DIR)
    run(["quarto", "render", "--to", "typst", "--output-dir", PDF_DIR])
    os.makedirs(RELEASES, exist_ok=True)
    dst = os.path.join(RELEASES, ASSET_PDF)
    shutil.copy2(_single_artifact(PDF_DIR, ".pdf"), dst)
    print("  pdf  → %s (%.1f MB)" % (ASSET_PDF, os.path.getsize(dst) / 1e6))


def optimize_epub(path):
    """EPUB 里是同一批原图（书里两张手机翻拍稿 10MB 一张），不压的话整本 25MB。
    只在压缩后更小时替换，文件名和引用都不动，所以不会破坏 OPF 清单。"""
    import io
    import zipfile

    try:
        from PIL import Image
    except ImportError:
        return

    tmp = path + ".tmp"
    saved = 0
    try:
        with zipfile.ZipFile(path) as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
            for item in zin.infolist():
                data = zin.read(item.filename)
                if item.filename.lower().endswith((".png", ".jpg", ".jpeg")) and len(data) > BIG_PNG_BYTES:
                    try:
                        im = Image.open(io.BytesIO(data))
                        im.load()
                    except Exception:
                        pass
                    else:
                        if im.size[0] > MAX_WIDTH:
                            h = round(im.size[1] * MAX_WIDTH / im.size[0])
                            im = im.resize((MAX_WIDTH, h), Image.Resampling.LANCZOS)
                        buf = io.BytesIO()
                        if item.filename.lower().endswith(".png"):
                            im.save(buf, "PNG", optimize=True)
                        else:
                            im.convert("RGB").save(buf, "JPEG", quality=JPEG_QUALITY,
                                                   optimize=True, progressive=True)
                        new = buf.getvalue()
                        if len(new) < len(data):
                            saved += len(data) - len(new)
                            data = new
                info = zipfile.ZipInfo(item.filename, date_time=item.date_time)
                info.compress_type = (zipfile.ZIP_STORED if item.filename == "mimetype"
                                      else zipfile.ZIP_DEFLATED)
                info.external_attr = item.external_attr
                zout.writestr(info, data)
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)
    if saved:
        print("  epub 图片瘦身 %.1f MB" % (saved / 1e6))


def optimize_images():
    """把书里的大 PNG 压到适合网页的体积。

    翻拍/截图类（不透明、颜色多）转 JPEG；线稿与带透明背景的图只缩尺寸、保留 PNG。
    转格式后要把 _output 里所有 html 的引用一起改掉，否则图会 404。
    """
    try:
        from PIL import Image
    except ImportError:
        print("  ! 没有 Pillow，跳过压图")
        return

    renamed = {}
    saved_before = saved_after = 0

    for dirpath, _, files in os.walk(OUT):
        for name in files:
            if not name.lower().endswith(".png"):
                continue
            path = os.path.join(dirpath, name)
            size = os.path.getsize(path)
            if size < BIG_PNG_BYTES:
                continue
            try:
                im = Image.open(path)
                im.load()
            except Exception as e:
                print("  ! %s 打不开：%s" % (name, e))
                continue

            width, height = im.size
            alpha_min = 255
            if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
                alpha_min = im.convert("RGBA").getchannel("A").getextrema()[0]

            needs_resize = width > MAX_WIDTH
            if needs_resize:
                new_h = round(height * MAX_WIDTH / width)
                im = im.resize((MAX_WIDTH, new_h), Image.Resampling.LANCZOS)

            if alpha_min == 255:
                # 不透明：转 JPEG
                flat = im.convert("RGB")
                target = os.path.splitext(path)[0] + ".jpg"
                flat.save(target, "JPEG", quality=JPEG_QUALITY, optimize=True, progressive=True)
                new_path = target
            else:
                new_path = path
                im.save(new_path, "PNG", optimize=True)

            after = os.path.getsize(new_path)
            if after >= size and not needs_resize:
                if new_path != path:
                    os.remove(new_path)
                continue

            if new_path != path:
                os.remove(path)
                rel_old = os.path.relpath(path, OUT)
                rel_new = os.path.relpath(new_path, OUT)
                renamed[os.path.basename(path)] = os.path.basename(new_path)
                print("  %s → %s  %.1f MB → %.0f KB" % (rel_old, rel_new, size / 1e6, after / 1024))
            else:
                print("  %s  缩到 %dpx  %.1f MB → %.0f KB"
                      % (os.path.relpath(path, OUT), MAX_WIDTH, size / 1e6, after / 1024))
            saved_before += size
            saved_after += after

    if renamed:
        for dirpath, _, files in os.walk(OUT):
            for name in files:
                if not name.endswith((".html", ".css", ".json")):
                    continue
                path = os.path.join(dirpath, name)
                with open(path, encoding="utf-8") as f:
                    text = f.read()
                new_text = text
                for old, new in renamed.items():
                    new_text = new_text.replace(old, new)
                if new_text != text:
                    with open(path, "w", encoding="utf-8") as f:
                        f.write(new_text)
        print("  改写引用：%s" % ", ".join(sorted(renamed)))

    if saved_before:
        print("  图片合计 %.1f MB → %.1f MB" % (saved_before / 1e6, saved_after / 1e6))

    total = sum(os.path.getsize(os.path.join(d, f))
                for d, _, fs in os.walk(OUT) for f in fs)
    print("  整站 %.1f MB" % (total / 1e6))


def is_stale():
    """_output 是否比书稿旧。站点仓库发布时会先跑 build --if-stale，
    只改了首页文案的提交不该等 Quarto 重排整本书。"""
    marker = os.path.join(OUT, "index.html")
    if not os.path.isfile(marker):
        return True
    built_at = os.path.getmtime(marker)

    skip_dirs = {".git", "node_modules", ".venv", "built_assets", "_output",
                 "_output-epub", "_output-pdf", "_pages-stage", ".quarto"}
    exts = {".qmd", ".yml", ".css", ".lua", ".typ", ".excalidraw",
            ".png", ".jpg", ".jpeg"}

    for base, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in skip_dirs]
        for name in files:
            if os.path.splitext(name)[1].lower() in exts:
                if os.path.getmtime(os.path.join(base, name)) > built_at:
                    print("  需要重建：%s 比 _output 新" % os.path.relpath(
                        os.path.join(base, name), ROOT))
                    return True
    return False


def build(with_epub=True, with_pdf=False, if_stale=False):
    if if_stale and not is_stale():
        print("  _output 是最新的，跳过渲染")
        return
    export_pngs()
    render_html()
    if with_epub:
        render_epub()
    if with_pdf:
        render_pdf()
    optimize_images()


def publish_pages():
    """把纯网页版（不含 EPUB）推到 gh-pages 分支，GitHub Pages 从那里发布。

    站点里所有链接都是相对路径（连 excalidraw.lua 生成的图也是 ../../built_assets/…），
    所以放在 /all-things-count/ 这种子路径下也不会坏。
    """
    build(with_epub=False)
    if os.path.isdir(STAGE):
        shutil.rmtree(STAGE)
    os.makedirs(STAGE)

    subprocess.run(["rsync", "-a", "--exclude", "*.epub", OUT + "/", STAGE + "/"], check=True)
    open(os.path.join(STAGE, ".nojekyll"), "w").close()

    git = ["git", "-C", STAGE]
    run(git + ["init", "-q", "-b", "gh-pages"])
    run(git + ["add", "-A"])
    run(git + ["-c", "user.name=易飞滔", "-c", "user.email=ifeitao@users.noreply.github.com",
               "commit", "-q", "-m", "web: 在线阅读版（quarto html）"])
    run(git + ["push", "-f", "https://github.com/ifeitao/all-things-count.git", "gh-pages"])
    print("  pushed → gh-pages")


def publish_release(tag):
    """EPUB / PDF 挂到 GitHub Release；网页上那两个下载链接指向 latest/download/<文件名>。"""
    build(with_epub=True, with_pdf=True)
    assets = [os.path.join(RELEASES, ASSET_EPUB), os.path.join(RELEASES, ASSET_PDF)]
    for a in assets:
        if not os.path.isfile(a):
            raise SystemExit("缺少附件：%s" % a)
    notes = "《万物皆有数：程序员爸爸的亲子逻辑手稿》—— 在线版 https://yifeitao.com/all-things-count/"
    exists = subprocess.run(["gh", "release", "view", tag], cwd=ROOT,
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode == 0
    if exists:
        run(["gh", "release", "upload", tag, *assets, "--clobber"])
    else:
        run(["gh", "release", "create", tag, *assets, "--title", tag, "--notes", notes])
    print("  release → https://github.com/ifeitao/all-things-count/releases/tag/%s" % tag)


def serve():
    port = "8123"
    print("  http://127.0.0.1:%s/  (Ctrl-C 结束)" % port)
    subprocess.run([sys.executable, "-m", "http.server", port, "--bind", "127.0.0.1"], cwd=OUT)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("action", choices=["build", "pages", "release", "serve"])
    ap.add_argument("tag", nargs="?", default="v2026.12", help="release 用的 tag")
    ap.add_argument("--no-epub", action="store_true", help="build 时跳过 EPUB")
    ap.add_argument("--if-stale", action="store_true",
                    help="build 时只在书稿比 _output 新才重建（站点发布用）")
    args = ap.parse_args()

    if args.action == "build":
        build(with_epub=not args.no_epub, if_stale=args.if_stale)
    elif args.action == "pages":
        publish_pages()
    elif args.action == "release":
        publish_release(args.tag)
    else:
        serve()


if __name__ == "__main__":
    main()
