/**
 * ============================================================================
 * Telegram 聊天列表核心视图（严格对齐 telegram-tt 防震荡机制）
 * ============================================================================
 * 彻底消除快速滑动停下后「上滑 ↔ 下滑」反复闪跳的 5 项关键移植：
 *   1. 持久单一 IntersectionObserver（对齐 useIntersectionObserver.ts）：
 *      绝不在 viewportIds 每次更新时 disconnect + 重新 observe（重观察会立刻补发初始相交回调引发震荡）。
 *   2. 屏蔽程序改写 scrollTop 产生的异步 scroll 事件（对齐 MessageList.tsx isScrollTopJustUpdatedRef）：
 *      resetScroll 写入 scrollTop 后置位标志，在下一帧消费掉那次原生 scroll，绝不自我触发翻页。
 *   3. 严格方向门控（userScrollDirRef）：
 *      只有用户真实向上滚动（scrollTop 减小）才允许触发 Backwards；
 *      只有用户真实向下滚动（scrollTop 增大）才允许触发 Forwards；停下即彻底静默！
 *   4. Leading-only 防抖（shouldRunLast = false，对齐 useScrollHooks.ts）：
 *      避免手指停下后 trailing 定时器延迟补刀触发多余翻页。
 *   5. 视口内可见留存节点优先锚定 + 420px 非重叠敏感区 + overflow-anchor: none。
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  CheckCheck,
  Compass,
  Mic,
  Paperclip,
  RotateCcw,
  Send,
  Smile,
  Loader2,
} from 'lucide-react'
import { MobileAppFrame } from '@/components/MobileAppFrame'
import { GlassOverlayBar } from '@/components/GlassOverlayBar'
import { MobileBottomSheet } from '@/components/MobileBottomSheet'
import { GuideBottomDrawer } from '@/components/GuideBottomDrawer'
import { CodeIdeModal } from '@/components/CodeIdeModal'
import { usePerformanceMetrics } from '@/hooks/usePerformanceMetrics'
import { cn } from '@/lib/cn'
import { LoadDirection } from './types'
import {
  GLOBAL_FIRST_MESSAGE_ID,
  GLOBAL_LATEST_MESSAGE_ID,
  MESSAGE_LIST_SENSITIVE_AREA,
} from './regionMerge'
import {
  animateScroll,
  cancelScrollAnimation,
  isAnimatingScroll,
  resetScroll,
} from './animateScroll'
import { useTelegramChatStore } from './useTelegramChatStore'
import { RegionVisualizer } from './RegionVisualizer'
import { TELEGRAM_CHAT_GUIDE } from './TelegramGuideData'
import { TELEGRAM_SOURCE_FILES } from './telegramSourceFiles'

const TG_PEER_NAME_COLORS: Record<string, string> = {
  u2: '#3B9E47',
  u3: '#D84B62',
  u4: '#D97B29',
  u5: '#3390EC',
}

/** 同一方向连续加载的最小冷却间隔（ms），防止高频滚动同一帧重复派发 */
const LOAD_COOLDOWN_MS = 180

