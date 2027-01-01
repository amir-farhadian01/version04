/** The address that `routes/upload.ts` gives a photo or a video: the type in the name comes from the content. */
export const UPLOADED_MEDIA_PATH = /^\/uploads\/[A-Za-z0-9-]+\.(jpg|png|webp|gif|heic|mp4|webm|mov)$/;

export const mediaTypeOfPath = (path: string): 'image' | 'video' => (/\.(mp4|webm|mov)$/.test(path) ? 'video' : 'image');
