#!/usr/bin/env node
/**
 * 字体自动下载脚本
 * 检查并下载项目所需的字体文件
 * 如果字体已存在，则跳过下载
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// 字体配置
const FONTS_CONFIG = [
  {
    name: 'Excalifont',
    url: 'https://github.com/excalidraw/excalidraw/raw/master/packages/excalidraw/assets/Fonts/Excalifont/Excalifont.woff2',
    path: 'fonts/excalifont.woff2',
    checksum: null // 可选：添加校验和以验证文件完整性
  }
];

const COLORS = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m'
};

/**
 * 颜色输出
 */
function log(message, color = 'reset') {
  console.log(`${COLORS[color]}${message}${COLORS.reset}`);
}

/**
 * 检查文件是否存在
 */
function fileExists(filePath) {
  try {
    return fs.existsSync(filePath);
  } catch {
    return false;
  }
}

/**
 * 获取文件大小
 */
function getFileSize(filePath) {
  try {
    const stats = fs.statSync(filePath);
    return stats.size;
  } catch {
    return 0;
  }
}

/**
 * 下载文件
 */
function downloadFile(url, outputPath) {
  try {
    // 使用 curl 下载（跨平台兼容性好）
    const cmd = `curl -L "${url}" -o "${outputPath}"`;
    log(`  正在下载: ${url}`, 'cyan');
    execSync(cmd, { stdio: 'inherit' });
    return true;
  } catch (error) {
    log(`  下载失败: ${error.message}`, 'red');
    return false;
  }
}

/**
 * 验证字体文件
 */
function validateFont(filePath, font) {
  if (!font.checksum) {
    return fileExists(filePath) && getFileSize(filePath) > 0;
  }

  // 如果提供了校验和，可以在这里验证
  // 这里简化处理，只检查文件存在和大小
  return fileExists(filePath) && getFileSize(filePath) > 0;
}

/**
 * 主函数：确保字体文件存在
 */
function ensureFonts() {
  log('\n' + '='.repeat(60), 'bright');
  log('🎨 字体文件检查与下载', 'bright');
  log('='.repeat(60), 'bright');
  log('');

  const projectRoot = path.join(__dirname, '..');
  let allDownloaded = true;

  for (const font of FONTS_CONFIG) {
    const fontPath = path.join(projectRoot, font.path);
    const fontDir = path.dirname(fontPath);

    log(`📝 检查字体: ${font.name}`, 'cyan');

    // 创建字体目录（如果不存在）
    if (!fs.existsSync(fontDir)) {
      fs.mkdirSync(fontDir, { recursive: true });
      log(`  ✓ 创建目录: ${font.path}`, 'green');
    }

    // 检查字体是否已存在
    if (fileExists(fontPath)) {
      const size = getFileSize(fontPath);
      log(`  ✓ 已存在: ${font.path} (${Math.round(size / 1024)}KB)`, 'green');

      // 验证文件有效性
      if (!validateFont(fontPath, font)) {
        log(`  ⚠️ 文件损坏，重新下载...`, 'yellow');
        allDownloaded = downloadFile(font.url, fontPath) && allDownloaded;
      }
    } else {
      // 字体不存在，开始下载
      log(`  ⬇️ 不存在，开始下载...`, 'yellow');
      const success = downloadFile(font.url, fontPath);
      allDownloaded = allDownloaded && success;

      if (success) {
        const size = getFileSize(fontPath);
        log(`  ✓ 下载完成: ${font.path} (${Math.round(size / 1024)}KB)`, 'green');
      }
    }

    log('');
  }

  log('='.repeat(60), 'bright');
  if (allDownloaded) {
    log('✅ 所有字体文件已准备就绪！', 'green');
  } else {
    log('⚠️ 部分字体下载失败，请检查网络连接', 'yellow');
  }
  log('='.repeat(60), 'bright');
  log('');

  return allDownloaded;
}

// 如果直接运行此脚本
if (require.main === module) {
  ensureFonts();
}

// 导出函数供其他脚本使用
module.exports = { ensureFonts };
