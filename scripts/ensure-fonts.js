#!/usr/bin/env node
/**
 * 字体自动下载脚本
 * 检查并下载项目所需的字体文件
 * 如果字体已存在，则跳过下载
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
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

const SARASA_CONFIG = {
  name: 'Sarasa Mono SC',
  releaseUrl:
    'https://github.com/be5invis/Sarasa-Gothic/releases/download/v1.0.37/SarasaMono-TTF-1.0.37.zip',
  files: [
    'SarasaMonoSC-Regular.ttf',
    'SarasaMonoSC-Bold.ttf',
    'SarasaMonoSC-Italic.ttf',
    'SarasaMonoSC-BoldItalic.ttf'
  ],
  targetDir: 'fonts/sarasa',
  installToSystem: true
};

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
  if (!fileExists(filePath) || getFileSize(filePath) <= 0) {
    return false;
  }

  // 基础文件头校验，避免把 HTML 页面误当作字体文件。
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.ttf' || ext === '.otf' || ext === '.woff2') {
    try {
      const fd = fs.openSync(filePath, 'r');
      const header = Buffer.alloc(8);
      fs.readSync(fd, header, 0, 8, 0);
      fs.closeSync(fd);

      if (ext === '.woff2') {
        return header.subarray(0, 4).toString('ascii') === 'wOF2';
      }

      const tag = header.subarray(0, 4).toString('ascii');
      const isTrueType =
        header[0] === 0x00 &&
        header[1] === 0x01 &&
        header[2] === 0x00 &&
        header[3] === 0x00;
      const isOpenType = tag === 'OTTO';
      const isTtc = tag === 'ttcf';
      return isTrueType || isOpenType || isTtc;
    } catch {
      return false;
    }
  }

  if (!font.checksum) {
    return true;
  }

  // 如果提供了校验和，可以在这里验证
  // 这里简化处理，只检查文件存在和大小
  return true;
}

/**
 * 安装字体到系统用户字体目录（macOS: ~/Library/Fonts）
 */
function installToSystemFonts(localFontPath) {
  const userFontsDir = path.join(os.homedir(), 'Library', 'Fonts');
  const targetPath = path.join(userFontsDir, path.basename(localFontPath));

  try {
    if (!fs.existsSync(userFontsDir)) {
      fs.mkdirSync(userFontsDir, { recursive: true });
    }

    const needCopy =
      !fileExists(targetPath) ||
      getFileSize(targetPath) !== getFileSize(localFontPath);

    if (!needCopy) {
      log(`  ✓ 系统已安装: ${path.basename(localFontPath)}`, 'green');
      return true;
    }

    fs.copyFileSync(localFontPath, targetPath);
    log(`  ✓ 已安装到系统字体目录: ${targetPath}`, 'green');
    return true;
  } catch (error) {
    log(`  ⚠️ 系统字体安装失败: ${error.message}`, 'yellow');
    return false;
  }
}

/**
 * 从官方发布包提取 Sarasa Mono SC 指定字重
 */
function ensureSarasaFonts(projectRoot) {
  const targetDir = path.join(projectRoot, SARASA_CONFIG.targetDir);
  const needed = SARASA_CONFIG.files.map((fileName) => ({
    fileName,
    absPath: path.join(targetDir, fileName)
  }));

  log(`📝 检查字体: ${SARASA_CONFIG.name}`, 'cyan');

  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
    log(`  ✓ 创建目录: ${SARASA_CONFIG.targetDir}`, 'green');
  }

  const invalidFiles = needed.filter(({ absPath }) =>
    !validateFont(absPath, { checksum: null })
  );

  if (invalidFiles.length > 0) {
    log(`  ⬇️ 检测到缺失或损坏文件，开始下载官方包...`, 'yellow');

    const zipPath = path.join(os.tmpdir(), 'SarasaMono-TTF-1.0.37.zip');
    if (!downloadFile(SARASA_CONFIG.releaseUrl, zipPath)) {
      log('  ❌ Sarasa 官方包下载失败', 'red');
      return false;
    }

    try {
      const filesArg = SARASA_CONFIG.files
        .map((name) => `"${name}"`)
        .join(' ');
      const cmd = `unzip -jo "${zipPath}" ${filesArg} -d "${targetDir}"`;
      execSync(cmd, { stdio: 'inherit' });
      log('  ✓ 已从官方包提取所需字体文件', 'green');
      fs.unlinkSync(zipPath);
    } catch (error) {
      log(`  ❌ 提取 Sarasa 字体失败: ${error.message}`, 'red');
      return false;
    }
  } else {
    log('  ✓ 本地 Sarasa 字体文件完整', 'green');
  }

  let ok = true;
  for (const { fileName, absPath } of needed) {
    if (!validateFont(absPath, { checksum: null })) {
      log(`  ❌ 字体文件无效: ${fileName}`, 'red');
      ok = false;
      continue;
    }

    const size = Math.round(getFileSize(absPath) / 1024);
    log(`  ✓ 可用: ${path.join(SARASA_CONFIG.targetDir, fileName)} (${size}KB)`, 'green');

    if (SARASA_CONFIG.installToSystem) {
      const installed = installToSystemFonts(absPath);
      ok = ok && installed;
    }
  }

  log('');
  return ok;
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

  allDownloaded = ensureSarasaFonts(projectRoot) && allDownloaded;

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
