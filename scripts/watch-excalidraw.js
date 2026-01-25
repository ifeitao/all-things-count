#!/usr/bin/env node
/**
 * Excalidraw 文件监听器
 * 监听 chapters/ 目录下的 .excalidraw 文件变化，自动触发 PNG 转换
 */

const path = require('path');
const chokidar = require('chokidar');
const PQueue = require('p-queue').default;
const { watchLogger, setVerboseMode } = require('./watcher/logger');
const { createDebouncer } = require('./watcher/debounce');
const { WatcherQueue } = require('./watcher/queue');

const CHAPTERS_DIR = path.join(__dirname, '..', 'chapters');
const WATCH_PATTERNS = [
  path.join(CHAPTERS_DIR, '**/*.excalidraw'),
  `!${path.join(CHAPTERS_DIR, '**/node_modules/**/*.excalidraw')}`,
  `!${path.join(CHAPTERS_DIR, '**/.git/**/*.excalidraw')}`
];

class ExcalidrawWatcher {
  constructor() {
    this.watcher = null;
    this.queue = new WatcherQueue();
    this.debouncer = createDebouncer(1000); // 1秒防抖
    this.isWatching = false;
  }

  /**
   * 启动监听器
   */
  async start() {
    watchLogger.section('🔍 Excalidraw 文件监听器已启动');

    watchLogger.info(`📁 监听目录: ${CHAPTERS_DIR}`);
    watchLogger.info('⌨️  按 Ctrl+C 停止监听');
    watchLogger.info('');

    // 初始化队列
    await this.queue.initialize();

    // 启动文件监听器
    this.watcher = chokidar.watch(WATCH_PATTERNS, {
      persistent: true,
      ignoreInitial: true,
      awaitWriteFinish: {
        stabilityThreshold: 500,
        pollInterval: 100
      }
    });

    // 监听文件变化事件
    this.watcher
      .on('add', (filePath) => this.handleFileChange('added', filePath))
      .on('change', (filePath) => this.handleFileChange('modified', filePath))
      .on('unlink', (filePath) => this.handleFileDelete(filePath))
      .on('error', (error) => {
        watchLogger.error(`监听器错误: ${error.message}`);
      })
      .on('ready', () => {
        this.isWatching = true;
        watchLogger.success('✅ 文件监听器已就绪');
        watchLogger.info('');
      });

    return this;
  }

  /**
   * 处理文件变化
   */
  async handleFileChange(eventType, filePath) {
    const relativePath = path.relative(process.cwd(), filePath);

    watchLogger.info(`📝 检测到文件 ${eventType}: ${relativePath}`);

    // 使用防抖机制，避免短时间内多次触发
    try {
      await this.debouncer(async () => {
        try {
          watchLogger.debug(`🔄 排队转换: ${relativePath}`);
          await this.queue.addFile(filePath, eventType);
        } catch (error) {
          watchLogger.error(`添加到队列失败: ${error.message}`);
          throw error; // 重新抛出错误
        }
      });
    } catch (error) {
      watchLogger.error(`防抖处理失败: ${error.message}`);
    }
  }

  /**
   * 处理文件删除
   */
  handleFileDelete(filePath) {
    const relativePath = path.relative(process.cwd(), filePath);
    watchLogger.warn(`🗑️  文件已删除: ${relativePath}`);
    // 可以选择同时删除对应的 PNG 文件
    // this.queue.removeFile(filePath);
  }

  /**
   * 停止监听器
   */
  async stop() {
    watchLogger.section('⏹️  正在停止文件监听器...');

    if (this.watcher) {
      await this.watcher.close();
    }

    await this.queue.shutdown();

    watchLogger.success('✅ 文件监听器已停止');

    process.exit(0);
  }
}

// 处理进程退出
const watcher = new ExcalidrawWatcher();
process.on('SIGINT', () => watcher.stop());
process.on('SIGTERM', () => watcher.stop());

// 启动监听器
watcher.start().catch((error) => {
  watchLogger.error(`启动监听器失败: ${error.message}`);
  process.exit(1);
});
