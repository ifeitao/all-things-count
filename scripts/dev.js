#!/usr/bin/env node
/**
 * 开发模式启动器
 * 同时启动文件监听器和 Quarto 预览服务器
 */

const { spawn } = require('child_process');
const path = require('path');
const { watchLogger } = require('./watcher/logger');

class DevServer {
  constructor() {
    this.processes = [];
  }

  /**
   * 启动开发模式
   */
  async start() {
    watchLogger.section('🚀 启动开发模式');

    try {
      // 确保字体文件存在
      watchLogger.info('📝 检查字体文件...');
      await this.ensureFonts();

      // 启动文件监听器
      await this.startWatcher();

      // 等待一段时间后启动预览服务器
      await this.sleep(2000);
      await this.startPreview();

      watchLogger.success('✅ 开发模式已启动');
      watchLogger.info('⌨️  按 Ctrl+C 停止所有服务');
      watchLogger.info('');

      // 保持进程运行
      await this.keepAlive();

    } catch (error) {
      watchLogger.error(`启动失败: ${error.message}`);
      this.stop();
      process.exit(1);
    }
  }

  /**
   * 确保字体文件存在
   */
  async ensureFonts() {
    try {
      const { ensureFonts } = require('./ensure-fonts');
      ensureFonts();
    } catch (error) {
      watchLogger.warn(`字体检查警告: ${error.message}`);
      // 不阻塞启动，字体文件可以稍后处理
    }
  }

  /**
   * 启动文件监听器
   */
  startWatcher() {
    watchLogger.info('📡 启动文件监听器...');

    const watcher = spawn('node', [path.join(__dirname, 'watch-excalidraw.js')], {
      stdio: 'pipe',
      cwd: path.join(__dirname, '..')
    });

    watcher.stdout.on('data', (data) => {
      const output = data.toString().trim();
      if (output) {
        // 过滤掉一些重复的标题行
        if (!output.includes('='.repeat(70))) {
          watchLogger.info(`[监听器] ${output}`);
        } else {
          console.log(output);
        }
      }
    });

    watcher.stderr.on('data', (data) => {
      const error = data.toString().trim();
      if (error) {
        watchLogger.error(`[监听器错误] ${error}`);
      }
    });

    watcher.on('close', (code) => {
      if (code !== 0) {
        watchLogger.error(`监听器意外退出，退出码: ${code}`);
      }
    });

    this.processes.push(watcher);
  }

  /**
   * 启动预览服务器
   */
  startPreview() {
    watchLogger.info('🌐 启动 Quarto 预览服务器...');

    const preview = spawn('quarto', ['preview'], {
      stdio: 'pipe',
      cwd: path.join(__dirname, '..')
    });

    preview.stdout.on('data', (data) => {
      const output = data.toString().trim();
      if (output) {
        // 过滤掉一些常见的 Quarto 输出
        if (!output.includes('Watching') && !output.includes('Listening')) {
          watchLogger.info(`[Quarto] ${output}`);
        } else {
          console.log(output);
        }
      }
    });

    preview.stderr.on('data', (data) => {
      const output = data.toString().trim();
      if (output) {
        // 过滤掉一些常见的 Quarto 输出
        if (!output.includes('Watching') && !output.includes('Listening') && !output.includes('DONE') && !output.includes('Preparing')) {
          watchLogger.info(`[Quarto] ${output}`);
        } else {
          console.log(output);
        }
      }
    });

    preview.on('close', (code) => {
      if (code !== 0) {
        watchLogger.error(`Quarto 预览服务器意外退出，退出码: ${code}`);
      }
      this.stop();
    });

    this.processes.push(preview);
  }

  /**
   * 保持进程运行
   */
  keepAlive() {
    return new Promise((resolve) => {
      process.on('SIGINT', () => {
        this.stop();
        resolve();
      });

      process.on('SIGTERM', () => {
        this.stop();
        resolve();
      });
    });
  }

  /**
   * 停止所有进程
   */
  stop() {
    watchLogger.section('⏹️  正在停止所有服务...');

    this.processes.forEach((process, index) => {
      watchLogger.info(`停止进程 ${index + 1}...`);
      process.kill('SIGTERM');

      // 强制杀死未响应的进程
      setTimeout(() => {
        if (!process.killed) {
          process.kill('SIGKILL');
        }
      }, 5000);
    });

    watchLogger.success('✅ 所有服务已停止');

    process.exit(0);
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// 启动开发模式
const devServer = new DevServer();
devServer.start();
