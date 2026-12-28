const EVENT = 'neighborly:notices-seen'

/** Tells the bell that the person has read the notices. */
export const noticesSeen = () => { window.dispatchEvent(new Event(EVENT)) }

export function onNoticesSeen(listener: () => void): () => void {
  window.addEventListener(EVENT, listener)
  return () => window.removeEventListener(EVENT, listener)
}
