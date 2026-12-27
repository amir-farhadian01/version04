import type { ReactNode } from 'react'

interface PhoneContainerProps {
  children: ReactNode
  className?: string
}

/** The whole screen on a phone; on a wider screen a framed column of phone size. */
export function PhoneContainer({ children, className = '' }: PhoneContainerProps) {
  return (
    <div
      className={`relative h-dvh w-full shrink-0 overflow-hidden bg-nh-bg sm:h-[812px] sm:w-[375px] sm:rounded-[44px] sm:border-[1.5px] sm:border-nh-border sm:shadow-[0_32px_80px_rgba(0,0,0,0.6)] ${className}`}
    >
      <div className="absolute inset-0 overflow-y-auto overflow-x-hidden scrollbar-hide">
        {children}
      </div>
    </div>
  )
}