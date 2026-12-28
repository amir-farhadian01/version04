import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';

/** The files the app shows: photos, videos and PDF. A page or a script is never one of them. */
export type UploadedFileType = { extension: string; mimeType: string };

const TYPES = {
  jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', heic: 'image/heic', avif: 'image/avif',
  mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm',
  pdf: 'application/pdf',
} as const;

/** By the name of a stored file; `jpeg` is in the names of older uploads. */
export function isShownInBrowser(filePath: string): boolean {
  const extension = path.extname(filePath).slice(1).toLowerCase();
  return extension === 'jpeg' || extension in TYPES;
}

const HEIC_BRANDS = new Set(['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'mif1', 'msf1']);
const AVIF_BRANDS = new Set(['avif', 'avis']);
const VIDEO_BRANDS = /^(isom|iso[2-9]|mp4[12]|avc1|dash|M4V |MSNV|3g[p2].)$/;

function extensionOf(head: Buffer): keyof typeof TYPES | null {
  const text = (from: number, to: number) => head.toString('latin1', from, to);
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'jpg';
  if (text(0, 8) === '\x89PNG\r\n\x1a\n') return 'png';
  if (text(0, 6) === 'GIF87a' || text(0, 6) === 'GIF89a') return 'gif';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'webp';
  if (text(0, 5) === '%PDF-') return 'pdf';
  if (head.readUInt32BE(0) === 0x1a45dfa3 && head.includes('webm')) return 'webm';
  if (text(4, 8) === 'ftyp') {
    const brand = text(8, 12);
    if (HEIC_BRANDS.has(brand)) return 'heic';
    if (AVIF_BRANDS.has(brand)) return 'avif';
    if (brand === 'qt  ') return 'mov';
    if (VIDEO_BRANDS.test(brand)) return 'mp4';
  }
  return null;
}

/**
 * Reads the type from the content: the name and the type that a client sends can say anything,
 * and the mobile app sends no type at all.
 */
export function detectUploadedType(head: Buffer): UploadedFileType | null {
  if (head.length < 12) return null;
  const extension = extensionOf(head);
  return extension && { extension, mimeType: TYPES[extension] };
}

export async function readUploadedType(filePath: string): Promise<UploadedFileType | null> {
  const file = await fs.open(filePath, 'r');
  try {
    const head = Buffer.alloc(64);
    const { bytesRead } = await file.read(head, 0, head.length, 0);
    return detectUploadedType(head.subarray(0, bytesRead));
  } finally {
    await file.close();
  }
}

/** `heic` is not here: sharp cannot read it, so the web app asks the phone for a JPEG. */
const CLEANABLE = new Set(['jpg', 'png', 'gif', 'webp', 'avif']);
/** All frames together. More than a phone takes, and a small file cannot ask for all the memory. */
const MOST_PIXELS = 60_000_000;
const LONGEST_QUEUE = 20;

export class PhotoQueueFullError extends Error {}
let queue: Promise<unknown> = Promise.resolve();
let waiting = 0;

/** One photo at a time: sharp uses the threads that every file of the server needs. */
async function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (waiting >= LONGEST_QUEUE) throw new PhotoQueueFullError();
  waiting += 1;
  const mine = queue.then(work);
  queue = mine.catch(() => {});
  try {
    return await mine;
  } finally {
    waiting -= 1;
  }
}

/**
 * Writes a photo again without what the camera added: the file is public, and a phone saves where it was taken.
 * Answers the type of the file as it is now. An AVIF takes very long to write, so it becomes a WebP.
 */
export async function removePhotoDetails(filePath: string, type: UploadedFileType): Promise<UploadedFileType> {
  const { extension } = type;
  if (!CLEANABLE.has(extension)) return type;
  const clean = `${filePath}-clean`;
  return inTurn(async () => {
    try {
      const photo = sharp(filePath, { animated: extension === 'gif' || extension === 'webp', limitInputPixels: MOST_PIXELS })
        .autoOrient().timeout({ seconds: 20 });
      await (extension === 'jpg' ? photo.jpeg({ quality: 88 }) : extension === 'avif' ? photo.webp() : photo).toFile(clean);
      await fs.rename(clean, filePath);
      return extension === 'avif' ? { extension: 'webp', mimeType: TYPES.webp } : type;
    } finally {
      await fs.rm(clean, { force: true });
    }
  });
}
