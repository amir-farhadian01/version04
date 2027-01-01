import { describe, expect, it } from 'vitest';
import { photosJsonToUploadRows } from './orderPhotosForValidate.js';
import type { ServiceQuestionnaireV1 } from './serviceDefinitionTypes.js';

const schema = (photoFields: number): ServiceQuestionnaireV1 => ({
  version: 1,
  title: 'T',
  sections: [],
  fields: Array.from({ length: photoFields }, (_, i) => ({ id: `p${i}`, label: 'Photo', type: 'photo', required: false, order: i })),
});
const photo = { url: '/uploads/a.png' };

describe('order photos', () => {
  it('are kept when the service has no photo question', () => {
    const res = photosJsonToUploadRows([photo], schema(0));
    expect(res.ok && res.rows.map((r) => r.url)).toEqual(['/uploads/a.png']);
  });

  it('need their question named only when there is more than one', () => {
    expect(photosJsonToUploadRows([photo], schema(1)).ok).toBe(true);
    expect(photosJsonToUploadRows([photo], schema(2)).ok).toBe(false);
  });
});
