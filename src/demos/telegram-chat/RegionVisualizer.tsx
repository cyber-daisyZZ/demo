import { Trash2 } from 'lucide-react'
import { ActiveRegion, RegionMergeLog } from './types'
import {
  formatRange,
  GLOBAL_LATEST_MESSAGE_ID,
  MESSAGE_LIST_VIEWPORT_LIMIT,
} from './regionMerge'

interface RegionVisualizerProps {
  totalCachedCount: number
  listedIds: number[]
  outlyingLists: number[][]
  viewportIds: number[]
  activeRegion: ActiveRegion
  networkFetchCount: number
  localCacheHitCount: number
  budgetPreloadCount: number
  mergeLogs: RegionMergeLog[]
  onJumpTo: (id: number) => void
  onClearLogs: () => void
}

function toPercent(id: number): number {
  return ((id - 1) / (GLOBAL_LATEST_MESSAGE_ID - 1)) * 100
}

function rangeStyle(ids: number[]): { left: string; width: string } {
  if (ids.length === 0) return { left: '0%', width: '0%' }
  const left = toPercent(ids[0])
  const right = toPercent(ids[ids.length - 1])
  return {
    left: `${left}%`,
    width: `${Math.max(1.8, right - left)}%`,
  }
}

export function RegionVisualizer({
  totalCachedCount,
  listedIds,
  outlyingLists,
  viewportIds,
  activeRegion,
  networkFetchCount,
  localCacheHitCount,
  budgetPreloadCount,
  mergeLogs,
  onJumpTo,
  onClearLogs,
}: RegionVisualizerProps) {
  return (
    <div className="divide-y divide-[#F0F0F7]">
      {/* 1. 全局 1 ~ 1000 区间拓扑条 */}
      <section className="pb-4">
        <div className="flex items-center justify-between text-[12px]">
          <span className="font-medium text-[#616184]">区间拓扑 (#1 → #1000)</span>
          <span className="font-medium text-[#12122A]">
            {activeRegion.type === 'main' ? '主干区' : `离岛 #${activeRegion.islandIndex + 1}`}
          </span>
        </div>

        <div className="mt-2.5">
          <div className="relative h-6 w-full overflow-hidden rounded-full bg-[#ECEEF6]">
            {[250, 500, 750].map((mark) => (
              <div
                key={mark}
                className="absolute top-0 bottom-0 w-px bg-white/80"
                style={{ left: `${toPercent(mark)}%` }}
              />
            ))}

            {outlyingLists.map((island, idx) => (
              <button
                key={`${island[0]}-${island[island.length - 1]}`}
                type="button"
                onClick={() => onJumpTo(island[Math.floor(island.length / 2)])}
                title={`离岛 #${idx + 1}: ${formatRange(island)}`}
                style={rangeStyle(island)}
                className="absolute top-1 bottom-1 rounded-full bg-[#FF9142] transition-all duration-300 cursor-pointer"
              />
            ))}

            {listedIds.length > 0 && (
              <button
                type="button"
                onClick={() => onJumpTo(listedIds[listedIds.length - 1])}
                title={`主干 listedIds: ${formatRange(listedIds)}`}
                style={rangeStyle(listedIds)}
                className="absolute top-1 bottom-1 rounded-full bg-[#6254FF] transition-all duration-300 cursor-pointer"
              />
            )}

            {viewportIds.length > 0 && (
              <div
                style={rangeStyle(viewportIds)}
                className="pointer-events-none absolute top-0 bottom-0 rounded-full border-2 border-[#04C159] bg-[#04C159]/18 transition-all duration-200"
              />
            )}
          </div>

          <div className="mt-1.5 flex justify-between font-mono text-[10px] text-[#8989AB]">
            <span>#1</span>
            <span>#250</span>
            <span>#500</span>
            <span>#750</span>
            <span>#1000</span>
          </div>
        </div>

        <div className="mt-3 space-y-1.5 font-mono text-[11.5px]">
          <div className="flex justify-between gap-2">
            <span className="text-[#6254FF]">listedIds</span>
            <span className="text-[#333333]">{formatRange(listedIds)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="shrink-0 text-[#D96B1B]">outlying ({outlyingLists.length})</span>
            <span className="text-right text-[#333333]">
              {outlyingLists.length === 0
                ? '无'
                : outlyingLists.map((isl, i) => `岛${i + 1}:${formatRange(isl)}`).join(' · ')}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#04C159]">viewportIds</span>
            <span className="text-[#333333]">{formatRange(viewportIds)}</span>
          </div>
        </div>
      </section>

      {/* 2. 四项计数（无边框平铺） */}
      <section className="grid grid-cols-2 gap-y-3 gap-x-4 py-3.5 text-[12px]">
        <div>
          <div className="text-[#8989AB]">DOM 重叠窗口</div>
          <div className="mt-0.5 font-mono text-[16px] font-bold text-[#12122A]">
            {viewportIds.length}{' '}
            <span className="text-[11px] font-normal text-[#8989AB]">
              / {MESSAGE_LIST_VIEWPORT_LIMIT}
            </span>
          </div>
        </div>
        <div>
          <div className="text-[#8989AB]">byId 缓存池</div>
          <div className="mt-0.5 font-mono text-[16px] font-bold text-[#12122A]">
            {totalCachedCount}{' '}
            <span className="text-[11px] font-normal text-[#8989AB]">/ 1000</span>
          </div>
        </div>
        <div>
          <div className="text-[#8989AB]">0ms 本地命中</div>
          <div className="mt-0.5 font-mono text-[16px] font-bold text-[#6254FF]">
            {localCacheHitCount}
          </div>
        </div>
        <div>
          <div className="text-[#8989AB]">预算预加载 / 总请求</div>
          <div className="mt-0.5 font-mono text-[16px] font-bold text-[#12122A]">
            {budgetPreloadCount} / {networkFetchCount}
          </div>
        </div>
      </section>

      {/* 3. 区域合并日志 */}
      <section className="pt-3.5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[12px] font-medium text-[#616184]">合并日志</span>
          <button
            type="button"
            onClick={onClearLogs}
            className="flex items-center gap-1 text-[11px] text-[#8989AB] cursor-pointer"
          >
            <Trash2 className="h-3 w-3" />
            <span>清空</span>
          </button>
        </div>

        <div className="max-h-[190px] divide-y divide-[#F2F2F8] overflow-y-auto text-[12px] no-scrollbar">
          {mergeLogs.length === 0 ? (
            <div className="py-4 text-center text-[#8989AB]">暂无记录</div>
          ) : (
            mergeLogs.map((log) => (
              <div key={log.id} className="py-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-medium text-[#12122A]">{log.title}</span>
                  <span className="shrink-0 font-mono text-[10px] text-[#8989AB]">{log.time}</span>
                </div>
                <div className="mt-0.5 text-[11.5px] text-[#616184]">{log.detail}</div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  )
}
