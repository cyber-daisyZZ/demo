import { ReactNode, useEffect } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'

interface MobileBottomSheetProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  headerExtra?: ReactNode
  children: ReactNode
  maxHeightClassName?: string
}

/**
 * 移动端白底上滑抽屉（参考原生 Modal 规范：w-10 h-1 #E5E7EB 抓手 + #F5F5FA 圆形关闭键 + 极简分割线）
 */
export function MobileBottomSheet({
  open,
  onClose,
  title,
  subtitle,
  headerExtra,
  children,
  maxHeightClassName = 'max-h-[84%]',
}: MobileBottomSheetProps) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="absolute inset-0 z-[120] flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="absolute inset-0 bg-black/50 animate-fade-in"
        onClick={onClose}
      />

      <div
        className={cn(
          'relative z-10 flex w-full flex-col overflow-hidden rounded-t-[20px] bg-white text-[#12122A] shadow-[0_-8px_30px_rgba(0,0,0,0.12)] animate-sheet-up',
          maxHeightClassName
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部拖拽指示条 */}
        <div className="flex shrink-0 justify-center pt-3 pb-1">
          <div className="h-[4px] w-[42px] rounded-full bg-[#E5E7EB]" />
        </div>

        {/* 抽屉头部 */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 pt-2 pb-3">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[17px] font-bold leading-snug text-[#12122A]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 truncate text-[12px] text-[#8989AB]">{subtitle}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {headerExtra}
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭"
              className="flex h-[32px] w-[32px] items-center justify-center rounded-full bg-[#F5F5FA] text-[#12122A] transition active:scale-95 cursor-pointer"
            >
              <X className="h-[17px] w-[17px]" />
            </button>
          </div>
        </div>

        {/* 内容滚动区 */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 no-scrollbar">
          {children}
        </div>
      </div>
    </div>
  )
}
