import { get, set } from './store.js';

/**
 * Проверка, что байты — реальное изображение (JPEG или PNG) по сигнатуре.
 * Защита от загрузки произвольных файлов под видом фото.
 */
export function isValidImage(bytes) {
  if (!bytes || bytes.length < 4) return false;
  const jpeg = bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF;
  const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47;
  return jpeg || png;
}

/**
 * Простой rate-limit: не более `limit` запросов за `windowMs` внутри одного бюджета.
 * Хранение — KVS; скользящее окно по меткам времени.
 * Бюджеты разделяются по назначению (`view:` — чтение формы, `send:` — приём фото),
 * чтобы обычное обновление страницы точкой не сжигало лимит отправки и наоборот.
 */
export async function rateLimit(bucket, limit = 10, windowMs = 600_000) {
  const key = `rl:${bucket}`;
  const now = Date.now();
  const hits = (await get(key, [])).filter((t) => now - t < windowMs);
  if (hits.length >= limit) return false;
  hits.push(now);
  await set(key, hits);
  return true;
}
