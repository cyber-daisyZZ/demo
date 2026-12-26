/**
 * ============================================================================
 * Telegram 聊天列表核心算法模块（严格提炼自 Telegram Web 源码）
 * ============================================================================
 * 核心参数完全对齐 Telegram 生产配置：
 *   - MESSAGE_LIST_SLICE = 40          单次分页 / 半窗长度
 *   - MESSAGE_LIST_VIEWPORT_LIMIT = 80 滑动窗口上限（2 * SLICE，保证 40 条重叠不闪屏）
 *   - MESSAGE_LIST_SENSITIVE_AREA = 750 IntersectionObserver 提前 750px 预触达
 *
 * 核心算法：
 *   1. getViewportSlice          不对称 80 条重叠切片 + 本地缓存命中判定（areSomeLocal / areAllLocal）
 *   2. mergeIdRanges             离岛区间归并（支持重叠与相邻接壤合并）
 *   3. areSortedArraysIntersecting 离岛与主干交集检测 → 触发离岛并入主干
 */

import { ActiveRegion, LoadDirection, MergeEventType } from './types'

/** Telegram 生产常量：单片大小 40，窗口最大容量 80（双倍重叠窗口） */
export const MESSAGE_LIST_SLICE = 40
export const MESSAGE_LIST_VIEWPORT_LIMIT = MESSAGE_LIST_SLICE * 2
/**
 * 移动端 393px 视口下的预触达敏感区（px）：
 * 既提前约半屏~一屏触发无感加载，又严格满足 `2 * SENSITIVE_AREA + viewportHeight < 40条短消息总高`，
 * 从几何上杜绝顶部与底部哨兵同时相交引起的上下震荡。
 */
export const MESSAGE_LIST_SENSITIVE_AREA = 420

/** 全局模拟消息边界（#1 ~ #1000） */
export const GLOBAL_FIRST_MESSAGE_ID = 1
export const GLOBAL_LATEST_MESSAGE_ID = 1000

/** 1. 双指针 O(N + M) 合并两个升序去重数组 */
export function mergeSortedUniqueIds(listA: number[], listB: number[]): number[] {
  const result: number[] = []
  let i = 0
  let j = 0

  while (i < listA.length && j < listB.length) {
    const a = listA[i]
    const b = listB[j]
    if (a < b) {
      if (result[result.length - 1] !== a) result.push(a)
      i++
    } else if (b < a) {
      if (result[result.length - 1] !== b) result.push(b)
      j++
    } else {
      if (result[result.length - 1] !== a) result.push(a)
      i++
      j++
    }
  }

  while (i < listA.length) {
    const a = listA[i++]
    if (result[result.length - 1] !== a) result.push(a)
  }
  while (j < listB.length) {
    const b = listB[j++]
    if (result[result.length - 1] !== b) result.push(b)
  }

  return result
}

/** 2. 判断两个升序数组是否存在交集或紧邻接壤 */
export function areSortedArraysIntersecting(a: number[], b: number[]): boolean {
  if (a.length === 0 || b.length === 0) return false
  return a[a.length - 1] + 1 >= b[0] && b[b.length - 1] + 1 >= a[0]
}

/** 3. 判断两个升序数组是否完全一致（用于 safeReplaceViewportIds 避免无意义重渲染） */
export function areSortedArraysEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false
  }
  return true
}

/** 4. O(log N) 二分查找定位目标 ID 在升序数组中最接近的索引 */
export function findClosestIndex(sortedIds: number[], targetId: number): number {
  if (sortedIds.length === 0) return -1
  if (targetId <= sortedIds[0]) return 0
  if (targetId >= sortedIds[sortedIds.length - 1]) return sortedIds.length - 1

  let left = 0
  let right = sortedIds.length - 1
  while (left <= right) {
    const mid = Math.floor((left + right) / 2)
    if (sortedIds[mid] === targetId) return mid
    if (sortedIds[mid] < targetId) left = mid + 1
    else right = mid - 1
  }
  return Math.max(0, right)
}

export function formatRange(ids: number[]): string {
  if (ids.length === 0) return '[空]'
  return `[#${ids[0]}..#${ids[ids.length - 1]}] (${ids.length}条)`
}

export interface ViewportSliceResult {
  newViewportIds: number[]
  areSomeLocal: boolean
  areAllLocal: boolean
}

/**
 * 5. 核心切片函数（完全对齐 Telegram api/messages.ts -> getViewportSlice）
 *
 * 关键奥秘：为什么 Telegram 向上滚动不会闪屏、不会突然截断屏幕内容？
 * - Backwards 时，offsetId 为当前视口顶部第一条（viewportIds[0]）：
 *     from = index - 40, to = index + 40 - 1
 *     => 新视口包含「上方新加载的 40 条 + 原先已经在屏幕里的 40 条」（共 80 条！）
 *     => 当前屏幕正在看的消息以及下方一整屏的消息全都稳稳留在 DOM 里不被卸载，
 *        而新消息在屏幕上方 750px 之外悄无声息地拼进来！
 * - Forwards 时同理，保留上方 40 条 + 新增下方 40 条（共 80 条）。
 * - Around（跳楼定位）时，sliceSize = 20，围绕目标左右各取 20 条（共 40 条）。
 */
