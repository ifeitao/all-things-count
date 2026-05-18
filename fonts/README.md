# 字体目录

本目录包含项目所需的字体文件。

## 自动管理

字体文件通过 `npm run ensure-fonts` 脚本自动下载和管理。

### 触发条件

在以下情况下会自动检查并下载字体：
- 运行 `npm run dev` 启动开发服务器
- 运行 `npm run build` 或其他构建命令
- 直接运行 `npm run ensure-fonts`

### 字体列表

- **Excalifont** (excalifont.woff2)
  - 用途：Excalidraw 图表的中文字体
  - 来源：https://github.com/excalidraw/excalidraw
  - 大小：约 291KB

## PDF 字体说明（Quarto / XeLaTeX）

- 当前项目默认使用以下字体：
  - `mainfont`: `LXGW WenKai`
  - `sansfont`: `Heiti SC`
  - `monofont`: `SarasaMonoSC`（通过本地字体文件路径加载）
  - `CJKmainfont`: `LXGW WenKai`
  - `CJKsansfont`: `Heiti SC`

说明：`CJKmonofont` 未单独指定，避免 XeLaTeX 模板在该项上忽略路径参数导致字体查找失败。

- `npm run ensure-fonts` 现在会自动下载 Sarasa Mono SC（Regular / Bold / Italic / BoldItalic）到本目录下 `fonts/sarasa/`，并自动复制到 `~/Library/Fonts`。
- PDF 渲染通过 `_quarto.yml` 中的 `Path=fonts/sarasa/` 显式加载字体文件，不依赖系统字体名匹配。

## 版本控制

字体文件已加入 `.gitignore`，**不会**提交到 Git 仓库。

新环境部署时，只需运行：
```bash
npm run ensure-fonts
```

或直接运行开发/构建命令，字体会自动下载。

## 手动下载

如需手动下载或更新字体：
```bash
npm run ensure-fonts
```

## 故障排除

如果字体下载失败：
1. 检查网络连接
2. 检查 curl 命令是否可用
3. 检查 GitHub 仓库是否可访问
4. 手动下载字体文件到本目录
