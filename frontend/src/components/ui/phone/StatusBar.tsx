interface StatusBarProps {
  title?: string
  onNotifClick?: () => void
  showNotifDot?: boolean
}

export function StatusBar({ title, onNotifClick, showNotifDot }: StatusBarProps) {
  return (
    <div className="flex h-12 items-center justify-between border-b border-nh-border bg-nh-bg px-[22px] pb-2 pt-[14px]">
      <span className="font-heading text-[13px] font-semibold text-nh-text">
        {title}
      </span>
      <div className="flex items-center gap-1.5">
        {onNotifClick && (
          <div className="notif-bell relative cursor-pointer" onClick={onNotifClick}>
            <svg width="18" height="18" viewBox="0 0 24 24" className="fill-nh-text-secondary">
              <path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z" />
            </svg>
            {showNotifDot && (
              <div className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-nh-danger ring-[1.5px] ring-nh-bg" />
            )}
          </div>
        )}
      </div>
    </div>
  )
}