export function TelegramChatDemoPage() {
  const messagesById = useTelegramChatStore((s) => s.messagesById)
  const listedIds = useTelegramChatStore((s) => s.listedIds)
  const outlyingLists = useTelegramChatStore((s) => s.outlyingLists)
  const viewportIds = useTelegramChatStore((s) => s.viewportIds)
  const activeRegion = useTelegramChatStore((s) => s.activeRegion)
  const isLoadingTop = useTelegramChatStore((s) => s.isLoadingTop)
  const isLoadingBottom = useTelegramChatStore((s) => s.isLoadingBottom)
  const isJumping = useTelegramChatStore((s) => s.isJumping)
  const focusedTarget = useTelegramChatStore((s) => s.focusedTarget)
  const networkFetchCount = useTelegramChatStore((s) => s.networkFetchCount)
  const localCacheHitCount = useTelegramChatStore((s) => s.localCacheHitCount)
  const budgetPreloadCount = useTelegramChatStore((s) => s.budgetPreloadCount)
  const mockDelayMs = useTelegramChatStore((s) => s.mockDelayMs)
  const mergeLogs = useTelegramChatStore((s) => s.mergeLogs)

  const initChat = useTelegramChatStore((s) => s.initChat)
  const disposeChat = useTelegramChatStore((s) => s.disposeChat)
  const loadViewportMessages = useTelegramChatStore((s) => s.loadViewportMessages)
  const focusMessage = useTelegramChatStore((s) => s.focusMessage)
  const scrollToBottom = useTelegramChatStore((s) => s.scrollToBottom)
  const resetAll = useTelegramChatStore((s) => s.resetAll)
  const setMockDelayMs = useTelegramChatStore((s) => s.setMockDelayMs)
  const clearLogs = useTelegramChatStore((s) => s.clearLogs)

  const [guideOpen, setGuideOpen] = useState(false)
  const [codeOpen, setCodeOpen] = useState(false)
  const [codeFilePath, setCodeFilePath] = useState<string | null>(null)
  const [monitorOpen, setMonitorOpen] = useState(false)
  const [jumpInput, setJumpInput] = useState('520')
  const [draft, setDraft] = useState('')
  const [flashingId, setFlashingId] = useState<number | null>(null)
  const [showScrollDownFab, setShowScrollDownFab] = useState(false)
  const perf = usePerformanceMetrics(true)

  const containerRef = useRef<HTMLDivElement>(null)
  const backwardsTriggerRef = useRef<HTMLDivElement>(null)
  const forwardsTriggerRef = useRef<HTMLDivElement>(null)

  // ===== 复刻 telegram-tt MessageList 核心状态引用 =====
  const listItemElementsRef = useRef<HTMLDivElement[]>([])
  const anchorMsgIdRef = useRef<number | undefined>(undefined)
  const anchorTopRef = useRef<number | undefined>(undefined)
  /** 历史 DOM 替换期间锁（屏蔽 Safari 过期 IntersectionObserver 条目） */
  const isReplacingHistoryRef = useRef(false)
  /** 程序改写 scrollTop 锁（屏蔽 resetScroll 自己引发的异步 onScroll，防止自我驱动 ping-pong！） */
  const isScrollTopJustUpdatedRef = useRef(false)
  /** 记录上一次有效 scrollTop，精确判定用户真实滚动方向 */
  const lastScrollTopRef = useRef(0)
  const userScrollDirRef = useRef<'up' | 'down' | null>(null)
  const scrollIdleTimerRef = useRef<number | undefined>(undefined)
  const lastLoadAtRef = useRef<{ up: number; down: number }>({ up: 0, down: 0 })
  const prevViewportIdsRef = useRef<number[]>([])
  const lastHandledFocusNonceRef = useRef<number>(0)

  // 最新值镜像到 ref，让持久单实例 IntersectionObserver 无需随 viewportIds 销毁重建
  const viewportIdsRef = useRef(viewportIds)
  viewportIdsRef.current = viewportIds

  useEffect(() => {
    void initChat()
    return () => {
      window.clearTimeout(scrollIdleTimerRef.current)
      cancelScrollAnimation()
      disposeChat()
    }
  }, [initChat, disposeChat])

  /**
   * 触发单向加载（带方向门控 + 冷却节流，无 trailing 尾调）
   * 只有当用户真实朝该方向滑动时才放行，绝不会在上滑替换后误触发下滑！
   */
  const requestLoad = useCallback(
    (direction: LoadDirection.Backwards | LoadDirection.Forwards) => {
      if (isReplacingHistoryRef.current || isScrollTopJustUpdatedRef.current || isAnimatingScroll()) {
        return
      }
      if (viewportIdsRef.current.length <= 1) return

      const requiredDir = direction === LoadDirection.Backwards ? 'up' : 'down'
      if (userScrollDirRef.current !== requiredDir) {
        return
      }

      const now = performance.now()
      if (now - lastLoadAtRef.current[requiredDir] < LOAD_COOLDOWN_MS) {
        return
      }
      lastLoadAtRef.current[requiredDir] = now

      void loadViewportMessages(direction)
    },
    [loadViewportMessages]
  )

  const requestLoadRef = useRef(requestLoad)
  requestLoadRef.current = requestLoad

  // 渲染同步阶段捕获「当前视口内可见」的留存锚点
  if (prevViewportIdsRef.current !== viewportIds) {
    isReplacingHistoryRef.current = true
    const newIdSet = new Set(viewportIds)
    const preserved = listItemElementsRef.current.filter((el) =>
      newIdSet.has(Number(el.dataset.msgId))
    )

    const container = containerRef.current
    let visibleAnchor: HTMLDivElement | undefined
    if (container && preserved.length > 0) {
      const cRect = container.getBoundingClientRect()
      visibleAnchor = preserved.find((el) => {
        const r = el.getBoundingClientRect()
        return r.bottom > cRect.top + 4 && r.top < cRect.bottom - 4
      })
    }

    const anchor = visibleAnchor || preserved[1] || preserved[0]
    if (anchor) {
      anchorMsgIdRef.current = Number(anchor.dataset.msgId)
      anchorTopRef.current = anchor.getBoundingClientRect().top
    } else {
      anchorMsgIdRef.current = undefined
      anchorTopRef.current = undefined
    }
    prevViewportIdsRef.current = viewportIds
  }

  // 绘制前执行定向惯性滚动或锚点无感复位
  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return

    const itemNodes = Array.from(container.querySelectorAll<HTMLDivElement>('[data-msg-id]'))
    listItemElementsRef.current = itemNodes

    const isNewFocus =
      focusedTarget !== null && focusedTarget.nonce !== lastHandledFocusNonceRef.current

    if (isNewFocus && focusedTarget) {
      const targetEl = container.querySelector<HTMLDivElement>(
        `[data-msg-id="${focusedTarget.messageId}"]`
      )
      if (targetEl) {
        lastHandledFocusNonceRef.current = focusedTarget.nonce
        // 跳楼/回底期间清除用户滚动方向，避免动画结束后立即反方向误触发
        userScrollDirRef.current = null
        isScrollTopJustUpdatedRef.current = true
        animateScroll({
          container,
          element: targetEl,
          position: focusedTarget.position,
          margin: 16,
          forceDirection: focusedTarget.direction,
        })
        lastScrollTopRef.current = container.scrollTop

        if (!focusedTarget.noHighlight) {
          setFlashingId(focusedTarget.messageId)
          window.setTimeout(() => {
            setFlashingId((cur) => (cur === focusedTarget.messageId ? null : cur))
          }, 1800)
        }
      }
    } else if (anchorMsgIdRef.current !== undefined && anchorTopRef.current !== undefined) {
      const anchorEl = container.querySelector<HTMLDivElement>(
        `[data-msg-id="${anchorMsgIdRef.current}"]`
      )
      if (anchorEl) {
        const newAnchorTop = anchorEl.getBoundingClientRect().top
        const delta = newAnchorTop - anchorTopRef.current
        if (Math.abs(delta) >= 0.5) {
          isScrollTopJustUpdatedRef.current = true
          const targetScrollTop = Math.ceil(container.scrollTop + delta)
          resetScroll(container, targetScrollTop)
          // 关键：同步更新 lastScrollTopRef，避免下一帧把本次锚点补偿误判成“用户往反方向滚了 1500px”！
          lastScrollTopRef.current = container.scrollTop
        }
      }
    }

    anchorMsgIdRef.current = undefined
    anchorTopRef.current = undefined

    // 双 rAF 释放锁：确保浏览器已经派发并消费完由 resetScroll 产生的异步 scroll 事件
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      if (containerRef.current) {
        lastScrollTopRef.current = containerRef.current.scrollTop
      }
      isReplacingHistoryRef.current = false
      raf2 = requestAnimationFrame(() => {
        isScrollTopJustUpdatedRef.current = false
      })
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [viewportIds, focusedTarget])

  /**
   * 持久单一 IntersectionObserver（对齐 telegram-tt useIntersectionObserver.ts）：
   * 只在挂载时创建一次，绝不随 viewportIds 变化反复 disconnect / observe！
   */
  useEffect(() => {
    const container = containerRef.current
    const topSentinel = backwardsTriggerRef.current
    const bottomSentinel = forwardsTriggerRef.current
    if (!container || !topSentinel || !bottomSentinel) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          if (entry.target === topSentinel) {
            requestLoadRef.current(LoadDirection.Backwards)
          } else if (entry.target === bottomSentinel) {
            requestLoadRef.current(LoadDirection.Forwards)
          }
        }
      },
      {
        root: container,
        rootMargin: `${MESSAGE_LIST_SENSITIVE_AREA}px 0px`,
      }
    )

    observer.observe(topSentinel)
    observer.observe(bottomSentinel)

    return () => observer.disconnect()
  }, [])

  // 真实滚动监听：记录方向、过滤程序性 scroll、更新回底按钮、边界兜底触发
  const handleContainerScroll = useCallback(() => {
    const container = containerRef.current
    if (!container) return

    const currentTop = container.scrollTop

    // 关键（对齐 telegram-tt MessageList.tsx L783）：跳过由 resetScroll / animateScroll 引起的程序滚动
    if (isScrollTopJustUpdatedRef.current || isReplacingHistoryRef.current || isAnimatingScroll()) {
      lastScrollTopRef.current = currentTop
      return
    }

    const delta = currentTop - lastScrollTopRef.current
    lastScrollTopRef.current = currentTop

    if (delta < -0.5) {
      userScrollDirRef.current = 'up'
    } else if (delta > 0.5) {
      userScrollDirRef.current = 'down'
    }

    // 停止滚动 240ms 后清空滚动方向，保证静止状态下绝不发生任何自激翻页
    window.clearTimeout(scrollIdleTimerRef.current)
    scrollIdleTimerRef.current = window.setTimeout(() => {
      userScrollDirRef.current = null
    }, 240)

    const lastId = viewportIds[viewportIds.length - 1]
    const isNewest = activeRegion.type === 'main' && lastId === GLOBAL_LATEST_MESSAGE_ID
    const distanceFromBottom = container.scrollHeight - currentTop - container.clientHeight
    setShowScrollDownFab(!isNewest || distanceFromBottom > 80)

    if (viewportIds.length <= 1) return

    // 严格按当前真实滑动方向检查对应单侧边界，彻底杜绝双向互触发！
    if (userScrollDirRef.current === 'up' && currentTop <= MESSAGE_LIST_SENSITIVE_AREA) {
      requestLoad(LoadDirection.Backwards)
    } else if (
      userScrollDirRef.current === 'down' &&
      distanceFromBottom <= MESSAGE_LIST_SENSITIVE_AREA
    ) {
      requestLoad(LoadDirection.Forwards)
    }
  }, [activeRegion.type, viewportIds, requestLoad])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const lastId = viewportIds[viewportIds.length - 1]
    const isNewest = activeRegion.type === 'main' && lastId === GLOBAL_LATEST_MESSAGE_ID
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight
    setShowScrollDownFab(!isNewest || distanceFromBottom > 80)
  }, [activeRegion.type, viewportIds])

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      cancelScrollAnimation()
      const container = containerRef.current
      if (!container) return
      if (e.deltaY < 0) {
        userScrollDirRef.current = 'up'
        if (container.scrollTop <= MESSAGE_LIST_SENSITIVE_AREA) {
          requestLoad(LoadDirection.Backwards)
        }
      } else if (e.deltaY > 0) {
        userScrollDirRef.current = 'down'
        const distanceFromBottom =
          container.scrollHeight - container.scrollTop - container.clientHeight
        if (distanceFromBottom <= MESSAGE_LIST_SENSITIVE_AREA) {
          requestLoad(LoadDirection.Forwards)
        }
      }
      window.clearTimeout(scrollIdleTimerRef.current)
      scrollIdleTimerRef.current = window.setTimeout(() => {
        userScrollDirRef.current = null
      }, 240)
    },
    [requestLoad]
  )

  const handleJump = useCallback(
    async (targetId: number) => {
      await focusMessage(targetId)
    },
    [focusMessage]
  )

  const openCodeViewer = useCallback((filePath?: string) => {
    setCodeFilePath(filePath ?? null)
    setCodeOpen(true)
  }, [])

  return (
    <MobileAppFrame>
      <div className="relative flex h-full w-full flex-col tg-chat-bg slide-in-from-right">
        {/* 左上角毛玻璃按钮 + 右上角实时 FPS / 内存监控微标 */}
        <GlassOverlayBar
          onOpenGuide={() => setGuideOpen(true)}
          onOpenCode={() => openCodeViewer()}
          onOpenMonitor={() => setMonitorOpen(true)}
          monitorActive={monitorOpen}
          monitorDot={
            activeRegion.type === 'island'
              ? 'orange'
              : outlyingLists.length > 0
                ? 'purple'
                : undefined
          }
          perf={perf}
          extraActions={[
            {
              key: 'jump',
              icon: <Compass className="h-[15px] w-[15px]" />,
              title: '跳转消息',
              onClick: () => setMonitorOpen(true),
            },
          ]}
        />

        {/* 1:1 Telegram 移动端半透明白底头部 */}
        <div className="shrink-0 flex items-center justify-center border-b border-black/[0.06] bg-white/90 px-4 pt-[52px] pb-2.5 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <div className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-gradient-to-b from-[#54A9EB] to-[#3390EC] text-[13px] font-bold text-white shadow-xs">
              PT
            </div>
            <div className="leading-tight">
              <div className="text-[15px] font-semibold text-[#000000]">Product Team</div>
              <div className="text-[12px] text-[#707579]">5 members</div>
            </div>
          </div>
        </div>

        {/* 1:1 Telegram 消息流 */}
        <div
          ref={containerRef}
          onScroll={handleContainerScroll}
          onWheel={handleWheel}
          onTouchStart={cancelScrollAnimation}
          style={{ overflowAnchor: 'none' }}
          className="relative flex-1 overflow-y-auto px-2.5 pt-2 pb-2 no-scrollbar"
        >
          <div className="flex min-h-full flex-col justify-end">
            <div ref={backwardsTriggerRef} className="backwards-trigger h-px w-full shrink-0" />

            {isLoadingTop && (
              <div className="flex justify-center py-2">
                <Loader2 className="h-4 w-4 animate-spin text-[#3B6B3B]" />
              </div>
            )}

            {viewportIds.map((id, idx) => {
              const msg = messagesById[id]
              if (!msg) return null
              const prevMsg = idx > 0 ? messagesById[viewportIds[idx - 1]] : null
              const nextMsg =
                idx < viewportIds.length - 1 ? messagesById[viewportIds[idx + 1]] : null

              const showDateDivider = !prevMsg || prevMsg.dateGroup !== msg.dateGroup
              const isFirstInGroup =
                showDateDivider || !prevMsg || prevMsg.sender.id !== msg.sender.id
              const isLastInGroup =
                !nextMsg ||
                nextMsg.dateGroup !== msg.dateGroup ||
                nextMsg.sender.id !== msg.sender.id

              const isMe = !!msg.sender.isMe
              const isFlashing = flashingId === msg.id
              const peerColor = TG_PEER_NAME_COLORS[msg.sender.id] || '#3390EC'

              return (
                <div
                  key={msg.id}
                  data-msg-id={msg.id}
                  className={cn(
                    'message-list-item',
                    isFirstInGroup ? 'mt-[7px]' : 'mt-[2px]'
                  )}
                >
                  {showDateDivider && (
                    <div className="my-2.5 flex justify-center">
                      <span className="rounded-full bg-[#3A5A3A]/35 px-3 py-0.5 text-[12px] font-medium text-white backdrop-blur-[4px]">
                        {msg.dateGroup}
                      </span>
                    </div>
                  )}

                  <div
                    className={cn(
                      'flex items-end gap-1.5 rounded-[12px] px-0.5 transition-colors',
                      isMe ? 'flex-row-reverse' : 'flex-row',
                      isFlashing && 'animate-message-flash'
                    )}
                  >
                    {!isMe && (
                      <div className="w-[32px] shrink-0">
                        {isLastInGroup && (
                          <div
                            className={cn(
                              'flex h-[32px] w-[32px] items-center justify-center rounded-full text-[11px] font-bold text-white shadow-xs',
                              msg.sender.avatarBg
                            )}
                          >
                            {msg.sender.name.slice(0, 2)}
                          </div>
                        )}
                      </div>
                    )}

                    <div
                      className={cn(
                        'relative max-w-[80%] px-[10px] py-[6px] text-[14.5px] leading-[1.38] text-[#000000] shadow-[0_1px_1.5px_rgba(16,35,47,0.13)]',
                        isMe
                          ? cn(
                              'bg-[#EEFFDE] rounded-[15px]',
                              isLastInGroup ? 'rounded-br-[4px]' : 'rounded-br-[10px]',
                              !isFirstInGroup && 'rounded-tr-[10px]'
                            )
                          : cn(
                              'bg-white rounded-[15px]',
                              isLastInGroup ? 'rounded-bl-[4px]' : 'rounded-bl-[10px]',
                              !isFirstInGroup && 'rounded-tl-[10px]'
                            )
                      )}
                    >
                      {!isMe && isFirstInGroup && (
                        <div
                          className="mb-0.5 text-[12.5px] font-semibold leading-tight"
                          style={{ color: peerColor }}
                        >
                          {msg.sender.name}
                        </div>
                      )}

                      {msg.replyToId && msg.replyPreview && (
                        <button
                          type="button"
                          onClick={() => void handleJump(msg.replyToId!)}
                          className={cn(
                            'mb-1.5 flex w-full items-stretch gap-2 rounded-[6px] px-2 py-1 text-left transition active:opacity-75 cursor-pointer',
                            isMe
                              ? 'bg-[#4FAE4E]/15 border-l-[2.5px] border-[#4FAE4E]'
                              : 'bg-[#3390EC]/10 border-l-[2.5px] border-[#3390EC]'
                          )}
                        >
                          <div className="min-w-0 flex-1 leading-snug">
                            <div
                              className={cn(
                                'truncate text-[12px] font-semibold',
                                isMe ? 'text-[#3A8E39]' : 'text-[#3390EC]'
                              )}
                            >
                              {msg.replyPreview.split(':')[0]}
                            </div>
                            <div className="truncate text-[12px] text-[#333333]/85">
                              {msg.replyPreview.split(':').slice(1).join(':').trim()}
                            </div>
                          </div>
                        </button>
                      )}

                      {msg.imageUrl && (
                        <div className="mb-1.5 -mx-[4px] overflow-hidden rounded-[10px] bg-black/5">
                          <img
                            src={msg.imageUrl}
                            alt=""
                            loading="lazy"
                            className="h-[146px] w-full object-cover"
                          />
                        </div>
                      )}

                      <div className="break-words whitespace-pre-wrap">
                        <span>{msg.text}</span>
                        <span
                          className={cn(
                            'float-right ml-2 mt-[4px] inline-flex items-center gap-[3px] font-sans text-[11px] leading-none select-none',
                            isMe ? 'text-[#4FAE4E]' : 'text-[#8E9BA5]'
                          )}
                        >
                          <span className="opacity-70">#{msg.id}</span>
                          <span>{msg.timeLabel}</span>
                          {isMe && <CheckCheck className="h-[13px] w-[13px] stroke-[2.2]" />}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}

            {isLoadingBottom && (
              <div className="flex justify-center py-2">
                <Loader2 className="h-4 w-4 animate-spin text-[#3B6B3B]" />
              </div>
            )}

            <div ref={forwardsTriggerRef} className="forwards-trigger h-px w-full shrink-0" />
          </div>
        </div>

        {/* 1:1 Telegram 悬浮圆形回到底部按钮 */}
        {showScrollDownFab && (
          <button
            type="button"
            onClick={() => void scrollToBottom()}
            aria-label="回到底部"
            className="absolute right-3.5 bottom-[68px] z-20 flex h-[42px] w-[42px] items-center justify-center rounded-full bg-white text-[#707579] shadow-[0_2px_10px_rgba(16,35,47,0.18)] transition active:scale-95 cursor-pointer"
          >
            <ArrowDown className="h-5 w-5" />
          </button>
        )}

        {isJumping && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/10 backdrop-blur-[1px]">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-md">
              <Loader2 className="h-5 w-5 animate-spin text-[#3390EC]" />
            </div>
          </div>
        )}

        {/* 1:1 Telegram 悬浮底栏 */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const matched = draft.trim().match(/^#?(\d+)$/)
            if (matched) {
              void handleJump(Number(matched[1]))
            }
            setDraft('')
          }}
          className="shrink-0 flex items-center gap-2 px-2.5 pt-1.5 pb-3"
        >
          <div className="flex h-[44px] flex-1 items-center gap-2 rounded-[22px] bg-white px-3 shadow-[0_1px_4px_rgba(16,35,47,0.12)]">
            <button
              type="button"
              onClick={() => setMonitorOpen(true)}
              aria-label="表情"
              className="flex h-[28px] w-[28px] shrink-0 items-center justify-center text-[#707579] cursor-pointer"
            >
              <Smile className="h-[21px] w-[21px]" />
            </button>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Message"
              className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-[#000000] placeholder:text-[#A2ACB4] outline-none"
            />
            <button
              type="button"
              onClick={() => setMonitorOpen(true)}
              aria-label="附件"
              className="flex h-[28px] w-[28px] shrink-0 items-center justify-center text-[#707579] cursor-pointer"
            >
              <Paperclip className="h-[19px] w-[19px]" />
            </button>
          </div>

          <button
            type={draft.trim() ? 'submit' : 'button'}
            onClick={() => {
              if (!draft.trim()) setMonitorOpen(true)
            }}
            aria-label={draft.trim() ? '发送' : '语音'}
            className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full bg-[#3390EC] text-white shadow-[0_2px_8px_rgba(51,144,236,0.35)] transition active:scale-95 cursor-pointer"
          >
            {draft.trim() ? (
              <Send className="h-[18px] w-[18px] -ml-0.5" />
            ) : (
              <Mic className="h-[20px] w-[20px]" />
            )}
          </button>
        </form>

        {/* 性能与状态监控抽屉 */}
        <MobileBottomSheet
          open={monitorOpen}
          onClose={() => setMonitorOpen(false)}
          title="性能与状态监控"
          maxHeightClassName="max-h-[85%]"
          headerExtra={
            <button
              type="button"
              onClick={() => void resetAll()}
              aria-label="重置"
              className="flex h-[32px] w-[32px] items-center justify-center rounded-full bg-[#F5F5FA] text-[#12122A] cursor-pointer"
            >
              <RotateCcw className="h-[15px] w-[15px]" />
            </button>
          }
        >
          <div className="mb-3.5 grid grid-cols-3 gap-2 border-b border-[#F0F0F7] pb-3 font-mono text-[12px]">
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

          <div className="mb-3 flex flex-wrap gap-1.5">
            {[
              { id: 120, label: '#120 离岛 A' },
              { id: 180, label: '#180 邻岛 B' },
              { id: 520, label: '#520 中段' },
              { id: 870, label: '#870 近主干' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMonitorOpen(false)
                  void handleJump(item.id)
                }}
                className="rounded-full bg-[#F5F5FA] px-3 py-1.5 text-[12px] font-medium text-[#12122A] active:bg-[#6254FF] active:text-white cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMonitorOpen(false)
                void scrollToBottom()
              }}
              className="rounded-full bg-[#6254FF] px-3 py-1.5 text-[12px] font-medium text-white cursor-pointer"
            >
              #1000 底部
            </button>
          </div>

          <div className="mb-4 flex items-center gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const id = Number(jumpInput)
                if (!Number.isNaN(id)) {
                  setMonitorOpen(false)
                  void handleJump(id)
                }
              }}
              className="flex flex-1 items-center overflow-hidden rounded-[42px] bg-[#F5F5FA] pl-3.5 pr-1 py-1"
            >
              <span className="font-mono text-[12px] text-[#8989AB]">#</span>
              <input
                type="number"
                min={GLOBAL_FIRST_MESSAGE_ID}
                max={GLOBAL_LATEST_MESSAGE_ID}
                value={jumpInput}
                onChange={(e) => setJumpInput(e.target.value)}
                placeholder="1-1000"
                className="min-w-0 flex-1 bg-transparent px-1.5 font-mono text-[13px] text-[#12122A] outline-none"
              />
              <button
                type="submit"
                className="rounded-[42px] bg-[#6254FF] px-3.5 py-1 text-[12px] font-medium text-white cursor-pointer"
              >
                跳转
              </button>
            </form>

            <select
              value={mockDelayMs}
              onChange={(e) => setMockDelayMs(Number(e.target.value))}
              className="h-[34px] rounded-[42px] bg-[#F5F5FA] px-3 font-mono text-[12px] font-medium text-[#333333] outline-none"
            >
              <option value={0}>0ms</option>
              <option value={220}>220ms</option>
              <option value={650}>650ms</option>
            </select>
          </div>

          <RegionVisualizer
            totalCachedCount={Object.keys(messagesById).length}
            listedIds={listedIds}
            outlyingLists={outlyingLists}
            viewportIds={viewportIds}
            activeRegion={activeRegion}
            networkFetchCount={networkFetchCount}
            localCacheHitCount={localCacheHitCount}
            budgetPreloadCount={budgetPreloadCount}
            mergeLogs={mergeLogs}
            onJumpTo={(id) => {
              setMonitorOpen(false)
              void handleJump(id)
            }}
            onClearLogs={clearLogs}
          />
        </MobileBottomSheet>

        <GuideBottomDrawer
          open={guideOpen}
          onClose={() => setGuideOpen(false)}
          guide={TELEGRAM_CHAT_GUIDE}
          onOpenCode={openCodeViewer}
        />

        <CodeIdeModal
          open={codeOpen}
          onClose={() => setCodeOpen(false)}
          projectName="telegram-chat-engine"
          files={TELEGRAM_SOURCE_FILES}
          initialFilePath={codeFilePath}
        />
      </div>
    </MobileAppFrame>
  )
}
