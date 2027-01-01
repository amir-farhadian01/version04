import { MessageCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../../i18n'
import { useInbox } from '../../services/inbox'

/** The door to the messages of the mode the person is in, with the number of chats that have something new. */
export function InboxLink({ workspaceId, onColor }: { workspaceId?: string; onColor?: boolean }) {
  const { t, number } = useLanguage()
  const chats = useInbox(workspaceId).data?.filter((chat) => chat.unread > 0).length ?? 0
  return (
    <Link to={workspaceId ? `/business/${workspaceId}/inbox` : '/app/messages'} aria-label={chats > 0 ? t('nav.messagesNew', { count: number(chats) }) : t('nav.messages')}
      className={`relative grid h-11 w-11 place-items-center rounded-full ${onColor ? 'text-white' : 'text-nh-text'}`}>
      <MessageCircle size={22} aria-hidden="true" />
      {chats > 0 && (
        <span aria-hidden="true" className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-xs font-bold text-white">
          {chats > 9 ? '9+' : number(chats)}
        </span>
      )}
    </Link>
  )
}
