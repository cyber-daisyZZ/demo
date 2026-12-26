import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { MobileAppFrame } from '@/components/MobileAppFrame'

export function HomePage() {
  return (
    <MobileAppFrame>
      <div className="flex h-full flex-col bg-white">
        {/* 极简页头 */}
        <header className="shrink-0 px-5 pt-7 pb-4">
          <h1 className="text-[24px] font-bold tracking-tight text-[#12122A]">
            Cases
          </h1>
        </header>

        {/* 纯视觉化案例卡片 */}
        <div className="flex-1 overflow-y-auto px-4 pb-8 space-y-4 no-scrollbar">
          {/* 1. 图片瀑布流 */}
          <Link
            to="/waterfall"
            className="block overflow-hidden rounded-[18px] border border-[#EBEBF4] bg-white transition active:scale-[0.985]"
          >
            <div className="relative h-[132px] overflow-hidden bg-[#F7F9FC] px-3 pt-3">
              <div className="grid grid-cols-3 gap-2">
                <img
                  src="/mock-media/photo-01.svg"
                  alt=""
                  className="h-[116px] w-full rounded-[8px] object-cover"
                />
                <div className="space-y-2">
                  <img
                    src="/mock-media/photo-03.svg"
                    alt=""
                    className="h-[60px] w-full rounded-[8px] object-cover"
                  />
                  <img
                    src="/mock-media/photo-04.svg"
                    alt=""
                    className="h-[48px] w-full rounded-[8px] object-cover"
                  />
                </div>
                <div className="space-y-2">
                  <img
                    src="/mock-media/photo-08.svg"
                    alt=""
                    className="h-[44px] w-full rounded-[8px] object-cover"
                  />
                  <img
                    src="/mock-media/photo-07.svg"
                    alt=""
                    className="h-[64px] w-full rounded-[8px] object-cover"
                  />
                </div>
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-white to-transparent" />
            </div>

            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <h2 className="text-[16px] font-semibold text-[#12122A]">图片瀑布流</h2>
                <p className="mt-0.5 text-[12px] text-[#8989AB]">虚拟滚动 · 渐进加载</p>
              </div>
              <ChevronRight className="h-[18px] w-[18px] text-[#C1C0D8]" />
            </div>
          </Link>

          {/* 2. 移动端键盘 */}
          <Link
            to="/keyboard"
            className="block overflow-hidden rounded-[18px] border border-[#EBEBF4] bg-white transition active:scale-[0.985]"
          >
            <div className="flex h-[124px] flex-col justify-between bg-[#F7F7F7] px-4 pt-4 pb-3">
              <div className="space-y-2">
                <div className="h-6 w-[56%] rounded-[12px] rounded-bl-[4px] bg-white shadow-[0_1px_2px_rgba(18,18,42,0.04)]" />
                <div className="ml-auto h-6 w-[44%] rounded-[12px] rounded-br-[4px] bg-[#6761FF]" />
              </div>
              <div className="flex h-8 items-center justify-between rounded-full bg-white px-3 border border-[#EBEBF4]">
                <div className="h-2 w-20 rounded-full bg-[#E5E5F0]" />
                <div className="h-5 w-9 rounded-full bg-[#6761FF]" />
              </div>
            </div>

            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <h2 className="text-[16px] font-semibold text-[#12122A]">移动端键盘</h2>
                <p className="mt-0.5 text-[12px] text-[#8989AB]">双输入框 · 视口锁高</p>
              </div>
              <ChevronRight className="h-[18px] w-[18px] text-[#C1C0D8]" />
            </div>
          </Link>

          {/* 3. Telegram 聊天列表 */}
          <Link
            to="/telegram-chat"
            className="block overflow-hidden rounded-[18px] border border-[#EBEBF4] bg-white transition active:scale-[0.985]"
          >
            <div className="flex h-[124px] flex-col justify-center gap-3.5 bg-[#F7F9FC] px-5">
              <div className="space-y-1.5">
                <div className="h-2.5 w-16 rounded-full bg-[#E3E5F2]" />
                <div className="relative h-6 w-full overflow-hidden rounded-full bg-[#E9EBF4]">
                  <div className="absolute top-1 bottom-1 left-[10%] w-[15%] rounded-full bg-[#FF9142]" />
                  <div className="absolute top-1 bottom-1 left-[34%] w-[12%] rounded-full bg-[#FF9142]/75" />
                  <div className="absolute top-1 bottom-1 right-1 w-[26%] rounded-full bg-[#6254FF]" />
                  <div className="absolute top-0 bottom-0 left-[10%] w-[12%] rounded-full border-2 border-[#04C159]" />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="h-2 w-2 rounded-full bg-[#6254FF]" />
                <span className="h-1.5 w-10 rounded-full bg-[#DCDFEA]" />
                <span className="h-2 w-2 rounded-full bg-[#FF9142]" />
                <span className="h-1.5 w-10 rounded-full bg-[#DCDFEA]" />
                <span className="h-2 w-2 rounded-full bg-[#04C159]" />
                <span className="h-1.5 w-8 rounded-full bg-[#DCDFEA]" />
              </div>
            </div>

            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <h2 className="text-[16px] font-semibold text-[#12122A]">Telegram 聊天列表</h2>
                <p className="mt-0.5 text-[12px] text-[#8989AB]">双向滚动 · 离岛合并</p>
              </div>
              <ChevronRight className="h-[18px] w-[18px] text-[#C1C0D8]" />
            </div>
          </Link>
        </div>
      </div>
    </MobileAppFrame>
  )
}
