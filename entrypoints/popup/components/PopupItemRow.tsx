import type { ReactNode } from 'react'
import type { IconType } from '@/shared/components/icons'

interface PopupItemRowProps {
  icon: IconType
  title: string
  children: ReactNode
}

export const PopupItemRow = ({ icon: Icon, title, children }: PopupItemRowProps) => (
  <div className='ylc-row'>
    <div className='ylc-row-label'>
      <span className='ylc-row-icon' aria-hidden='true'>
        <Icon size={19} />
      </span>
      <p className='ylc-row-title'>{title}</p>
    </div>
    <div className='ylc-row-action'>{children}</div>
  </div>
)
