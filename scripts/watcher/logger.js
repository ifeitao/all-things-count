#!/usr/bin/env node
/**
 * 日志系统 - 为文件监听器提供彩色输出
 */

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m'
};

class WatchLogger {
  constructor() {
    this.verbose = false;
  }

  setVerboseMode(verbose) {
    this.verbose = verbose;
  }

  formatMessage(level, message, color) {
    const timestamp = new Date().toLocaleTimeString();
    return `${colors.gray}[${timestamp}]${colors.reset} ${color}${message}${colors.reset}`;
  }

  error(message) {
    console.error(this.formatMessage('ERROR', message, colors.red));
  }

  warn(message) {
    console.warn(this.formatMessage('WARN', message, colors.yellow));
  }

  info(message) {
    console.info(this.formatMessage('INFO', message, colors.cyan));
  }

  success(message) {
    console.log(this.formatMessage('SUCCESS', message, colors.green));
  }

  debug(message) {
    if (this.verbose) {
      console.log(this.formatMessage('DEBUG', message, colors.dim));
    }
  }

  section(title) {
    console.log('');
    console.log(colors.bright + colors.cyan + '='.repeat(70) + colors.reset);
    console.log(colors.bright + colors.cyan + title + colors.reset);
    console.log(colors.bright + colors.cyan + '='.repeat(70) + colors.reset);
    console.log('');
  }
}

const watchLogger = new WatchLogger();

module.exports = { watchLogger, colors };
