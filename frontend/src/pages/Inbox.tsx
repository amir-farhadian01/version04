import { Link, useParams } from 'react-router-dom'
import { useLanguage } from '../i18n'
import { useInbox } from '../services/inbox'
import { MAIN_BUTTON, PanelPage, PanelWait } from './business/panel/PanelPage'

/** One list of the chats about orders, for a customer and for a business. A row opens the chat. */
export default function Inbox() {
  const { workspaceId } = useParams<{ workspaceId?: string }>()
  const { t, dateTime, number } = useLanguage()
  const inbox = useInbox(workspaceId)
  return (
    <PanelPage title={t('nav.messages')} back={workspaceId ? `/business/${workspaceId}` : undefined}>
      {!inbox.data ? <PanelWait of={inbox} /> : inbox.data.length === 0 ? (
        <div className="py-6">
          <p className="mb-4 text-lg text-nh-text">{t('inbox.empty')}</p>
          {!workspaceId && <Link to="/request" className={MAIN_BUTTON}>{t('order.ask')}</Link>}
        </div>
      ) : (
        <ul className="m-0 list-none space-y-3 p-0">
          {inbox.data.map((chat) => (
            <li key={chat.id}>
              <Link to={`/orders/${chat.id}?tab=chat`} className="block rounded-2xl bg-nh-surface-elevated px-4 py-3 text-nh-text no-underline">
                <span className="flex items-baseline justify-between gap-2">
                  <bdi className="min-w-0 truncate text-xl font-bold">{chat.userName ?? t(workspaceId ? 'inbox.customer' : 'inbox.business')}</bdi>
                  {chat.unread > 0 && <span className="shrink-0 rounded-full bg-nh-primary px-3 py-0.5 text-sm font-bold text-white">{t('inbox.new', { n: number(chat.unread) })}</span>}
                </span>
                <span className="block truncate text-base text-nh-text-secondary"><bdi>{chat.service}</bdi> · {dateTime(new Date(chat.time))}</span>
                <span className={`block truncate text-lg ${chat.unread > 0 ? 'font-bold' : ''}`}><bdi>{chat.lastMessage}</bdi></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PanelPage>
  )
}
