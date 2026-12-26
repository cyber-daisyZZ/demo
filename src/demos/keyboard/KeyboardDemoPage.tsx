import { useCallback, useEffect, useState } from 'react'
import { RotateCcw, Trash2 } from 'lucide-react'
import { MobileAppFrame } from '@/components/MobileAppFrame'
import { GlassOverlayBar } from '@/components/GlassOverlayBar'
import { MobileBottomSheet } from '@/components/MobileBottomSheet'
import { GuideBottomDrawer } from '@/components/GuideBottomDrawer'
import { CodeIdeModal } from '@/components/CodeIdeModal'
import { usePerformanceMetrics } from '@/hooks/usePerformanceMetrics'
import { cn } from '@/lib/cn'
import {
  VerbatimMessagePageIOS,
  type MessagePageIOSTelemetry,
} from './verbatim/MessagePageIOS'
import {
  MessagePageIOSOriginal,
  type OriginalTelemetry,
} from './verbatim/MessagePageIOSOriginal'
import { NaiveChatControl } from './NaiveChatControl'
import { InputPositionCauseDemo } from './InputPositionCauseDemo'
import DOMEvents from './verbatim/EventDOM'
import { useMockChatStore } from './useMockChatStore'
import { KEYBOARD_GUIDE } from './KeyboardGuideData'
import { KEYBOARD_SOURCE_FILES } from './keyboardSourceFiles'

type KeyboardTab = 'browser' | 'original' | 'naive' | 'cause'

const TABS: { key: KeyboardTab; label: string }[] = [
  { key: 'browser', label: '浏览器兼容' },
  { key: 'original', label: 'WebView原版' },
  { key: 'naive', label: '无处理对照' },
  { key: 'cause', label: '位置原因' },
]

