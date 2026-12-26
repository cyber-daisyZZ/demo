// 方案 1：原版 WebView 聊天键盘适配逻辑（完整保留原项目实现，依赖 Telegram.WebApp 宿主 API）
// 注意：在真实 Telegram Mini App WebView 中生效；在普通手机浏览器中因无宿主 viewportChanged 回调，
// 可直接与「方案 2：浏览器兼容」和「方案 3：无处理对照」做横向对比。

import { useState, useEffect, useRef } from 'react'
import { Gift, ImagePlus, Reply, Send, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { debounce } from '@/demos/waterfall/verbatim/schedulers'
import { useMockChatStore } from '../useMockChatStore'

const DEMO_CHANNEL_ID = 'demo-ios-chat-original'

const isIOS = () => {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !(window as unknown as { MSStream?: unknown }).MSStream
  )
}

export interface OriginalTelemetry {
  hasNativeTgApi: boolean
  showInput: boolean
  containerHeightStyle: string
  initTgViewportHeight: number
  currentTgViewportHeight: number
}

export function MessagePageIOSOriginal({
  onTelemetryChange,
}: {
  onTelemetryChange?: (t: OriginalTelemetry) => void
}) {
  const messages = useMockChatStore((s) => s.messages)
  const replyMessage = useMockChatStore((s) => s.replyMessage)
  const setReplyMessage = useMockChatStore((s) => s.setReplyMessage)
  const sendTextMessage = useMockChatStore((s) => s.sendTextMessage)
  const pushLog = useMockChatStore((s) => s.pushLog)

  const [message, setMessage] = useState('')
  const [showInput, setShowInput] = useState(false)
  const [containerHeightStyle, setContainerHeightStyle] = useState('100%')
  const [initTgViewportHeight, setInitTgViewportHeight] = useState(0)
  const [currentTgViewportHeight, setCurrentTgViewportHeight] = useState(0)
  const [hasNativeTgApi, setHasNativeTgApi] = useState(false)

  const inputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const initTgViewportHeightRef = useRef(0)

  const isIOSDevice = isIOS()

  const scrollToBottom = () => {
    setTimeout(() => {
      if (listRef.current) {
        listRef.current.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
      }
    }, 80)
  }

  const handleSendText = () => {
    const text = message.trim()
    if (text) {
      sendTextMessage(text)
      setMessage('')
      scrollToBottom()
    }
  }

  const handleSubmit = (e: React.FormEvent | React.TouchEvent | React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    handleSendText()
  }

  useEffect(() => {
    if (!containerRef.current) return
    // 严格读取原生宿主对象（不注入浏览器 visualViewport 桥接）
    const rawTg = window.Telegram?.WebApp
    const nativeTg = rawTg && !rawTg.__isBrowserBridge ? rawTg : undefined
    setHasNativeTgApi(Boolean(nativeTg))

    if (!nativeTg) {
      pushLog('WebView原版', '当前非 WebView 宿主，无原生 viewportStableHeight API', 'warn')
      return
    }

    initTgViewportHeightRef.current = nativeTg.viewportStableHeight
    setInitTgViewportHeight(nativeTg.viewportStableHeight)
    setCurrentTgViewportHeight(nativeTg.viewportStableHeight)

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
      document.body.addEventListener('touchmove', stopMove, { passive: false })
      document.addEventListener('touchend', scroll)
    }

    const keyboardDown = () => {
      document.body.removeEventListener('touchmove', stopMove)
      document.removeEventListener('touchend', scroll)
    }

    // 原版逻辑：仅依赖 tg.viewportStableHeight 与 initTgViewportHeightRef 对比
    const handleViewportChange = debounce(() => {
      if (!containerRef.current) return
      setCurrentTgViewportHeight(nativeTg.viewportStableHeight)
      if (nativeTg.viewportStableHeight < initTgViewportHeightRef.current) {
        const nextH = `${isIOSDevice ? nativeTg.viewportStableHeight : nativeTg.viewportStableHeight - 26}px`
        containerRef.current.style.height = nextH
        setContainerHeightStyle(nextH)
        keyboardUp()
        setShowInput(true)
      } else {
        containerRef.current.style.height = '100vh'
        setContainerHeightStyle('100vh')
        keyboardDown()
        setShowInput(false)
      }
    }, 100)

    const handleVisualViewportResize = debounce(() => {
      if (!containerRef.current || !window.visualViewport) return
      setCurrentTgViewportHeight(nativeTg.viewportStableHeight)
      if (nativeTg.viewportStableHeight < initTgViewportHeightRef.current) {
        const nextH = `${isIOSDevice ? nativeTg.viewportStableHeight : nativeTg.viewportStableHeight - 26}px`
        containerRef.current.style.height = nextH
        setContainerHeightStyle(nextH)
        setShowInput(true)
      } else {
        containerRef.current.style.height = '100vh'
        setContainerHeightStyle('100vh')
        setShowInput(false)
        setTimeout(() => {
          document.body.scrollIntoView()
        }, 100)
      }
    }, 100)

    nativeTg.onEvent('viewportChanged', handleViewportChange)
    handleVisualViewportResize()
    window.visualViewport?.addEventListener('resize', handleVisualViewportResize)
    window.visualViewport?.addEventListener('scroll', handleVisualViewportResize)

    return () => {
      nativeTg.offEvent('viewportChanged', handleViewportChange)
      window.visualViewport?.removeEventListener('resize', handleVisualViewportResize)
      window.visualViewport?.removeEventListener('scroll', handleVisualViewportResize)
      keyboardDown()
    }
  }, [isIOSDevice, pushLog])

  useEffect(() => {
    onTelemetryChange?.({
      hasNativeTgApi,
      showInput,
      containerHeightStyle,
      initTgViewportHeight,
      currentTgViewportHeight,
    })
  }, [
    hasNativeTgApi,
    showInput,
    containerHeightStyle,
    initTgViewportHeight,
    currentTgViewportHeight,
    onTelemetryChange,
  ])

  const hasReply = replyMessage && replyMessage.channel === DEMO_CHANNEL_ID

  return (
    <div
      ref={containerRef}
      className={cn(
        'absolute top-0 left-0 right-0 flex flex-col bg-[#f7f7f7] text-[#1f2937] z-[10] overflow-hidden',
        isIOSDevice ? 'transition-[height] duration-200 ease-in-out' : ''
      )}
      style={{ height: '100%' }}
    >
      {/* 消息列表 */}
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 message-list-scroll-trigger no-scrollbar"
        style={{
          marginBottom: hasReply ? (showInput ? '107px' : '134px') : showInput ? '49px' : '76px',
        }}
      >
        {messages.map((item) => {
          const isMe = item.sender === 'me'
          return (
            <div
              key={item.id}
              className={cn('flex flex-col gap-1', isMe ? 'items-end' : 'items-start')}
            >
              <div className="flex max-w-[85%] items-end gap-1.5">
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
                    className="rounded p-1 text-[#999999] hover:text-[#6254FF] cursor-pointer"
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
                    className="rounded p-1 text-[#999999] hover:text-[#6254FF] cursor-pointer"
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

      {/* Reply Bar */}
      <div
        className={cn(
          'items-center h-[58px] absolute left-0 right-0 bg-white pl-5 pr-3 border-t border-[#EBEBF4]',
          showInput ? 'bottom-[49px]' : 'bottom-[76px]'
        )}
        style={{ display: hasReply ? 'flex' : 'none' }}
      >
        <div className="h-8 w-[2px] bg-[#6254FF] mr-3" />
        <div className="flex flex-col flex-1 overflow-hidden text-xs">
          <div className="font-medium text-[#6254FF]">Reply to {replyMessage?.toUsername}</div>
          <div className="truncate text-[#333333]">{replyMessage?.message}</div>
        </div>
        <button
          type="button"
          className="w-6 h-6 flex items-center justify-center ml-3 text-[#707579] cursor-pointer"
          onClick={() => setReplyMessage(null)}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* FAKE INPUT（行高 46px 居中对齐：bottom 24px~70px，中线 47px） */}
      <div
        className={cn(
          'absolute bottom-0 left-0 right-0 h-[76px] border-t bg-white pl-[48px] pt-[6px]',
          showInput ? 'hidden' : 'block',
          hasReply ? 'border-t-transparent' : 'border-t-[#EBEBF4]'
        )}
      >
        <div className="relative flex h-[46px] w-full items-center">
          <div
            onClick={() => inputRef.current?.focus()}
            className="flex flex-1 h-[36px] items-center rounded-full bg-[#F5F3F3] pl-3.5 pr-[56px] text-[14px] overflow-hidden cursor-text"
            style={{ color: message ? '#333333' : '#999999' }}
          >
            <span className="truncate">{message || 'Message...'}</span>
          </div>
          <div className="w-[48px] shrink-0" />
          <div
            onClick={handleSubmit}
            className="absolute right-[54px] top-1/2 -translate-y-1/2 items-center justify-center rounded-full h-[28px] w-[46px] cursor-pointer bg-[#6761FF] z-[999]"
            style={{ display: message ? 'flex' : 'none' }}
          >
            <Send className="h-3.5 w-3.5 text-white" />
          </div>
        </div>
      </div>

      {/* REAL INPUT（行高 48px 居中对齐：中线 24px） */}
      <div
        className={cn(
          'flex absolute h-[49px] left-0 right-0 bg-white border-t overflow-hidden pl-[48px]',
          showInput ? 'bottom-0 opacity-100' : '-top-32 opacity-0',
          hasReply ? 'border-t-transparent' : 'border-t-[#EBEBF4]'
        )}
      >
        <div className="relative flex h-[48px] w-full items-center">
          <input
            ref={inputRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                handleSendText()
              }
            }}
            type="text"
            className="flex-1 h-[36px] rounded-full bg-[#F5F3F3] pl-3.5 pr-[56px] text-[16px] text-[#111827] placeholder:text-[#999999] outline-none"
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
            className="absolute right-[54px] top-1/2 -translate-y-1/2 items-center justify-center rounded-full h-[28px] w-[46px] cursor-pointer bg-[#6761FF] z-[999]"
            style={{ display: message ? 'flex' : 'none' }}
          >
            <Send className="h-3.5 w-3.5 text-white" />
          </div>
        </div>
      </div>

      {/* 左右图标与输入框严格共中线（FAKE: bottom 29px + 18 = 47px; REAL: bottom 6px + 18 = 24px） */}
      <button
        type="button"
        onClick={() => inputRef.current?.blur()}
        aria-label="发送图片"
        className="absolute left-[6px] flex h-[36px] w-[36px] items-center justify-center text-[#616184] cursor-pointer"
        style={{ zIndex: 98, bottom: showInput ? '6px' : '29px' }}
      >
        <ImagePlus className="h-[20px] w-[20px]" />
      </button>

      <button
        type="button"
        aria-label="礼物"
        className="absolute right-[6px] flex h-[36px] w-[36px] items-center justify-center text-[#FF9142] cursor-pointer"
        style={{ zIndex: 98, bottom: showInput ? '6px' : '29px' }}
      >
        <Gift className="h-[20px] w-[20px]" />
      </button>
    </div>
  )
}
