import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Coins,
  Home,
  MessageCircle,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  User,
} from 'lucide-react'
import { MobileAppFrame } from '@/components/MobileAppFrame'
import { GlassOverlayBar } from '@/components/GlassOverlayBar'
import { MobileBottomSheet } from '@/components/MobileBottomSheet'
import { GuideBottomDrawer } from '@/components/GuideBottomDrawer'
import { CodeIdeModal } from '@/components/CodeIdeModal'
import { usePerformanceMetrics } from '@/hooks/usePerformanceMetrics'
import { cn } from '@/lib/cn'
import {
  VerbatimNewTagTab,
  type VerbatimNewTagTabHandle,
  type WaterfallTelemetry,
} from './verbatim/NewTagTab'
import { NonVirtualWaterfallTab } from './NonVirtualWaterfallTab'
import { FormatterListItem } from './verbatim/types'
import { VirtualViewItem } from './verbatim/VirtualWaterfall'
import { WATERFALL_GUIDE } from './WaterfallGuideData'
import { WATERFALL_SOURCE_FILES } from './waterfallSourceFiles'

type WaterfallTabMode = 'virtual-2col' | 'control-non-virtual' | 'virtual-multicol'

const TOP_TABS: { key: WaterfallTabMode; label: string }[] = [
  { key: 'virtual-2col', label: '虚拟双列' },
  { key: 'control-non-virtual', label: '普通对照' },
  { key: 'virtual-multicol', label: '多列响应' },
]

