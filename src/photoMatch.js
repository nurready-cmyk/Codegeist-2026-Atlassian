import { createHash } from 'node:crypto';
import { get, set } from './store.js';

/**
 * Warns the reviewer when a photo was already used in this project.
 * Exact: the same bytes (computed here). Similar: a 256-bit picture fingerprint computed by the
 * proof page, which also matches forwarded, resized or re-compressed copies. Advisory only:
 * it never rejects, and a re-shot or cropped picture is not detected.
 */
const KEEP = 400;
const NEAR = 20; // of 256 bits
const MIN_DETAIL = 20; // an almost flat picture says nothing

const ones = (n) => { let c = 0; for (; n; n &= n - 1n) c++; return c; };
const toBits = (hex) => BigInt(`0x${hex}`);

export function similarPrints(a, b) {
  const x = toBits(a), y = toBits(b);
  return ones(x ^ y) <= Math.min(NEAR, (ones(x) + ones(y)) / 6);
}

const usable = (print) => /^[0-9a-f]{64}$/.test(print) && ones(toBits(print)) >= MIN_DETAIL;

/** Returns the earlier use of this photo (or null), then remembers this one. */
export async function matchPhoto(projectKey, { bytes, fingerprint, aKey }) {
  const sha = createHash('sha256').update(bytes).digest('hex');
  const print = usable(String(fingerprint || '')) ? fingerprint : '';
  const key = `photos:${projectKey}`;
  const seen = await get(key, []);

  const newestFirst = [...seen].reverse();
  const exact = newestFirst.find((s) => s.sha === sha);
  const found = exact || (print ? newestFirst.find((s) => s.print && similarPrints(print, s.print)) : null);

  await set(key, [...seen, { sha, print, aKey, at: new Date().toISOString() }].slice(-KEEP));
  return found ? { aKey: found.aKey, at: found.at, exact: Boolean(exact) } : null;
}
