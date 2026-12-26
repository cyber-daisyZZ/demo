import { ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface MobileAppFrameProps {
  children: ReactNode
  /** 仅在瀑布流切换为 Web 响应式多列模式时允许横向展开，默认保持 1:1 移动端画幅 */
  expanded?: boolean
  className?: string
}

/**
 * 移动端优先的 1:1 容器外壳：
 * - 真机/窄屏（< 640px）：100% 铺满整个视口（100dvh），无任何多余外框，原生 App 质感
 * - 桌面宽屏（>= 640px）：在浅灰干净底布（#F2F3F7）中居中呈现标准 393×844 移动端画幅
 */
export function MobileAppFrame({ children, expanded = false, className }: MobileAppFrameProps) {
  return (
    <div
      className={cn(
        'h-[100dvh] w-full overflow-hidden bg-white sm:flex sm:items-center sm:justify-center sm:bg-[#ECEEF4] sm:p-4',
        className
      )}
    >
      <div
        id="mobile-app-viewport"
        className={cn(
          'relative h-full w-full overflow-hidden bg-white transition-[max-width,border-radius] duration-300',
          expanded
            ? 'sm:h-[min(860px,calc(100dvh-32px))] sm:max-w-[1160px] sm:rounded-[28px] sm:border sm:border-[#DFDFEA] sm:shadow-[0_20px_60px_rgba(18,18,42,0.10)]'
            : 'sm:h-[min(844px,calc(100dvh-32px))] sm:w-[393px] sm:max-w-[393px] sm:rounded-[38px] sm:border sm:border-[#DFDFEA] sm:shadow-[0_20px_60px_rgba(18,18,42,0.12)]'
        )}
      >
        {children}
      </div>
    </div>
  )
}
