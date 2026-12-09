import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import type { ParseResult } from './types';

/** Receipts stay readable at this width; bigger photos only slow the upload. */
const MAX_WIDTH = 1400;
/** Give up on a scan after this long, so the screen never hangs. */
const TIMEOUT_MS = 60_000;

/** Shrink and re-encode a photo as JPEG, returning base64 ready to send. */
export async function prepareImage(uri: string, width?: number) {
  const ctx = ImageManipulator.manipulate(uri);
  if (!width || width > MAX_WIDTH) ctx.resize({ width: MAX_WIDTH, height: null });
  const ref = await ctx.renderAsync();
  const out = await ref.saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG });
  if (!out.base64) throw new Error('Couldn’t read that photo. Try another one.');
  return { base64: out.base64, mimeType: 'image/jpeg' };
}

/** Send the image to our server route, which asks Claude to read it. */
export async function parseReceipt(
  image: { base64: string; mimeType: string } | { base64: string; mimeType: string }[],
  preferences: string[]
): Promise<ParseResult> {
  const images = Array.isArray(image) ? image : [image];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch('/api/parse', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ images, preferences }),
      signal: controller.signal,
    });
    let data: (ParseResult & { error?: string }) | null = null;
    try {
      data = await res.json();
    } catch {
      // non-JSON response, handled below
    }
    if (!res.ok || !data) {
      throw new Error(data?.error ?? 'Couldn’t reach PanTree’s server. Is Expo still running?');
    }
    return data;
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      throw new Error('That took too long. Check your connection and try again.');
    }
    if (e instanceof TypeError) {
      throw new Error('Couldn’t reach PanTree’s server. Check your Wi-Fi and that Expo is running.');
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