export function WaterfallDemoPage() {
  const [tabMode, setTabMode] = useState<WaterfallTabMode>('virtual-2col')
  const [isActive, setIsActive] = useState(true)
  const [mockDelayMs, setMockDelayMs] = useState(750)
  const [guideOpen, setGuideOpen] = useState(false)
  const [codeOpen, setCodeOpen] = useState(false)
  const [codeFilePath, setCodeFilePath] = useState<string | null>(null)
  const [monitorOpen, setMonitorOpen] = useState(false)
  const [selected, setSelected] = useState<{
    origin: FormatterListItem
    view: VirtualViewItem
  } | null>(null)

  const [telemetry, setTelemetry] = useState<WaterfallTelemetry>({
    totalLoaded: 0,
    renderedCount: 0,
    containerHeight: 0,
    columnNumber: 2,
    cardWidth: 0,
    scrollTop: 0,
    isLoading: true,
    hasMore: true,
  })

  const perf = usePerformanceMetrics(true)
  const tabRef = useRef<VerbatimNewTagTabHandle>(null)

  // 切 Tab 或离开页面时清空前一个模式残留的详情与遥测数据
  useEffect(() => {
    setSelected(null)
    setTelemetry({
      totalLoaded: 0,
      renderedCount: 0,
      containerHeight: 0,
      columnNumber: 2,
      cardWidth: 0,
      scrollTop: 0,
      isLoading: true,
      hasMore: true,
    })
  }, [tabMode])

  const handleSelectItem = useCallback((origin: FormatterListItem, view: VirtualViewItem) => {
    setSelected({ origin, view })
  }, [])

  const openCodeViewer = useCallback((filePath?: string) => {
    setCodeFilePath(filePath ?? null)
    setCodeOpen(true)
  }, [])

  const isControlGroup = tabMode === 'control-non-virtual'

  return (
    <MobileAppFrame expanded={tabMode === 'virtual-multicol'}>
      <div className="relative flex h-full w-full flex-col bg-white slide-in-from-right">
        {/* 左上角毛玻璃按钮 + 右上角实时 FPS / 内存监控微标 */}
        <GlassOverlayBar
          onOpenGuide={() => setGuideOpen(true)}
          onOpenCode={() => openCodeViewer()}
          onOpenMonitor={() => setMonitorOpen(true)}
          monitorActive={monitorOpen}
          monitorDot={!isActive ? 'orange' : isControlGroup ? 'purple' : undefined}
          perf={perf}
        />

        {/* 顶部功能 Tab 栏 */}
        <div className="shrink-0 bg-white pt-[52px] px-4 pb-1 border-b border-[#F2F2F8]">
          <div className="flex h-[40px] items-center justify-between">
            <div className="flex items-center gap-5">
              {TOP_TABS.map((tab) => {
                const active = tabMode === tab.key
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      if (active) {
                        tabRef.current?.scrollToTop()
                      } else {
                        setTabMode(tab.key)
                      }
                    }}
                    className={cn(
                      'relative py-1.5 text-[15px] transition cursor-pointer',
                      active ? 'font-semibold text-[#12122A]' : 'font-normal text-[#999999]'
                    )}
                  >
                    {tab.label}
                    {active && (
                      <span className="absolute bottom-0 left-1/2 h-[2.5px] w-[20px] -translate-x-1/2 rounded-full bg-[#6254FF]" />
                    )}
                  </button>
                )
              })}
            </div>
            <button
              type="button"
              onClick={() => setMonitorOpen(true)}
              aria-label="监控"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#333333] active:bg-[#F5F5FA] cursor-pointer"
            >
              <Search className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>

        {/* 瀑布流主体：切 Tab 时使用 key 强制卸载旧子树、释放旧 DOM 与图片内存 */}
        <div className="min-h-0 flex-1 bg-white">
          {isControlGroup ? (
            <NonVirtualWaterfallTab
              key="control-non-virtual"
              ref={tabRef}
              mockDelayMs={mockDelayMs}
              onSelectItem={handleSelectItem}
              onTelemetryChange={setTelemetry}
            />
          ) : (
            <VerbatimNewTagTab
              key={tabMode}
              ref={tabRef}
              mode={tabMode === 'virtual-multicol' ? 'web-multicol' : 'mobile-2col'}
              isActive={isActive}
              mockDelayMs={mockDelayMs}
              onSelectItem={handleSelectItem}
              onTelemetryChange={setTelemetry}
            />
          )}
        </div>

        {/* 底部导航栏 */}
        <div className="shrink-0 flex h-[62px] items-center justify-around border-t border-[#EBEBF4] bg-white px-2 pb-1">
          <button
            type="button"
            onClick={() => tabRef.current?.scrollToTop()}
            className="flex flex-col items-center gap-0.5 text-[#6254FF] cursor-pointer"
          >
            <Home className="h-[20px] w-[20px]" />
            <span className="text-[10px] font-semibold">HOME</span>
          </button>
          <button
            type="button"
            onClick={() => setMonitorOpen(true)}
            className="flex flex-col items-center gap-0.5 text-[#999999] cursor-pointer"
          >
            <Coins className="h-[20px] w-[20px]" />
            <span className="text-[10px] font-medium">TASKS</span>
          </button>
          <button
            type="button"
            onClick={() => tabRef.current?.reset()}
            aria-label="重置"
            className="flex h-[34px] w-[42px] items-center justify-center rounded-[12px] bg-[#12122A] text-white active:scale-95 transition cursor-pointer"
          >
            <Plus className="h-[18px] w-[18px]" />
          </button>
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="flex flex-col items-center gap-0.5 text-[#999999] cursor-pointer"
          >
            <MessageCircle className="h-[20px] w-[20px]" />
            <span className="text-[10px] font-medium">CHATS</span>
          </button>
          <button
            type="button"
            onClick={() => setMonitorOpen(true)}
            className="flex flex-col items-center gap-0.5 text-[#999999] cursor-pointer"
          >
            <User className="h-[20px] w-[20px]" />
            <span className="text-[10px] font-medium">PROFILE</span>
          </button>
        </div>

        {/* 性能与运行态监控抽屉 */}
        <MobileBottomSheet
          open={monitorOpen}
          onClose={() => setMonitorOpen(false)}
          title="性能与状态监控"
        >
          <div className="divide-y divide-[#F0F0F7]">
            {/* 实时性能指标（FPS / 内存 / 总 DOM / 图片节点） */}
            <div className="grid grid-cols-2 gap-y-3 gap-x-4 py-3">
              <div>
                <div className="text-[12px] text-[#8989AB]">实时帧率</div>
                <div
                  className={cn(
                    'mt-0.5 font-mono text-[20px] font-bold',
                    perf.fps < 35
                      ? 'text-[#EB4B6D]'
                      : perf.fps < 52
                        ? 'text-[#D96B1B]'
                        : 'text-[#04C159]'
                  )}
                >
                  {perf.fps} <span className="text-[11px] font-normal text-[#8989AB]">FPS</span>
                </div>
              </div>
              <div>
                <div className="text-[12px] text-[#8989AB]">JS 堆内存</div>
                <div className="mt-0.5 font-mono text-[20px] font-bold text-[#12122A]">
                  {perf.usedHeapMB !== null ? (
                    <>
                      {perf.usedHeapMB}{' '}
                      <span className="text-[11px] font-normal text-[#8989AB]">MB</span>
                    </>
                  ) : (
                    <span className="text-[13px] font-sans font-normal text-[#8989AB]">
                      仅 Chrome 支持
                    </span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-[12px] text-[#8989AB]">
                  挂载卡片（{isControlGroup ? '无裁剪' : '虚拟裁剪'}）
                </div>
                <div
                  className={cn(
                    'mt-0.5 font-mono text-[20px] font-bold',
                    isControlGroup ? 'text-[#EB4B6D]' : 'text-[#04C159]'
                  )}
                >
                  {telemetry.renderedCount}{' '}
                  <span className="text-[11px] font-normal text-[#8989AB]">
                    / {telemetry.totalLoaded} (∞)
                  </span>
                </div>
              </div>
              <div>
                <div className="text-[12px] text-[#8989AB]">视口总 DOM / Img</div>
                <div className="mt-0.5 font-mono text-[16px] font-bold text-[#12122A]">
                  {perf.domNodes}{' '}
                  <span className="text-[11px] font-normal text-[#8989AB]">
                    / {perf.imgNodes} img
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 py-3 text-[13px]">
              <div>
                <span className="text-[#8989AB]">列 × 宽：</span>
                <span className="font-mono font-medium text-[#12122A]">
                  {telemetry.columnNumber} × {telemetry.cardWidth}px
                </span>
              </div>
              <div>
                <span className="text-[#8989AB]">总高 / Scroll：</span>
                <span className="font-mono font-medium text-[#12122A]">
                  {telemetry.containerHeight} / {telemetry.scrollTop}
                </span>
              </div>
            </div>

            <div className="py-3.5">
              <div className="mb-2.5 text-[12px] font-medium text-[#616184]">接口返回延迟</div>
              <div className="grid grid-cols-3 gap-2">
                {[300, 750, 1400].map((ms) => (
                  <button
                    key={ms}
                    type="button"
                    onClick={() => setMockDelayMs(ms)}
                    className={cn(
                      'h-[34px] rounded-[42px] font-mono text-[12px] font-medium transition cursor-pointer',
                      mockDelayMs === ms
                        ? 'bg-[#6254FF] text-white'
                        : 'bg-[#F5F5FA] text-[#616184]'
                    )}
                  >
                    {ms}ms
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-4">
              {!isControlGroup && (
                <button
                  type="button"
                  onClick={() => setIsActive((v) => !v)}
                  className={cn(
                    'flex h-[40px] items-center justify-center gap-1.5 rounded-[42px] text-[13px] font-medium transition active:scale-[0.98] cursor-pointer',
                    isActive ? 'bg-[#F5F5FA] text-[#12122A]' : 'bg-[#6254FF] text-white'
                  )}
                >
                  {isActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  <span>{isActive ? '冻结 rAF' : '恢复 rAF'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  tabRef.current?.reset()
                  setMonitorOpen(false)
                }}
                className={cn(
                  'flex h-[40px] items-center justify-center gap-1.5 rounded-[42px] bg-[#6254FF] text-[13px] font-medium text-white transition active:scale-[0.98] cursor-pointer',
                  isControlGroup && 'col-span-2'
                )}
              >
                <RotateCcw className="h-4 w-4" />
                <span>重新加载</span>
              </button>
            </div>
          </div>
        </MobileBottomSheet>

        {/* 卡片详情抽屉 */}
        <MobileBottomSheet
          open={!!selected}
          onClose={() => setSelected(null)}
          title={selected?.origin.title ?? ''}
        >
          {selected && (
            <div className="space-y-4">
              <div className="overflow-hidden rounded-[12px] bg-[#F7F9FC]">
                <img
                  src={selected.view.media}
                  alt={selected.origin.title}
                  className="max-h-[260px] w-full object-contain"
                />
              </div>
              <div className="divide-y divide-[#F0F0F7] text-[13px]">
                <div className="flex justify-between py-2.5">
                  <span className="text-[#8989AB]">原图尺寸</span>
                  <span className="font-mono text-[#12122A]">
                    {selected.view.originSize.width} × {selected.view.originSize.height}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-[#8989AB]">渲染尺寸</span>
                  <span className="font-mono text-[#12122A]">
                    {selected.view.width} × {selected.view.height}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-[#8989AB]">定位坐标</span>
                  <span className="font-mono text-[#12122A]">
                    ({Math.round(selected.view.left)}px, {Math.round(selected.view.top)}px)
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-[#8989AB]">比例规则</span>
                  <span className="text-[#333333]">{selected.origin.aspectLabel}</span>
                </div>
              </div>
            </div>
          )}
        </MobileBottomSheet>

        <GuideBottomDrawer
          open={guideOpen}
          onClose={() => setGuideOpen(false)}
          guide={WATERFALL_GUIDE}
          onOpenCode={openCodeViewer}
        />

        <CodeIdeModal
          open={codeOpen}
          onClose={() => setCodeOpen(false)}
          projectName="waterfall-engine"
          files={WATERFALL_SOURCE_FILES}
          initialFilePath={codeFilePath}
        />
      </div>
    </MobileAppFrame>
  )
}
