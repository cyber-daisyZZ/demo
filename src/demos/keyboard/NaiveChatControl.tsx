/**
 * 方案 3：无任何键盘适配处理的普通聊天列表（对照组）
 * - 直接使用普通 flex + 底部单输入框
 * - 不锁容器高度、不监听 visualViewport、不阻止外层 touchmove
 * - 发送按钮不加 touchstart/mousedown preventDefault（真机点击发送会先触发 blur 收起键盘！）
 * - 键盘收起后不做 scrollIntoView 复位
 */

import { useRef, useState } from 'react'
import { Gift, ImagePlus, Send } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useMockChatStore } from './useMockChatStore'

export function NaiveChatControl() {
  const messages = useMockChatStore((s) => s.messages)
  const sendTextMessage = useMockChatStore((s) => s.sendTextMessage)
  const [text, setText] = useState('')
  const listRef = useRef<HTMLDivElement>(null)

  const send = () => {
    const trimmed = text.trim()
    if (!trimmed) return
    sendTextMessage(trimmed)
    setText('')
    setTimeout(() => {
      if (listRef.current) {
        listRef.current.scrollTop = listRef.current.scrollHeight
      }
    }, 50)
  }

  return (
    <div className="flex h-full w-full flex-col bg-[#F7F7F7]">
      <div ref={listRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 no-scrollbar">
        {messages.map((item) => {
          const isMe = item.sender === 'me'
          return (
            <div
              key={item.id}
              className={cn('flex flex-col', isMe ? 'items-end' : 'items-start')}
            >
              <div
                className={cn(
                  'max-w-[80%] rounded-[16px] px-3.5 py-2 text-[13.5px] leading-relaxed shadow-[0_1px_2px_rgba(18,18,42,0.05)]',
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
            </div>
          )
        })}
      </div>

      {/* 普通底栏（刻意不加任何防失焦与键盘锁高处理，仅保持对齐美观） */}
      <div className="shrink-0 flex h-[60px] items-center gap-2 border-t border-[#EBEBF4] bg-white px-2.5 pb-2">
        <button
          type="button"
          aria-label="图片"
          className="flex h-[36px] w-[36px] shrink-0 items-center justify-center text-[#616184]"
        >
          <ImagePlus className="h-[20px] w-[20px]" />
        </button>

        <div className="relative flex flex-1 items-center">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') send()
            }}
            placeholder="Message..."
            className="h-[36px] w-full rounded-full bg-[#F5F3F3] pl-3.5 pr-[52px] text-[16px] text-[#12122A] placeholder:text-[#999999] outline-none"
          />
          {text && (
            <button
              type="button"
              onClick={send}
              aria-label="发送"
              className="absolute right-[5px] top-1/2 -translate-y-1/2 flex h-[28px] w-[42px] items-center justify-center rounded-full bg-[#6761FF] text-white cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          aria-label="礼物"
          className="flex h-[36px] w-[36px] shrink-0 items-center justify-center text-[#FF9142]"
        >
          <Gift className="h-[20px] w-[20px]" />
        </button>
      </div>
    </div>
  )
}
