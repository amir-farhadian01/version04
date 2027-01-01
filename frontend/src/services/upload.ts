import api from '../lib/api'

export const MEDIA_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime'
const MEDIA_MAX_BYTES = 100 * 1024 * 1024

/** Why this file cannot be published, or null. The server checks the content again. */
export function mediaProblem(file: File): string | null {
  if (!MEDIA_ACCEPT.split(',').includes(file.type)) return 'Choose a photo, or an MP4, MOV or WebM video.'
  if (file.size > MEDIA_MAX_BYTES) return 'This file is larger than 100 MB. Choose a smaller one.'
  return null
}

/** Saves a photo or video and gives back its address. */
export async function uploadMedia(file: File): Promise<string> {
  const body = new FormData()
  body.append('file', file)
  const { data } = await api.post<{ url: string }>('/upload', body, { headers: { 'Content-Type': 'multipart/form-data' } })
  return data.url
}