export function KeyboardDemoPage() {
  const [activeTab, setActiveTab] = useState<KeyboardTab>('browser')
  const [guideOpen, setGuideOpen] = useState(false)
  const [codeOpen, setCodeOpen] = useState(false)
  const [codeFilePath, setCodeFilePath] = useState<string | null>(null)
  const [monitorOpen, setMonitorOpen] = useState(false)
  const [syncedAppVh, setSyncedAppVh] = useState(() =>
    Math.round(window.visualViewport?.height || window.innerHeight)
  )

  const [browserTelemetry, setBrowserTelemetry] = useState<MessagePageIOSTelemetry>({
    showInput: false,
    containerHeightStyle: '100%',
    initViewportHeight: 0,
    currentViewportHeight: 0,
    visualOffsetTop: 0,
    isIOSDevice: false,
    isNativeWebView: false,
    touchMoveLocked: false,
  })

  const [origTelemetry, setOrigTelemetry] = useState<OriginalTelemetry>({
    hasNativeTgApi: false,
    showInput: false,
    containerHeightStyle: '100%',
    initTgViewportHeight: 0,
    currentTgViewportHeight: 0,
  })

  const logs = useMockChatStore((s) => s.logs)
  const clearLogs = useMockChatStore((s) => s.clearLogs)
  const resetMessages = useMockChatStore((s) => s.resetMessages)
  const perf = usePerformanceMetrics(true)

  // 离开键盘案例页时彻底清空聊天状态、日志与全局 CSS 变量
  useEffect(() => {
    return () => {
      useMockChatStore.getState().resetMessages()
      useMockChatStore.getState().clearLogs()
      document.body.style.removeProperty('--app-vh')
      document.body.style.removeProperty('--container-vh')
    }
  }, [])

  const handleViewportSync = useCallback((vh: number) => {
    setSyncedAppVh(vh)
  }, [])

  const openCodeViewer = useCallback((filePath?: string) => {
    setCodeFilePath(filePath ?? null)
    setCodeOpen(true)
  }, [])

  return (
    <MobileAppFrame>
      <div className="relative flex h-full w-full flex-col overflow-hidden bg-white slide-in-from-right">
        <DOMEvents onViewportSync={handleViewportSync} />

        {/* 左上角毛玻璃按钮 + 右上角实时 FPS / 内存微标 */}
        <GlassOverlayBar
          onOpenGuide={() => setGuideOpen(true)}
          onOpenCode={() => openCodeViewer()}
          onOpenMonitor={() => setMonitorOpen(true)}
          monitorActive={monitorOpen}
          monitorDot={browserTelemetry.showInput || origTelemetry.showInput ? 'green' : undefined}
          perf={perf}
        />

        {/* 顶部 4 组对比切换 Tab（预留左上角毛玻璃按钮空间） */}
        <div className="shrink-0 border-b border-[#EBEBF4] bg-white px-4 pt-[52px]">
          <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            {TABS.map((tab) => {
              const active = activeTab === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    'relative shrink-0 py-2.5 text-[13.5px] transition cursor-pointer',
                    active ? 'font-semibold text-[#12122A]' : 'font-normal text-[#8989AB]'
                  )}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute bottom-0 left-1/2 h-[2.5px] w-[18px] -translate-x-1/2 rounded-full bg-[#6254FF]" />
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* 4 个对比视图主体 */}
        <div className="relative min-h-0 flex-1 overflow-hidden">
          {activeTab === 'browser' && (
            <VerbatimMessagePageIOS onTelemetryChange={setBrowserTelemetry} />
          )}
          {activeTab === 'original' && (
            <MessagePageIOSOriginal onTelemetryChange={setOrigTelemetry} />
          )}
          {activeTab === 'naive' && <NaiveChatControl />}
          {activeTab === 'cause' && <InputPositionCauseDemo />}
        </div>

        {/* 性能与状态监控抽屉 */}
        <MobileBottomSheet
          open={monitorOpen}
          onClose={() => setMonitorOpen(false)}
          title="性能与状态监控"
          headerExtra={
            <button
              type="button"
              onClick={resetMessages}
              aria-label="重置消息"
              className="flex h-[32px] w-[32px] items-center justify-center rounded-full bg-[#F5F5FA] text-[#12122A] cursor-pointer"
            >
              <RotateCcw className="h-[15px] w-[15px]" />
            </button>
          }
        >
          <div className="divide-y divide-[#F0F0F7]">
            <div className="grid grid-cols-3 gap-2 py-3 font-mono text-[12px]">
              <div>
                <div className="font-sans text-[11px] text-[#8989AB]">FPS</div>
                <div className="mt-0.5 text-[15px] font-bold text-[#04C159]">{perf.fps}</div>
              </div>
              <div>
                <div className="font-sans text-[11px] text-[#8989AB]">JS 内存</div>
                <div className="mt-0.5 text-[15px] font-bold text-[#12122A]">
                  {perf.usedHeapMB !== null ? `${perf.usedHeapMB}M` : 'N/A'}
                </div>
              </div>
              <div>
                <div className="font-sans text-[11px] text-[#8989AB]">总 DOM</div>
                <div className="mt-0.5 text-[15px] font-bold text-[#12122A]">{perf.domNodes}</div>
              </div>
            </div>
            {activeTab === 'original' ? (
              <div className="space-y-2 py-3 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-[#8989AB]">原生宿主 WebView API</span>
                  <span
                    className={cn(
                      'font-mono font-semibold',
                      origTelemetry.hasNativeTgApi ? 'text-[#04C159]' : 'text-[#EB4B6D]'
                    )}
                  >
                    {origTelemetry.hasNativeTgApi ? '已检测' : '未检测（普通浏览器）'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8989AB]">showInput</span>
                  <span className="font-mono text-[#12122A]">
                    {origTelemetry.showInput ? 'REAL' : 'FAKE'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8989AB]">container.height</span>
                  <span className="font-mono text-[#6254FF]">
                    {origTelemetry.containerHeightStyle}
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-2 py-3 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-[#8989AB]">showInput</span>
                  <span className="font-mono font-semibold text-[#12122A]">
                    {browserTelemetry.showInput ? 'REAL' : 'FAKE'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8989AB]">container.height</span>
                  <span className="font-mono text-[#6254FF]">
                    {browserTelemetry.containerHeightStyle}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8989AB]">visualViewport.height</span>
                  <span className="font-mono text-[#12122A]">
                    {browserTelemetry.currentViewportHeight} / {browserTelemetry.initViewportHeight}px
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8989AB]">offsetTop · --app-vh</span>
                  <span className="font-mono text-[#12122A]">
                    {browserTelemetry.visualOffsetTop}px · {syncedAppVh}px
                  </span>
                </div>
              </div>
            )}

            <div className="py-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-medium text-[#616184]">事件日志</span>
                <button
                  type="button"
                  onClick={clearLogs}
                  className="flex items-center gap-1 text-[11px] text-[#8989AB] cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>清空</span>
                </button>
              </div>
              <div className="max-h-[200px] divide-y divide-[#F2F2F8] overflow-y-auto text-[12px] no-scrollbar">
                {logs.length === 0 ? (
                  <div className="py-4 text-center text-[#8989AB]">暂无记录</div>
                ) : (
                  logs.map((item) => (
                    <div key={item.id} className="py-2">
                      <div className="flex justify-between font-mono text-[11px] text-[#8989AB]">
                        <span className="font-semibold text-[#12122A]">{item.tag}</span>
                        <span>{item.time}</span>
                      </div>
                      <div className="mt-0.5 text-[#333333]">{item.detail}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </MobileBottomSheet>

        <GuideBottomDrawer
          open={guideOpen}
          onClose={() => setGuideOpen(false)}
          guide={KEYBOARD_GUIDE}
          onOpenCode={openCodeViewer}
        />

        <CodeIdeModal
          open={codeOpen}
          onClose={() => setCodeOpen(false)}
          projectName="mobile-keyboard-lab"
          files={KEYBOARD_SOURCE_FILES}
          initialFilePath={codeFilePath}
        />
      </div>
    </MobileAppFrame>
  )
}
