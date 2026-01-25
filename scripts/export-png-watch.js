#!/usr/bin/env node
/**
 * 监听模式下的 Excalidraw 转换器
 * 专门处理单个文件的转换，用于监听器调用
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const BUILT_ASSETS_DIR = path.join(__dirname, '..', 'built_assets');

/**
 * 转换单个 Excalidraw 文件为 PNG
 */
function convertFile(filePath) {
  const fileName = path.basename(filePath, '.excalidraw');
  const parentDir = path.dirname(filePath);
  const slug = path.basename(parentDir);

  // 创建输出目录
  const outputDir = path.join(BUILT_ASSETS_DIR, slug);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const outputPath = path.join(outputDir, `${fileName}.png`);

  try {
    // 使用 excalidraw-brute-export-cli 进行转换
    const cmd = `npx excalidraw-brute-export-cli --input "${filePath}" --output "${outputPath}" --format png --scale 2`;

    execSync(cmd, {
      stdio: 'pipe',
      timeout: 120000
    });

    console.log(JSON.stringify({
      success: true,
      file: `${slug}/${fileName}.png`,
      message: '转换成功'
    }));

  } catch (error) {
    console.error(JSON.stringify({
      success: false,
      file: `${slug}/${fileName}.excalidraw`,
      error: error.message
    }));
    process.exit(1);
  }
}

// 主逻辑
if (require.main === module) {
  const filePath = process.argv[2];

  if (!filePath) {
    console.error(JSON.stringify({
      success: false,
      error: '缺少文件路径参数'
    }));
    process.exit(1);
  }

  if (!fs.existsSync(filePath)) {
    console.error(JSON.stringify({
      success: false,
      error: `文件不存在: ${filePath}`
    }));
    process.exit(1);
  }

  convertFile(filePath);
}

module.exports = { convertFile };
