/**
 * Stream 工具函数
 */

/**
 * 将异步迭代器转换为数组
 */
export async function streamToArray<T>(
  stream: AsyncIterable<T>
): Promise<T[]> {
  const items: T[] = [];
  for await (const item of stream) {
    items.push(item);
  }
  return items;
}

/**
 * 对流中的每个元素执行回调
 */
export async function streamForEach<T>(
  stream: AsyncIterable<T>,
  callback: (item: T) => void | Promise<void>
): Promise<void> {
  for await (const item of stream) {
    await callback(item);
  }
}

/**
 * 映射流中的元素
 */
 async function* streamMap<T, U>(
  stream: AsyncIterable<T>,
  callback: (item: T) => U | Promise<U>
): AsyncIterable<U> {
  for await (const item of stream) {
    yield await callback(item);
  }
}

/**
 * 过滤流中的元素
 */
export async function* streamFilter<T>(
  stream: AsyncIterable<T>,
  predicate: (item: T) => boolean | Promise<boolean>
): AsyncIterable<T> {
  for await (const item of stream) {
    if (await predicate(item)) {
      yield item;
    }
  }
}
