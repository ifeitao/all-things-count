#!/usr/bin/env node
/**
 * 防抖机制 - 避免短时间内多次触发
 */

/**
 * 创建防抖函数
 * @param {number} delay - 防抖延迟时间（毫秒）
 * @returns {Function} 防抖后的函数
 */
function createDebouncer(delay = 1000) {
  let timeout = null;
  let pendingPromise = null;

  return function debounced(callback) {
    // 清除之前的定时器
    if (timeout) {
      clearTimeout(timeout);
      timeout = null;
    }

    // 创建新的 Promise
    pendingPromise = new Promise((resolve, reject) => {
      timeout = setTimeout(async () => {
        try {
          await callback();
          resolve();
        } catch (error) {
          reject(error);
        } finally {
          timeout = null;
          pendingPromise = null;
        }
      }, delay);
    });

    return pendingPromise;
  };
}

module.exports = { createDebouncer };
