import { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Activity, BookOpen, ChevronLeft, Code2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import { type PerformanceSnapshot } from '@/hooks/usePerformanceMetrics'

export interface GlassActionItem {
  key: string
  icon: ReactNode
  active?: boolean
  dotColor?: 'green' | 'purple' | 'orange'
  title: string
  onClick: () => void
}

interface GlassOverlayBarProps {
  onOpenGuide: () => void
  onOpenCode?: () => void
  onOpenMonitor?: () => void
  monitorActive?: boolean
  monitorDot?: 'green' | 'purple' | 'orange'
  extraActions?: GlassActionItem[]
  /** 实时性能快照：传入时在右上角显示极简毛玻璃 FPS / 内存微标，点击可展开监控抽屉 */
  perf?: PerformanceSnapshot
  className?: string
}

export function GlassOverlayBar({
  onOpenGuide,
  onOpenCode,
  onOpenMonitor,
  monitorActive = false,
  monitorDot,
  extraActions = [],
  perf,
  className,
}: GlassOverlayBarProps) {
  const navigate = useNavigate()

  const fpsColor =
    perf && perf.fps < 35
      ? 'text-[#EB4B6D]'
      : perf && perf.fps < 52
        ? 'text-[#D96B1B]'
        : 'text-[#04C159]'

  return (
    <div
      className={cn(
        'pointer-events-none absolute top-3 left-3 right-3 z-[90] flex items-center justify-between gap-2',
        className
      )}
    >
      {/* 左上角：返回 / 说明 / 监控 / 页面快捷图标 */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigate('/')}
          aria-label="返回"
          title="返回"
          className="pointer-events-auto glass-btn flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#12122A] transition cursor-pointer"
        >
          <ChevronLeft className="h-[18px] w-[18px] -ml-0.5 stroke-[2.2]" />
        </button>

        <button
          type="button"
          onClick={onOpenGuide}
          aria-label="实现原理说明"
          title="实现原理说明"
          className="pointer-events-auto glass-btn flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#12122A] transition cursor-pointer"
        >
          <BookOpen className="h-[15px] w-[15px] text-[#6254FF]" />
        </button>

        {onOpenCode && (
          <button
            type="button"
            onClick={onOpenCode}
            aria-label="查看源码"
            title="查看源码 (IDE)"
            className="pointer-events-auto glass-btn flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#12122A] transition cursor-pointer"
          >
            <Code2 className="h-[15px] w-[15px] text-[#12122A]" />
          </button>
        )}

        {onOpenMonitor && (
          <button
            type="button"
            onClick={onOpenMonitor}
            aria-label="状态监控"
            title="状态监控"
            className={cn(
              'pointer-events-auto relative glass-btn flex h-[34px] w-[34px] items-center justify-center rounded-full transition cursor-pointer',
              monitorActive ? 'text-[#6254FF]' : 'text-[#12122A]'
            )}
          >
            <Activity className="h-[15px] w-[15px]" />
            {monitorDot && (
              <span
                className={cn(
                  'absolute top-[6px] right-[6px] h-[6px] w-[6px] rounded-full ring-2 ring-white/80',
                  monitorDot === 'green' && 'bg-[#04C159]',
                  monitorDot === 'purple' && 'bg-[#6254FF]',
                  monitorDot === 'orange' && 'bg-[#FF9142]'
                )}
              />
            )}
          </button>
        )}

        {extraActions.map((action) => (
          <button
            key={action.key}
            type="button"
            onClick={action.onClick}
            aria-label={action.title}
            title={action.title}
            className={cn(
              'pointer-events-auto relative glass-btn flex h-[34px] w-[34px] items-center justify-center rounded-full transition cursor-pointer',
              action.active ? 'text-[#6254FF]' : 'text-[#12122A]'
            )}
          >
            {action.icon}
            {action.dotColor && (
              <span
                className={cn(
                  'absolute top-[6px] right-[6px] h-[6px] w-[6px] rounded-full ring-2 ring-white/80',
                  action.dotColor === 'green' && 'bg-[#04C159]',
                  action.dotColor === 'purple' && 'bg-[#6254FF]',
                  action.dotColor === 'orange' && 'bg-[#FF9142]'
                )}
              />
            )}
          </button>
        ))}
      </div>

      {/* 右上角：极简透明毛玻璃实时性能微标（FPS / 内存 / DOM） */}
      {perf && (
        <button
          type="button"
          onClick={onOpenMonitor}
          title="点击查看完整性能与内存监控"
          className="pointer-events-auto glass-btn flex h-[30px] items-center gap-1.5 rounded-full px-2.5 font-mono text-[11px] font-medium text-[#12122A] transition cursor-pointer"
        >
          <span className={cn('font-semibold', fpsColor)}>{perf.fps}</span>
          <span className="text-[10px] text-[#8989AB]">FPS</span>
          {perf.usedHeapMB !== null && (
            <>
              <span className="h-2.5 w-px bg-[#D8D8E6]" />
              <span className="text-[#333333]">{perf.usedHeapMB}M</span>
            </>
          )}
        </button>
      )}
    </div>
  )
}
