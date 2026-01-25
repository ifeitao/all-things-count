#!/usr/bin/env node
/**
 * 转换任务队列管理器
 * 确保转换任务按顺序执行，避免并发冲突
 */

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const PQueue = require('p-queue').default;
const { watchLogger } = require('./logger');

class WatcherQueue {
  constructor() {
    this.queue = new PQueue({
      concurrency: 1, // 单线程执行，避免冲突
      interval: 500, // 每0.5秒执行一个任务
      intervalCap: 1
    });

    this.processingFiles = new Set();
    this.failedFiles = new Map();
  }

  /**
   * 初始化队列
   */
  async initialize() {
    watchLogger.info('📋 转换队列已初始化');
  }

  /**
   * 添加文件到转换队列
   */
  async addFile(filePath, eventType) {
    const normalizedPath = path.normalize(filePath);

    // 避免重复处理
    if (this.processingFiles.has(normalizedPath)) {
      watchLogger.debug(`⏭️  跳过正在处理的文件: ${path.basename(normalizedPath)}`);
      return;
    }

    this.processingFiles.add(normalizedPath);

    try {
      await this.queue.add(() => this.processFile(normalizedPath, eventType));
    } finally {
      this.processingFiles.delete(normalizedPath);
    }
  }

  /**
   * 处理单个文件转换
   */
  async processFile(filePath, eventType) {
    const fileName = path.basename(filePath, '.excalidraw');
    const parentDir = path.dirname(filePath);
    const slug = path.basename(parentDir);

    watchLogger.info(`🔄 开始转换: ${slug}/${fileName}.excalidraw`);

    const startTime = Date.now();

    try {
      // 使用 export-png-watch.js 进行转换
      await this.runExportScript(filePath);

      const duration = Date.now() - startTime;
      watchLogger.success(`✅ 转换完成 (${duration}ms): ${slug}/${fileName}.png`);

      // 记录成功
      this.failedFiles.delete(filePath);

    } catch (error) {
      const duration = Date.now() - startTime;

      watchLogger.error(`❌ 转换失败 (${duration}ms): ${fileName}`);
      watchLogger.error(`   错误: ${error.message}`);

      // 记录失败
      this.failedFiles.set(filePath, {
        error: error.message,
        timestamp: Date.now()
      });

      // 失败重试（最多3次）
      await this.retryFailedFile(filePath, 1);
    }
  }

  /**
   * 运行导出脚本
   */
  runExportScript(filePath) {
    return new Promise((resolve, reject) => {
      const scriptPath = path.join(__dirname, '..', 'export-png-watch.js');

      const child = spawn('node', [scriptPath, filePath], {
        stdio: 'pipe',
        cwd: path.join(__dirname, '..', '..')
      });

      let stdout = '';
      let stderr = '';

      child.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      child.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      child.on('close', (code) => {
        if (code === 0) {
          resolve(stdout);
        } else {
          reject(new Error(stderr || `进程退出码: ${code}`));
        }
      });

      child.on('error', (error) => {
        reject(error);
      });
    });
  }

  /**
   * 重试失败的文件
   */
  async retryFailedFile(filePath, attempt) {
    const maxRetries = 3;

    if (attempt >= maxRetries) {
      watchLogger.error(`💥 重试次数已用完: ${path.basename(filePath)}`);
      return;
    }

    const fileName = path.basename(filePath, '.excalidraw');
    watchLogger.info(`🔁 重试 ${attempt}/${maxRetries}: ${fileName}`);

    // 等待一段时间后重试
    await new Promise(resolve => setTimeout(resolve, attempt * 1000));

    try {
      await this.runExportScript(filePath);
      watchLogger.success(`✅ 重试成功: ${fileName}`);
    } catch (error) {
      watchLogger.error(`❌ 重试失败: ${error.message}`);
      await this.retryFailedFile(filePath, attempt + 1);
    }
  }

  /**
   * 关闭队列
   */
  async shutdown() {
    watchLogger.info('⏳ 等待队列任务完成...');
    await this.queue.onIdle();
    watchLogger.info('✅ 队列已清空');
  }
}

module.exports = { WatcherQueue };