export function getViewportSlice(
  sourceIds: number[],
  offsetId: number | undefined,
  direction: LoadDirection
): ViewportSliceResult {
  const { length } = sourceIds
  if (length === 0) {
    return { newViewportIds: [], areSomeLocal: false, areAllLocal: false }
  }

  const index = offsetId !== undefined ? findClosestIndex(sourceIds, offsetId) : -1
  const isBackwards = direction === LoadDirection.Backwards
  const isAround = direction === LoadDirection.Around

  const indexForDirection = isBackwards ? index : index + 1 || length
  const sliceSize = isAround ? Math.round(MESSAGE_LIST_SLICE / 2) : MESSAGE_LIST_SLICE

  const from = indexForDirection - sliceSize
  const to = indexForDirection + sliceSize - 1
  const newViewportIds = sourceIds.slice(Math.max(0, from), to + 1)

  let areSomeLocal = false
  let areAllLocal = false

  switch (direction) {
    case LoadDirection.Backwards:
      areSomeLocal = indexForDirection > 0
      // 已在本地缓存够 40 条，或者已经到达全局最早 #1，均视为本地完全满足
      areAllLocal = from >= 0 || sourceIds[0] <= GLOBAL_FIRST_MESSAGE_ID
      break
    case LoadDirection.Forwards:
      areSomeLocal = indexForDirection < length
      // 已在本地缓存够 40 条，或者已经到达全局最新 #1000，均视为本地完全满足
      areAllLocal = to <= length - 1 || sourceIds[length - 1] >= GLOBAL_LATEST_MESSAGE_ID
      break
    case LoadDirection.Around:
    default: {
      const exactExists = offsetId !== undefined && sourceIds[index] === offsetId
      const leftOk = from >= 0 || sourceIds[0] <= GLOBAL_FIRST_MESSAGE_ID
      const rightOk = to <= length - 1 || sourceIds[length - 1] >= GLOBAL_LATEST_MESSAGE_ID
      areSomeLocal = exactExists && newViewportIds.length > 0
      areAllLocal = exactExists && leftOk && rightOk
      break
    }
  }

  return { newViewportIds, areSomeLocal, areAllLocal }
}

/**
 * 6. 离岛区间归并（直接提炼自 Telegram helpers/messages.ts -> mergeIdRanges）
 * 将新区间插入离岛集合，按首 ID 排序后将所有重叠或紧邻（prev[end] + 1 >= next[0]）的离岛合并为一座。
 */
export function mergeIdRanges(ranges: number[][], idsUpdate: number[]): number[][] {
  if (idsUpdate.length === 0) return ranges

  const sortedUpdate = [...new Set(idsUpdate)].sort((a, b) => a - b)
  const candidates = [...ranges.map((r) => [...r]), sortedUpdate]
  candidates.sort((a, b) => a[0] - b[0])

  const merged: number[][] = []
  for (const current of candidates) {
    const prev = merged[merged.length - 1]
    if (prev && areSortedArraysIntersecting(prev, current)) {
      merged[merged.length - 1] = mergeSortedUniqueIds(prev, current)
    } else {
      merged.push(current)
    }
  }
  return merged
}

export interface RegionMergeInput {
  listedIds: number[]
  outlyingLists: number[][]
  incomingIds: number[]
  isOutlyingRequest: boolean
  isBudgetPreload?: boolean
}

export interface RegionMergeOutput {
  listedIds: number[]
  outlyingLists: number[][]
  resolvedRegion: ActiveRegion
  events: { type: MergeEventType; title: string; detail: string }[]
}

/**
 * 7. 多区域状态归并（完全对齐 Telegram loadViewportMessages 合并流）
 *   ① 若在主干或触碰主干 → updateListedIds
 *   ② 若在离岛 → updateOutlyingLists（通过 mergeIdRanges 自动处理离岛扩展与岛岛合并）
 *   ③ 若任意离岛与 listedIds 出现交集/接壤 → 整座离岛吸收进 listedIds 并移除该离岛
 */
