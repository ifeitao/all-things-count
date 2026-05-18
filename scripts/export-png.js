#!/usr/bin/env node
/**
 * PNG 导出脚本
 * 使用 @moona3k/excalidraw-export 导出高质量 PNG (2x 分辨率)
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const CHAPTERS_DIR = path.join(__dirname, '..', 'chapters');
const BUILT_ASSETS_DIR = path.join(__dirname, '..', 'built_assets');

// Helper to recursively find files
function getFiles(dir, ext, fileList = []) {
  const files = fs.readdirSync(dir);
  files.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      if (file !== 'node_modules' && file !== '.git') {
        getFiles(filePath, ext, fileList);
      }
    } else {
      if (path.extname(file) === ext) {
        fileList.push(filePath);
      }
    }
  });
  return fileList;
}

/**
 * 处理单个 .excalidraw 文件
 */
function processFile(filePath) {
  const fileName = path.basename(filePath, '.excalidraw');
  const parentDir = path.dirname(filePath);
  const slug = path.basename(parentDir);

  try {
    // Create output directory if needed
    const outputDir = path.join(BUILT_ASSETS_DIR, slug);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const outputPath = path.join(outputDir, `${fileName}.png`);

    console.log(`[导出] ${slug}/${fileName}.excalidraw -> built_assets/${slug}/${fileName}.png`);

    // Use @moona3k/excalidraw-export to export.
    // --scale 2 for 2x resolution
    const cmd = `npx --yes @moona3k/excalidraw-export "${filePath}" --output "${outputPath}" --scale 2`;

    execSync(cmd, {
      stdio: 'pipe',
      timeout: 60000 // 60 second timeout per file
    });

    console.log(`[OK] ✓ ${slug}/${fileName}.png`);
    return true;
  } catch (e) {
    const details = e.stderr ? e.stderr.toString().trim() : '';
    console.log(`[FAIL] ✗ ${fileName}: ${e.message}`);
    if (details) {
      console.log(details);
    }
    return false;
  }
}

/**
 * 主函数
 */
function main() {
  console.log('='.repeat(70));
  console.log('Excalidraw PNG 导出工具');
  console.log('='.repeat(70));
  console.log('');

  console.log('');

  const files = getFiles(CHAPTERS_DIR, '.excalidraw');
  console.log(`找到 ${files.length} 个 .excalidraw 文件\n`);

  if (files.length === 0) {
    console.log('No files to process.');
    return;
  }

  let success = 0;
  let failed = 0;

  for (const file of files) {
    if (processFile(file)) {
      success++;
    } else {
      failed++;
    }
  }

  console.log('\n' + '='.repeat(70));
  console.log(`导出完成！成功: ${success}, 失败: ${failed}`);
  console.log('='.repeat(70));

  if (success > 0) {
    console.log('\n提示: PNG文件已导出到 built_assets/ 目录');
    console.log('      可以在 Quarto 文档中引用这些文件');
  }
}

main();
