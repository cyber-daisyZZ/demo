// 移动端聊天页键盘适配核心实现（原版逻辑保留 + 普通手机浏览器 visualViewport 桥接兼容）
// 1. stopMove（非 passive touchmove 锁滚 + .message-list-scroll-trigger 白名单）
// 2. keyboardUp / keyboardDown 监听调度
// 3. viewportChanged + window.visualViewport resize/scroll 双监听动态锁高（支持真实手机浏览器与 WebView）
// 4. 键盘收起后 100ms 延迟 document.body.scrollIntoView() 复位（解决 iOS 顶部白条/顶起不回落）
// 5. FAKE INPUT（底栏占位）与 REAL INPUT（-top-32 opacity-0 → bottom-0 opacity-100）双轨切换
// 6. 发送按钮 onTouchStart / onMouseDown preventDefault + stopPropagation 保焦连发
// 7. Reply 引用栏联动 marginBottom（107px / 134px / 49px / 76px）与媒体/打赏按钮偏移

import { useState, useEffect, useRef } from 'react'
import { Gift, ImagePlus, Reply, Send, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { debounce } from '@/demos/waterfall/verbatim/schedulers'
import {
  detectIsIOS,
  ensureViewportBridge,
  isNativeTelegramWebApp,
  readCurrentVisualHeight,
  readCurrentVisualOffsetTop,
} from '../mockTelegramBridge'
import { useMockChatStore } from '../useMockChatStore'

const DEMO_CHANNEL_ID = 'demo-ios-chat'
/** 过滤普通浏览器地址栏展开/收起引起的微小高度波动（一般 40~60px），超过 80px 才判定为软键盘弹起 */
const KEYBOARD_MIN_SHRINK_PX = 80

export interface MessagePageIOSTelemetry {
  showInput: boolean
  containerHeightStyle: string
  initViewportHeight: number
  currentViewportHeight: number
  visualOffsetTop: number
  isIOSDevice: boolean
  isNativeWebView: boolean
  touchMoveLocked: boolean
}

interface VerbatimMessagePageIOSProps {
  onTelemetryChange?: (t: MessagePageIOSTelemetry) => void
}

export function VerbatimMessagePageIOS({
  onTelemetryChange,
}: VerbatimMessagePageIOSProps) {
  const messages = useMockChatStore((s) => s.messages)
  const replyMessage = useMockChatStore((s) => s.replyMessage)
  const setReplyMessage = useMockChatStore((s) => s.setReplyMessage)
  const sendTextMessage = useMockChatStore((s) => s.sendTextMessage)
  const pushLog = useMockChatStore((s) => s.pushLog)

  const [message, setMessage] = useState('')
  const [showInput, setShowInput] = useState(false)
  const [containerHeightStyle, setContainerHeightStyle] = useState('100%')
  const [touchMoveLocked, setTouchMoveLocked] = useState(false)

  const inputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const [initViewportHeight, setInitViewportHeight] = useState(() => readCurrentVisualHeight())
  const [currentViewportHeight, setCurrentViewportHeight] = useState(() => readCurrentVisualHeight())
  const [visualOffsetTop, setVisualOffsetTop] = useState(() => readCurrentVisualOffsetTop())

  const initViewportHeightRef = useRef(initViewportHeight)
  const lastWidthRef = useRef(typeof window !== 'undefined' ? window.innerWidth : 0)

  const closeReply = () => {
    setReplyMessage(null)
  }

  const scrollToBottom = () => {
    setTimeout(() => {
      if (listRef.current) {
        listRef.current.scrollTo({
          top: listRef.current.scrollHeight,
          behavior: 'smooth',
        })
      }
    }, 80)
  }

  const handleSendText = () => {
    const text = message.trim()
    if (text) {
      sendTextMessage(text)
      setMessage('')
      pushLog('SEND', `发送 "${text.slice(0, 18)}"，保持焦点`, 'success')
      scrollToBottom()
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleSendText()
    }
  }

  // mobile submit
  const handleSubmit = (e: React.FormEvent | React.TouchEvent | React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    handleSendText()
  }

  useEffect(() => {
    if (!containerRef.current) return
    const tg = ensureViewportBridge()
    const isIOSDevice = detectIsIOS()
    const isNativeTG = isNativeTelegramWebApp()

    const initialH = isNativeTG ? tg.viewportStableHeight : readCurrentVisualHeight()
    initViewportHeightRef.current = initialH
    setInitViewportHeight(initialH)
    setCurrentViewportHeight(initialH)

    // ===== 核心事件处理函数（放在同一个 effect 闭包内，确保 add/remove 同引用无泄漏） =====
    const stopMove = (e: TouchEvent) => {
      const messageList = document.querySelector('.message-list-scroll-trigger')
      if (messageList && messageList.contains(e.target as Node)) {
        return
      }
      e.preventDefault()
      window.scrollTo(0, 0)
    }

    const scroll = () => {
      window.scrollTo(0, 0)
    }

    const keyboardUp = () => {
      window.scrollTo(0, 0)
      document.body.addEventListener('touchmove', stopMove, {
        passive: false,
      })
      document.addEventListener('touchend', scroll)
      setTouchMoveLocked(true)
    }

    const keyboardDown = () => {
      document.body.removeEventListener('touchmove', stopMove)
      document.removeEventListener('touchend', scroll)
      setTouchMoveLocked(false)
    }

    const applyViewportLayout = (source: string) => {
      if (!containerRef.current) return

      // 横竖屏切换（宽度变化）时重新采集基准高度
      if (window.innerWidth !== lastWidthRef.current) {
        lastWidthRef.current = window.innerWidth
        const freshH = isNativeTG ? tg.viewportStableHeight : readCurrentVisualHeight()
        initViewportHeightRef.current = freshH
        setInitViewportHeight(freshH)
      }

      const currentH = isNativeTG ? tg.viewportStableHeight : readCurrentVisualHeight()
      const offsetTop = readCurrentVisualOffsetTop()

      // 若浏览器工具栏收起导致可视高度比初始值更高，动态抬高基准值
      if (currentH > initViewportHeightRef.current) {
        initViewportHeightRef.current = currentH
        setInitViewportHeight(currentH)
      }

      setCurrentViewportHeight(currentH)
      setVisualOffsetTop(offsetTop)

      const shrinkDelta = initViewportHeightRef.current - currentH
      const threshold = isNativeTG ? 1 : KEYBOARD_MIN_SHRINK_PX
      const isKeyboardVisible = shrinkDelta >= threshold

      if (isKeyboardVisible) {
        // 减去父容器（如顶部 Tab 栏下方区域）相对当前可视视口顶部的偏移，确保底栏严丝合缝贴在软键盘上沿
        const parentTop = containerRef.current.parentElement?.getBoundingClientRect().top ?? 0
        const topInset = Math.max(0, Math.round(parentTop - offsetTop))
        const rawHeight = isIOSDevice || !isNativeTG ? currentH : currentH - 26
        const lockedPx = Math.max(180, rawHeight - topInset)
        const nextH = `${lockedPx}px`
        containerRef.current.style.height = nextH
        containerRef.current.style.top = offsetTop > 0 && parentTop <= 0 ? `${offsetTop}px` : '0px'
        setContainerHeightStyle(nextH)
        keyboardUp()
        setShowInput(true)
        scrollToBottom()
        pushLog(
          `${source} ↑`,
          `键盘弹起 (-${shrinkDelta}px) → 锁高 ${nextH}${offsetTop > 0 ? ` / offsetTop ${offsetTop}px` : ''}`,
          'warn'
        )
      } else {
        containerRef.current.style.height = '100%'
        containerRef.current.style.top = '0px'
        setContainerHeightStyle('100%')
        keyboardDown()
        setShowInput(false)
        setTimeout(() => {
          document.body.scrollIntoView()
        }, 100)
        if (source !== 'init') {
          pushLog(`${source} ↓`, `键盘收起 → 恢复 100% (${currentH}px)`, 'info')
        }
      }
    }

    // 视口变化时防抖执行，避免键盘动画逐帧重排抖动
    const handleViewportChange = debounce(() => applyViewportLayout('viewportChanged'), 80)
    const handleVisualViewportResize = debounce(() => applyViewportLayout('visualViewport'), 80)

    tg?.onEvent('viewportChanged', handleViewportChange)
    window.visualViewport?.addEventListener('resize', handleVisualViewportResize)
    window.visualViewport?.addEventListener('scroll', handleVisualViewportResize)
    applyViewportLayout('init')

    return () => {
      tg?.offEvent('viewportChanged', handleViewportChange)
      window.visualViewport?.removeEventListener('resize', handleVisualViewportResize)
      window.visualViewport?.removeEventListener('scroll', handleVisualViewportResize)
      keyboardDown()
    }
  }, [pushLog])

  useEffect(() => {
    if (replyMessage && replyMessage.channel === DEMO_CHANNEL_ID) {
      inputRef.current?.focus()
    }
  }, [replyMessage])

  useEffect(() => {
    onTelemetryChange?.({
      showInput,
      containerHeightStyle,
      initViewportHeight,
      currentViewportHeight,
      visualOffsetTop,
      isIOSDevice: detectIsIOS(),
      isNativeWebView: isNativeTelegramWebApp(),
      touchMoveLocked,
    })
  }, [
    showInput,
    containerHeightStyle,
    initViewportHeight,
    currentViewportHeight,
    visualOffsetTop,
    touchMoveLocked,
    onTelemetryChange,
  ])

  return (
    <div
      ref={containerRef}
      className={cn(
        'absolute top-0 left-0 right-0 flex flex-col bg-[#f7f7f7] text-[#1f2937] z-[10] overflow-hidden',
        detectIsIOS() ? 'transition-[height] duration-200 ease-in-out' : ''
      )}
      style={{
        height: '100%',
        paddingTop: `calc(var(--tg-safe-area-inset-top) + var(--tg-content-safe-area-inset-top))`,
      }}
    >
      {/* 消息滚动区（保留 .message-list-scroll-trigger 白名单类名） */}
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 message-list-scroll-trigger no-scrollbar"
        style={{
          marginBottom:
            replyMessage && replyMessage.channel === DEMO_CHANNEL_ID
              ? showInput
                ? '107px'
                : '134px'
              : showInput
                ? '49px'
                : '76px',
        }}
      >
        {messages.map((item) => {
          const isMe = item.sender === 'me'
          return (
            <div
              key={item.id}
              className={cn('flex flex-col gap-1', isMe ? 'items-end' : 'items-start')}
            >
              <div className="group flex max-w-[85%] items-end gap-1.5">
                {isMe && (
                  <button
                    type="button"
                    onClick={() =>
                      setReplyMessage({
                        id: item.id,
                        channel: DEMO_CHANNEL_ID,
                        toUsername: item.senderName,
                        message: item.text,
                      })
                    }
                    className="rounded p-1 text-slate-400 opacity-70 hover:bg-slate-200 hover:text-[#6254FF] hover:opacity-100 cursor-pointer"
                    aria-label="回复"
                  >
                    <Reply className="h-3.5 w-3.5" />
                  </button>
                )}
                <div
                  className={cn(
                    'rounded-[16px] px-3.5 py-2 text-[13.5px] leading-relaxed shadow-[0_1px_2px_rgba(18,18,42,0.05)]',
                    isMe
                      ? 'rounded-br-[4px] bg-[#6761FF] text-white'
                      : 'rounded-bl-[4px] bg-white text-[#333333]'
                  )}
                >
                  {item.replyTo && (
                    <div
                      className={cn(
                        'mb-1.5 rounded-[8px] border-l-2 px-2 py-1 text-[11px]',
                        isMe
                          ? 'border-white/70 bg-[#5446F4] text-white/90'
                          : 'border-[#6254FF] bg-[#F7F9FC] text-[#616184]'
                      )}
                    >
                      <div className="font-semibold">{item.replyTo.toUsername}</div>
                      <div className="line-clamp-1">{item.replyTo.message}</div>
                    </div>
                  )}
                  <div>{item.text}</div>
                  <div
                    className={cn(
                      'mt-1 text-right text-[10px]',
                      isMe ? 'text-white/75' : 'text-[#999999]'
                    )}
                  >
                    {item.time}
                  </div>
                </div>
                {!isMe && (
                  <button
                    type="button"
                    onClick={() =>
                      setReplyMessage({
                        id: item.id,
                        channel: DEMO_CHANNEL_ID,
                        toUsername: item.senderName,
                        message: item.text,
                      })
                    }
                    className="rounded p-1 text-slate-400 opacity-70 hover:bg-slate-200 hover:text-[#6254FF] hover:opacity-100 cursor-pointer"
                    aria-label="回复"
                  >
                    <Reply className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Reply Message START */}
      <div
        className={cn(
          'items-center h-[58px] absolute left-0 right-0 bg-[#ffffff] pl-5 pr-3 transition-all',
          replyMessage && replyMessage.channel === DEMO_CHANNEL_ID
            ? 'border-t border-t-[#EBEBF4]'
            : 'border-t-transparent',
          showInput ? 'bottom-[49px]' : 'bottom-[76px]'
        )}
        style={{
          display: replyMessage && replyMessage.channel === DEMO_CHANNEL_ID ? 'flex' : 'none',
        }}
      >
        <div
          className="h-8 bg-[#6254FF]"
          style={{
            width: '2px',
            marginRight: '12px',
          }}
        ></div>

        <div className="flex flex-col flex-1 overflow-hidden text-xs">
          <div className="font-medium text-[#6254FF]">
            Reply to {replyMessage?.toUsername}
          </div>
          <div className="truncate font-normal text-[#333]">{replyMessage?.message}</div>
        </div>

        <button
          type="button"
          className="w-6 h-6 flex items-center justify-center ml-[12px] text-[#707579] hover:text-slate-900 cursor-pointer"
          onClick={closeReply}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      {/* Reply Message END */}

      {/* FAKE INPUT（行高 46px 精确居中：bottom 24px~70px，中线 47px） */}
      <div
        className={cn(
          'flex h-[76px] absolute border-t bottom-0 left-0 right-0 bg-white pl-[48px] pt-[6px]',
          showInput ? 'hidden' : 'block',
          replyMessage && replyMessage.channel === DEMO_CHANNEL_ID
            ? 'border-t-transparent'
            : 'border-t-[#EBEBF4]'
        )}
      >
        <div className="relative flex items-center w-full h-[46px] box-border">
          <div
            onClick={() => {
              inputRef.current?.focus({ preventScroll: true })
              pushLog('FOCUS', 'FAKE INPUT → 触发 REAL INPUT .focus()', 'info')
            }}
            className="flex items-center flex-1 h-[36px] text-[14px] bg-[#F5F3F3] border border-[#F5F3F3] rounded-full pl-3.5 pr-[56px] overflow-hidden cursor-text"
            style={{
              color: message ? '#333333' : '#999999',
            }}
          >
            <span className="flex-1 overflow-hidden whitespace-nowrap truncate">
              {message ? message : 'Message...'}
            </span>
          </div>

          <div className="w-[48px] shrink-0" />

          <div
            onClick={handleSubmit}
            className="absolute items-center justify-center top-1/2 -translate-y-1/2 rounded-full h-[28px] w-[46px] right-[54px] cursor-pointer bg-[#6761FF] z-[999]"
            style={{
              display: message ? 'flex' : 'none',
            }}
          >
            <Send className="h-3.5 w-3.5 text-white" />
          </div>
        </div>
      </div>

      {/* REAL INPUT（行高 48px 精确居中：中线 24px） */}
      <div
        className={cn(
          'flex absolute h-[49px] left-0 right-0 bg-[#ffffff] border-t overflow-hidden pl-[48px]',
          showInput ? 'bottom-0 opacity-100' : '-top-32 opacity-0',
          replyMessage && replyMessage.channel === DEMO_CHANNEL_ID
            ? 'border-t-transparent'
            : 'border-t-[#EBEBF4]'
        )}
      >
        <div className="relative flex h-[48px] items-center w-full">
          <input
            ref={inputRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyPress}
            onFocus={() => {
              if (!detectIsIOS() && !/Android/i.test(navigator.userAgent)) {
                setShowInput(true)
              }
            }}
            onBlur={() => {
              if (!detectIsIOS() && !/Android/i.test(navigator.userAgent)) {
                setShowInput(false)
              }
            }}
            type="text"
            className="flex-1 h-[36px] pl-3.5 text-[16px] bg-[#F5F3F3] rounded-full outline-none placeholder:text-[#999999] text-[#111827] pr-[56px]"
            placeholder="Message..."
          />
          <div className="w-[48px] shrink-0" />
          <div
            onClick={handleSubmit}
            onTouchStart={(e) => {
              e.preventDefault()
              e.stopPropagation()
            }}
            onTouchEnd={handleSubmit}
            onMouseDown={(e) => {
              e.preventDefault()
              e.stopPropagation()
            }}
            onMouseUp={(e) => {
              e.preventDefault()
              e.stopPropagation()
            }}
            className="absolute items-center justify-center rounded-full top-1/2 -translate-y-1/2 h-[28px] w-[46px] right-[54px] cursor-pointer bg-[#6761FF] z-[999]"
            style={{
              display: message ? 'flex' : 'none',
            }}
          >
            <Send className="h-3.5 w-3.5 text-white" />
          </div>
        </div>
      </div>

      {/* 左右图标与输入框严格同中线（FAKE: bottom 29px + 18 = 47px; REAL: bottom 6px + 18 = 24px） */}
      <button
        type="button"
        onClick={() => {
          inputRef.current?.blur()
          pushLog('BLUR', '点击媒体按钮前主动 blur()', 'info')
        }}
        aria-label="发送图片"
        className="absolute left-[6px] flex h-[36px] w-[36px] items-center justify-center text-[#616184] hover:text-[#6254FF] cursor-pointer"
        style={{ zIndex: 98, bottom: showInput ? '6px' : '29px' }}
      >
        <ImagePlus className="h-[20px] w-[20px]" />
      </button>

      <button
        type="button"
        onClick={() => pushLog('ACTION', '触发礼物入口', 'info')}
        aria-label="礼物"
        className="absolute right-[6px] flex h-[36px] w-[36px] items-center justify-center text-[#FF9142] cursor-pointer"
        style={{ zIndex: 98, bottom: showInput ? '6px' : '29px' }}
      >
        <Gift className="h-[20px] w-[20px]" />
      </button>
    </div>
  )
}