export function mergeRegions({
  listedIds,
  outlyingLists,
  incomingIds,
  isOutlyingRequest,
  isBudgetPreload = false,
}: RegionMergeInput): RegionMergeOutput {
  const sortedIncoming = [...new Set(incomingIds)].sort((a, b) => a - b)
  const events: { type: MergeEventType; title: string; detail: string }[] = []

  if (sortedIncoming.length === 0) {
    return { listedIds, outlyingLists, resolvedRegion: { type: 'main' }, events }
  }

  let nextListedIds = listedIds
  let nextOutlyingLists = outlyingLists.map((list) => [...list])

  const touchesMainDirectly =
    !isOutlyingRequest ||
    listedIds.length === 0 ||
    sortedIncoming[sortedIncoming.length - 1] >= GLOBAL_LATEST_MESSAGE_ID ||
    areSortedArraysIntersecting(listedIds, sortedIncoming)

  if (touchesMainDirectly) {
    const prevRange = formatRange(listedIds)
    nextListedIds = mergeSortedUniqueIds(listedIds, sortedIncoming)
    if (listedIds.length === 0) {
      events.push({
        type: 'INIT_MAIN',
        title: '初始化主干 (listedIds)',
        detail: `${formatRange(nextListedIds)}`,
      })
    } else if (isBudgetPreload) {
      events.push({
        type: 'BUDGET_PRELOAD',
        title: '静默预算预加载 (Budget Preload)',
        detail: `提前缓存 ${formatRange(sortedIncoming)} → 主干 ${formatRange(nextListedIds)}`,
      })
    } else {
      events.push({
        type: 'EXTEND_MAIN',
        title: '主干区间扩展',
        detail: `${prevRange} ∪ ${formatRange(sortedIncoming)} → ${formatRange(nextListedIds)}`,
      })
    }
  } else {
    const prevIslandCount = nextOutlyingLists.length
    const touchingCount = nextOutlyingLists.filter((isl) =>
      areSortedArraysIntersecting(isl, sortedIncoming)
    ).length

    nextOutlyingLists = mergeIdRanges(nextOutlyingLists, sortedIncoming)

    if (touchingCount === 0) {
      events.push({
        type: 'CREATE_ISLAND',
        title: '创建离岛 (outlyingLists)',
        detail: `跳楼新建离岛 ${formatRange(sortedIncoming)}，跳过中间冗余拉取`,
      })
    } else if (nextOutlyingLists.length < prevIslandCount) {
      events.push({
        type: 'MERGE_ISLANDS',
        title: '多座离岛接壤合并',
        detail: `离岛数 ${prevIslandCount} → ${nextOutlyingLists.length}：${nextOutlyingLists.map(formatRange).join(' , ')}`,
      })
    } else if (isBudgetPreload) {
      events.push({
        type: 'BUDGET_PRELOAD',
        title: '离岛静默预加载 (Budget Preload)',
        detail: `提前缓存离岛相邻页 ${formatRange(sortedIncoming)}`,
      })
    } else {
      events.push({
        type: 'EXTEND_ISLAND',
        title: '离岛区间扩展',
        detail: `并入 ${formatRange(sortedIncoming)}`,
      })
    }
  }

  // 检查是否已有离岛触碰主干 listedIds → 若接壤则全部吸收并入主干
  const remainingIslands: number[][] = []
  for (const island of nextOutlyingLists) {
    if (nextListedIds.length > 0 && areSortedArraysIntersecting(nextListedIds, island)) {
      const prevMain = formatRange(nextListedIds)
      nextListedIds = mergeSortedUniqueIds(nextListedIds, island)
      events.push({
        type: 'ABSORB_INTO_MAIN',
        title: '离岛并入主干 (listedIds)',
        detail: `离岛 ${formatRange(island)} ∪ ${prevMain} → ${formatRange(nextListedIds)}`,
      })
    } else {
      remainingIslands.push(island)
    }
  }

  const sampleId = sortedIncoming[0]
  if (
    nextListedIds.length > 0 &&
    sampleId >= nextListedIds[0] &&
    sampleId <= nextListedIds[nextListedIds.length - 1]
  ) {
    return {
      listedIds: nextListedIds,
      outlyingLists: remainingIslands,
      resolvedRegion: { type: 'main' },
      events,
    }
  }

  const islandIndex = remainingIslands.findIndex(
    (island) => sampleId >= island[0] && sampleId <= island[island.length - 1]
  )
  return {
    listedIds: nextListedIds,
    outlyingLists: remainingIslands,
    resolvedRegion: islandIndex >= 0 ? { type: 'island', islandIndex } : { type: 'main' },
    events,
  }
}

export function locateMessageRegion(
  listedIds: number[],
  outlyingLists: number[][],
  targetId: number
): ActiveRegion | null {
  if (
    listedIds.length > 0 &&
    targetId >= listedIds[0] &&
    targetId <= listedIds[listedIds.length - 1]
  ) {
    return { type: 'main' }
  }
  const idx = outlyingLists.findIndex(
    (isl) => isl.length > 0 && targetId >= isl[0] && targetId <= isl[isl.length - 1]
  )
  return idx >= 0 ? { type: 'island', islandIndex: idx } : null
}
