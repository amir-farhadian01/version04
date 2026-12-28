// @vitest-environment node
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import sharp from 'sharp';
import { expect, it } from 'vitest';
import { PhotoQueueFullError, readUploadedType, removePhotoDetails } from './uploadedFile.js';

const picture = () => sharp({ create: { width: 40, height: 20, channels: 3, background: 'red' } });
async function cleaned(content: Buffer) {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'photo-'));
  const file = path.join(folder, 'photo');
  await fs.writeFile(file, content);
  try {
    await removePhotoDetails(file, (await readUploadedType(file))!);
    expect(await fs.readdir(folder)).toEqual(['photo']);
    return await fs.readFile(file);
  } finally {
    await fs.rm(folder, { recursive: true });
  }
}

it.each(['jpeg', 'png', 'webp', 'avif'] as const)('takes the place out of a %s and keeps the photo upright', async (format) => {
  const photo = await picture().withExif({ IFD0: { Make: 'Synthetic' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '43/1 52/1 37/1' } })
    .withMetadata({ orientation: 6 }).toFormat(format).toBuffer();
  expect((await sharp(photo).metadata()).exif).toBeDefined();
  const after = await sharp(await cleaned(photo)).metadata();
  expect(after.exif).toBeUndefined();
  expect(after.format).toBe(format === 'avif' ? 'webp' : format);
  if (format === 'jpeg') expect([after.width, after.height]).toEqual([20, 40]);
});

it('refuses a file that only starts like a photo', async () => {
  await expect(cleaned(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60)]))).rejects.toThrow();
});

it('refuses a small file that opens to a very large picture', async () => {
  const bomb = await sharp({ create: { width: 9000, height: 9000, channels: 3, background: 'red' } }).png().toBuffer();
  await expect(cleaned(bomb)).rejects.toThrow(/pixel limit/);
});

it('refuses more photos than can wait', async () => {
  const photo = await picture().png().toBuffer();
  const results = await Promise.allSettled(Array.from({ length: 25 }, () => cleaned(photo)));
  const refused = results.filter((result) => result.status === 'rejected');
  expect(refused.length).toBeLessThanOrEqual(5);
  for (const { reason } of refused) expect(reason).toBeInstanceOf(PhotoQueueFullError);
  await expect(cleaned(photo)).resolves.toBeDefined();
});
