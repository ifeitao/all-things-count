# 万物皆有数 · Parent Loop

《万物皆有数：程序员爸爸的亲子逻辑手稿》—— 用父子对话讲生活里的数学，
从世界杯赛制、电影评分一直到青蛙上楼梯和一块半面包的热量。

- **在线阅读**：<https://ifeitao.github.io/parent-loop/>
- **离线下载**：[EPUB / PDF](https://github.com/ifeitao/parent-loop/releases/latest)（手机、电子书阅读器、打印）
- **许可**：[CC-BY-4.0](LICENSE)，署名即可自由分享与改编

## 这本书怎么来的

家里老大问「为什么世界杯要踢 64 场」，爸爸没有直接给答案，而是一路反问：
小组赛怎么算、循环赛是几场、淘汰赛为什么每次少一半。这本书是这类对话的整理，
每一章都从一个孩子真会问的问题出发，用他能接住的问题往下走，不急着给公式。

## 写作与构建

正文是 Quarto 书稿（`.qmd`），一张源文件同时产出网页、EPUB 和 PDF。
插图在 Excalidraw 里画，构建时导出 PNG。

```bash
npm install                      # Excalidraw 导出工具链
uv venv --system-site-packages .venv && uv pip install jupyter   # 第 13 章的模拟要跑 python

python3 scripts/web.py build     # 导出插图 → 渲染 HTML → 压图（顺带 EPUB）
python3 scripts/web.py pages     # 把纯网页版推到 gh-pages（GitHub Pages 从那里发布）
python3 scripts/web.py release v2026.12   # EPUB / PDF 传到 GitHub Release
python3 scripts/web.py serve     # 本地预览 http://127.0.0.1:8123/
```

`scripts/dialogue.lua` 把「爸爸：…」「悠悠：…」这类段落标上说话人；
`styles.css` 只作用于网页版（宣纸底、进化绿给爸爸、火种红给悠悠）；
PDF 走 `_typst/custom.typ`（typst，宋体正文 + 黑体标题，A4）。
