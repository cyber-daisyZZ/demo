/**
 * 方案 4：原因可视化对照页 — 展示 Input 在「屏幕上方」与「屏幕下方」时，
 * 软键盘弹起对页面视口（innerHeight / visualViewport.height / offsetTop）的截然不同影响
 */

import { useEffect, useRef, useState } from 'react'

interface ViewportMetrics {
  innerHeight: number
  vvHeight: number
  vvOffsetTop: number
  activePos: 'none' | 'top' | 'bottom'
  activeBottom: number | null
}

export function InputPositionCauseDemo() {
  const topInputRef = useRef<HTMLInputElement>(null)
  const bottomInputRef = useRef<HTMLInputElement>(null)
  const [topVal, setTopVal] = useState('')
  const [bottomVal, setBottomVal] = useState('')

  const [metrics, setMetrics] = useState<ViewportMetrics>(() => ({
    innerHeight: typeof window !== 'undefined' ? window.innerHeight : 0,
    vvHeight:
      typeof window !== 'undefined'
        ? Math.round(window.visualViewport?.height || window.innerHeight)
        : 0,
    vvOffsetTop:
      typeof window !== 'undefined' ? Math.round(window.visualViewport?.offsetTop || 0) : 0,
    activePos: 'none',
    activeBottom: null,
  }))

  useEffect(() => {
    const sync = () => {
      const active = document.activeElement
      let activePos: ViewportMetrics['activePos'] = 'none'
      let activeBottom: number | null = null
      if (topInputRef.current && active === topInputRef.current) {
        activePos = 'top'
        activeBottom = Math.round(topInputRef.current.getBoundingClientRect().bottom)
      } else if (bottomInputRef.current && active === bottomInputRef.current) {
        activePos = 'bottom'
        activeBottom = Math.round(bottomInputRef.current.getBoundingClientRect().bottom)
      }

      setMetrics({
        innerHeight: window.innerHeight,
        vvHeight: Math.round(window.visualViewport?.height || window.innerHeight),
        vvOffsetTop: Math.round(window.visualViewport?.offsetTop || 0),
        activePos,
        activeBottom,
      })
    }

    window.visualViewport?.addEventListener('resize', sync)
    window.visualViewport?.addEventListener('scroll', sync)
    window.addEventListener('resize', sync)
    document.addEventListener('focusin', sync)
    document.addEventListener('focusout', sync)
    sync()

    return () => {
      window.visualViewport?.removeEventListener('resize', sync)
      window.visualViewport?.removeEventListener('scroll', sync)
      window.removeEventListener('resize', sync)
      document.removeEventListener('focusin', sync)
      document.removeEventListener('focusout', sync)
    }
  }, [])

  const kbShrink = Math.max(0, metrics.innerHeight - metrics.vvHeight)

  return (
    <div className="flex h-full w-full flex-col justify-between bg-white px-4 py-4">
      {/* 区域 1：屏幕上方表单 */}
      <section className="rounded-[14px] border border-[#EBEBF4] bg-[#F7F9FC] p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-semibold text-[#12122A]">上方输入框</span>
          <span className="text-[11px] text-[#04C159]">键盘不遮挡</span>
        </div>
        <input
          ref={topInputRef}
          type="text"
          value={topVal}
          onChange={(e) => setTopVal(e.target.value)}
          placeholder="点击测试顶部聚焦..."
          className="mt-2.5 h-[40px] w-full rounded-[10px] border border-[#EBEBF4] bg-white px-3 text-[16px] text-[#12122A] placeholder:text-[#A5A5BE] outline-none focus:border-[#6254FF]"
        />
        <p className="mt-2 text-[12px] leading-[1.55] text-[#616184]">
          输入框位于上半屏，软键盘自底部升起后仍在其下方，系统无需顶起页面，视口偏移通常保持 0px。
        </p>
      </section>

      {/* 中间实时视口读数对照（解释根因） */}
      <section className="my-3 rounded-[14px] border border-[#EBEBF4] bg-white px-4 py-3">
        <div className="grid grid-cols-3 gap-2 text-center font-mono">
          <div>
            <div className="font-sans text-[10.5px] text-[#8989AB]">innerHeight</div>
            <div className="mt-0.5 text-[14px] font-bold text-[#12122A]">
              {metrics.innerHeight}
            </div>
          </div>
          <div>
            <div className="font-sans text-[10.5px] text-[#8989AB]">visualViewport</div>
            <div className="mt-0.5 text-[14px] font-bold text-[#6254FF]">
              {metrics.vvHeight}
            </div>
          </div>
          <div>
            <div className="font-sans text-[10.5px] text-[#8989AB]">offsetTop</div>
            <div className="mt-0.5 text-[14px] font-bold text-[#D96B1B]">
              {metrics.vvOffsetTop}
            </div>
          </div>
        </div>
        <div className="mt-2.5 border-t border-[#F0F0F7] pt-2 text-center text-[11.5px] text-[#616184]">
          {metrics.activePos === 'none' && '请分别点击上方与下方输入框，在手机上观察视口数据变化'}
          {metrics.activePos === 'top' &&
            `已聚焦上方输入框（bottom: ${metrics.activeBottom}px，视口收缩 ${kbShrink}px）`}
          {metrics.activePos === 'bottom' &&
            `已聚焦下方输入框（bottom: ${metrics.activeBottom}px，系统被迫滚动/压缩视口以避开底部键盘）`}
        </div>
      </section>

      {/* 区域 2：屏幕下方表单 */}
      <section className="rounded-[14px] border border-[#EBEBF4] bg-[#F7F9FC] p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-semibold text-[#12122A]">下方输入框</span>
          <span className="text-[11px] text-[#EB4B6D]">触发顶起 / 遮挡</span>
        </div>
        <p className="mt-1.5 text-[12px] leading-[1.55] text-[#616184]">
          输入框处于底部 300px 键盘覆盖区内：iOS 会将整页向上滚动导致顶部标题消失与 fixed 错位，Android 则直接压缩布局高度。
        </p>
        <input
          ref={bottomInputRef}
          type="text"
          value={bottomVal}
          onChange={(e) => setBottomVal(e.target.value)}
          placeholder="点击测试底部聚焦..."
          className="mt-2.5 h-[40px] w-full rounded-[10px] border border-[#EBEBF4] bg-white px-3 text-[16px] text-[#12122A] placeholder:text-[#A5A5BE] outline-none focus:border-[#6254FF]"
        />
      </section>
    </div>
  )
}
