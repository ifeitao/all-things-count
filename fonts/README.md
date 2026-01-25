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
