/**
 * ============================================================================
 * Telegram 聊天列表状态管理（Zustand · 复刻 loadWithBudget + 请求升级防丢单 + 彻底销毁清理）
 * ============================================================================
 */

import { create } from 'zustand'
import {
  ActiveRegion,
  ChatMessage,
  FocusDirection,
  FocusedTarget,
  LoadDirection,
  MergeEventType,
  RegionMergeLog,
} from './types'
import {
  areSortedArraysEqual,
  formatRange,
  getViewportSlice,
  GLOBAL_FIRST_MESSAGE_ID,
  GLOBAL_LATEST_MESSAGE_ID,
  locateMessageRegion,
  mergeRegions,
  MESSAGE_LIST_SLICE,
} from './regionMerge'
import { fetchMockTelegramMessages } from './mockTelegramServer'

interface TelegramChatStore {
  messagesById: Record<number, ChatMessage>
  listedIds: number[]
  outlyingLists: number[][]
  viewportIds: number[]

  activeRegion: ActiveRegion
  isLoadingTop: boolean
  isLoadingBottom: boolean
  isJumping: boolean
  focusedTarget: FocusedTarget | null
  networkFetchCount: number
  localCacheHitCount: number
  budgetPreloadCount: number
  mockDelayMs: number
  mergeLogs: RegionMergeLog[]

  setMockDelayMs: (ms: number) => void
  initChat: () => Promise<void>
  disposeChat: () => void
  loadViewportMessages: (
    direction: LoadDirection.Backwards | LoadDirection.Forwards,
    options?: { isBudgetPreload?: boolean }
  ) => Promise<void>
  focusMessage: (targetId: number) => Promise<void>
  scrollToBottom: () => Promise<void>
  resetAll: () => Promise<void>
  clearLogs: () => void
}

let logIdSeed = 1
let focusNonceSeed = 1
/** 会话代数：切换路由/销毁时递增，彻底丢弃任何在途旧请求的回调，杜绝内存与状态残留 */
let sessionEpoch = 0

/**
 * 追踪在途请求（关键防卡死机制）：
 * 若后台正在进行 isBudgetPreload 且用户此刻滑进敏感区触发了真实的 loadViewportMessages(false)，
 * 不再直接 return 丢单，而是将本次在途请求原地升级为 upgradeToViewport = true！
 * 响应返回瞬间直接刷新 viewportIds，保证向上滚动 100% 永不卡死！
 */
const inFlightRequests = new Map<
  string,
  { upgradeToViewport: boolean; offsetId: number }
>()

function getClockTime(): string {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
}

function makeLogs(
  events: { type: MergeEventType; title: string; detail: string }[]
): RegionMergeLog[] {
  const time = getClockTime()
  return events.map((e) => ({ id: logIdSeed++, time, ...e }))
}

function getRegionIds(
  listedIds: number[],
  outlyingLists: number[][],
  region: ActiveRegion
): number[] {
  return region.type === 'main' ? listedIds : outlyingLists[region.islandIndex] ?? listedIds
}

export const useTelegramChatStore = create<TelegramChatStore>((set, get) => ({
  messagesById: {},
  listedIds: [],
  outlyingLists: [],
  viewportIds: [],
  activeRegion: { type: 'main' },
  isLoadingTop: false,
  isLoadingBottom: false,
  isJumping: false,
  focusedTarget: null,
  networkFetchCount: 0,
  localCacheHitCount: 0,
  budgetPreloadCount: 0,
  mockDelayMs: 220,
  mergeLogs: [],

  setMockDelayMs: (ms) => set({ mockDelayMs: ms }),
  clearLogs: () => set({ mergeLogs: [] }),

  /** 离开案例页面时彻底释放所有缓存消息、离岛数组、视口切片与在途请求 */
  disposeChat: () => {
    sessionEpoch++
    inFlightRequests.clear()
    set({
      messagesById: {},
      listedIds: [],
      outlyingLists: [],
      viewportIds: [],
      activeRegion: { type: 'main' },
      isLoadingTop: false,
      isLoadingBottom: false,
      isJumping: false,
      focusedTarget: null,
      networkFetchCount: 0,
      localCacheHitCount: 0,
      budgetPreloadCount: 0,
      mergeLogs: [],
    })
  },

  initChat: async () => {
    const myEpoch = ++sessionEpoch
    inFlightRequests.clear()

    set({
      isJumping: true,
      messagesById: {},
      listedIds: [],
      outlyingLists: [],
      viewportIds: [],
      activeRegion: { type: 'main' },
      isLoadingTop: false,
      isLoadingBottom: false,
      focusedTarget: null,
      networkFetchCount: 0,
      localCacheHitCount: 0,
      budgetPreloadCount: 0,
      mergeLogs: [],
    })

    const fetched = await fetchMockTelegramMessages({
      anchorId: GLOBAL_LATEST_MESSAGE_ID,
      direction: LoadDirection.Backwards,
      limit: MESSAGE_LIST_SLICE,
      delayMs: Math.min(120, get().mockDelayMs),
    })

    if (myEpoch !== sessionEpoch) return

    const byId: Record<number, ChatMessage> = {}
    const ids: number[] = []
    for (const msg of fetched) {
      byId[msg.id] = msg
      ids.push(msg.id)
    }

    const merged = mergeRegions({
      listedIds: [],
      outlyingLists: [],
      incomingIds: ids,
      isOutlyingRequest: false,
    })

    set({
      messagesById: byId,
      listedIds: merged.listedIds,
      outlyingLists: merged.outlyingLists,
      viewportIds: merged.listedIds.slice(-MESSAGE_LIST_SLICE),
      activeRegion: { type: 'main' },
      isJumping: false,
      focusedTarget: {
        messageId: GLOBAL_LATEST_MESSAGE_ID,
        direction: FocusDirection.Static,
        position: 'end',
        noHighlight: true,
        nonce: focusNonceSeed++,
      },
      networkFetchCount: 1,
      mergeLogs: makeLogs(merged.events),
    })

    // 首屏完成后立刻静默预加载更早一页（Budget Preload）
    void get().loadViewportMessages(LoadDirection.Backwards, { isBudgetPreload: true })
  },

  loadViewportMessages: async (direction, options) => {
    const isBudgetPreload = Boolean(options?.isBudgetPreload)
    const myEpoch = sessionEpoch
    const state = get()
    if (state.viewportIds.length === 0) return

    const offsetId =
      direction === LoadDirection.Backwards
        ? state.viewportIds[0]
        : state.viewportIds[state.viewportIds.length - 1]

    if (direction === LoadDirection.Backwards && offsetId <= GLOBAL_FIRST_MESSAGE_ID) return
    if (direction === LoadDirection.Forwards && offsetId >= GLOBAL_LATEST_MESSAGE_ID) return

    const isOutlying = state.activeRegion.type === 'island'
    const historyIds = getRegionIds(state.listedIds, state.outlyingLists, state.activeRegion)
    if (historyIds.length === 0) return

    const { newViewportIds, areSomeLocal, areAllLocal } = getViewportSlice(
      historyIds,
      offsetId,
      direction
    )

    // Step 1：非预加载模式下，本地已有足够切片则立刻 0ms 平滑扩展视口
    if (!isBudgetPreload && areSomeLocal && !areSortedArraysEqual(state.viewportIds, newViewportIds)) {
      const hitLogs = areAllLocal
        ? makeLogs([
            {
              type: 'LOCAL_CACHE_HIT',
              title: `0ms 本地命中 (${direction === LoadDirection.Backwards ? '上滑' : '下滑'})`,
              detail: `复用预算缓存 → ${formatRange(newViewportIds)}`,
            },
          ])
        : []

      set({
        viewportIds: newViewportIds,
        localCacheHitCount: areAllLocal ? state.localCacheHitCount + 1 : state.localCacheHitCount,
        mergeLogs: [...hitLogs, ...state.mergeLogs].slice(0, 40),
      })
    }

    // Step 2：本地余量不足 → 发起服务端增量拉取
    if (!areAllLocal) {
      const fetchAnchor =
        direction === LoadDirection.Backwards
          ? historyIds[0]
          : historyIds[historyIds.length - 1]

      if (direction === LoadDirection.Backwards && fetchAnchor <= GLOBAL_FIRST_MESSAGE_ID) return
      if (direction === LoadDirection.Forwards && fetchAnchor >= GLOBAL_LATEST_MESSAGE_ID) return

      const reqKey = `${direction}:${fetchAnchor}`
      const existingFlight = inFlightRequests.get(reqKey)
      if (existingFlight) {
        // 关键修复：若后台 Budget Preload 正在飞，用户又真实滚到顶部，把在途请求升级为立刻更新视口！
        if (!isBudgetPreload) {
          existingFlight.upgradeToViewport = true
          existingFlight.offsetId = offsetId
          if (direction === LoadDirection.Backwards) set({ isLoadingTop: true })
          else set({ isLoadingBottom: true })
        }
        return
      }

      const flightState = { upgradeToViewport: !isBudgetPreload, offsetId }
      inFlightRequests.set(reqKey, flightState)

      if (!isBudgetPreload) {
        if (direction === LoadDirection.Backwards) set({ isLoadingTop: true })
        else set({ isLoadingBottom: true })
      }

      try {
        const fetched = await fetchMockTelegramMessages({
          anchorId: fetchAnchor,
          direction,
          limit: MESSAGE_LIST_SLICE + 1,
          delayMs: get().mockDelayMs,
        })

        if (myEpoch !== sessionEpoch) return

        const latest = get()
        const nextById = { ...latest.messagesById }
        const incomingIds: number[] = []
        for (const msg of fetched) {
          nextById[msg.id] = msg
          incomingIds.push(msg.id)
        }

        const shouldUpdateViewport = flightState.upgradeToViewport

        const merged = mergeRegions({
          listedIds: latest.listedIds,
          outlyingLists: latest.outlyingLists,
          incomingIds,
          isOutlyingRequest: isOutlying,
          isBudgetPreload: !shouldUpdateViewport,
        })

        if (!shouldUpdateViewport) {
          const curMid = latest.viewportIds[Math.floor(latest.viewportIds.length / 2)]
          const syncedRegion =
            curMid !== undefined
              ? locateMessageRegion(merged.listedIds, merged.outlyingLists, curMid) ??
                latest.activeRegion
              : latest.activeRegion

          set({
            messagesById: nextById,
            listedIds: merged.listedIds,
            outlyingLists: merged.outlyingLists,
            activeRegion: syncedRegion,
            networkFetchCount: latest.networkFetchCount + 1,
            budgetPreloadCount: latest.budgetPreloadCount + 1,
            mergeLogs: [...makeLogs(merged.events), ...latest.mergeLogs].slice(0, 40),
          })
        } else {
          const updatedSource = getRegionIds(
            merged.listedIds,
            merged.outlyingLists,
            merged.resolvedRegion
          )
          const nextSlice = getViewportSlice(updatedSource, flightState.offsetId, direction)
          const safeNextViewport = areSortedArraysEqual(latest.viewportIds, nextSlice.newViewportIds)
            ? latest.viewportIds
            : nextSlice.newViewportIds

          set({
            messagesById: nextById,
            listedIds: merged.listedIds,
            outlyingLists: merged.outlyingLists,
            activeRegion: merged.resolvedRegion,
            viewportIds: safeNextViewport,
            networkFetchCount: latest.networkFetchCount + 1,
            mergeLogs: [...makeLogs(merged.events), ...latest.mergeLogs].slice(0, 40),
          })
        }
      } finally {
        inFlightRequests.delete(reqKey)
        if (myEpoch === sessionEpoch) {
          if (direction === LoadDirection.Backwards) set({ isLoadingTop: false })
          else set({ isLoadingBottom: false })
        }
      }

      if (flightState.upgradeToViewport && myEpoch === sessionEpoch) {
        queueMicrotask(() => {
          void get().loadViewportMessages(direction, { isBudgetPreload: true })
        })
      }
      return
    }

    // Step 3：本地 0ms 消费完一页后，立即静默预拉取下一页
    if (!isBudgetPreload) {
      queueMicrotask(() => {
        void get().loadViewportMessages(direction, { isBudgetPreload: true })
      })
    }
  },

  focusMessage: async (targetId) => {
    const myEpoch = sessionEpoch
    const clampedId = Math.max(
      GLOBAL_FIRST_MESSAGE_ID,
      Math.min(GLOBAL_LATEST_MESSAGE_ID, Math.round(targetId))
    )
    const state = get()

    if (state.viewportIds.includes(clampedId)) {
      set({
        focusedTarget: {
          messageId: clampedId,
          direction: undefined,
          position: 'center',
          nonce: focusNonceSeed++,
        },
      })
      return
    }

    const focusDirection =
      state.viewportIds.length > 0
        ? clampedId > state.viewportIds[0]
          ? FocusDirection.Down
          : FocusDirection.Up
        : FocusDirection.Static

    const existingRegion = locateMessageRegion(state.listedIds, state.outlyingLists, clampedId)
    if (existingRegion) {
      const sourceIds = getRegionIds(state.listedIds, state.outlyingLists, existingRegion)
      const slice = getViewportSlice(sourceIds, clampedId, LoadDirection.Around)
      if (slice.areAllLocal) {
        const log = makeLogs([
          {
            type: 'LOCAL_CACHE_HIT',
            title: `跳楼命中本地缓存 → #${clampedId}`,
            detail: `切换至 ${formatRange(slice.newViewportIds)}`,
          },
        ])
        set({
          activeRegion: existingRegion,
          viewportIds: slice.newViewportIds,
          focusedTarget: {
            messageId: clampedId,
            direction: focusDirection,
            position: 'center',
            nonce: focusNonceSeed++,
          },
          localCacheHitCount: state.localCacheHitCount + 1,
          mergeLogs: [...log, ...state.mergeLogs].slice(0, 40),
        })
        return
      }
    }

    set({ isJumping: true })
    try {
      const fetched = await fetchMockTelegramMessages({
        anchorId: clampedId,
        direction: LoadDirection.Around,
        limit: MESSAGE_LIST_SLICE,
        delayMs: get().mockDelayMs,
      })

      if (myEpoch !== sessionEpoch) return

      const latest = get()
      const nextById = { ...latest.messagesById }
      const incomingIds: number[] = []
      for (const msg of fetched) {
        nextById[msg.id] = msg
        incomingIds.push(msg.id)
      }

      const merged = mergeRegions({
        listedIds: latest.listedIds,
        outlyingLists: latest.outlyingLists,
        incomingIds,
        isOutlyingRequest: true,
      })

      const updatedSource = getRegionIds(
        merged.listedIds,
        merged.outlyingLists,
        merged.resolvedRegion
      )
      const slice = getViewportSlice(updatedSource, clampedId, LoadDirection.Around)

      set({
        messagesById: nextById,
        listedIds: merged.listedIds,
        outlyingLists: merged.outlyingLists,
        activeRegion: merged.resolvedRegion,
        viewportIds: slice.newViewportIds,
        focusedTarget: {
          messageId: clampedId,
          direction: focusDirection,
          position: 'center',
          nonce: focusNonceSeed++,
        },
        networkFetchCount: latest.networkFetchCount + 1,
        mergeLogs: [...makeLogs(merged.events), ...latest.mergeLogs].slice(0, 40),
      })
    } finally {
      if (myEpoch === sessionEpoch) set({ isJumping: false })
    }
  },

  scrollToBottom: async () => {
    const state = get()
    if (state.listedIds.length === 0) {
      await get().initChat()
      return
    }
    const tailViewport = state.listedIds.slice(-MESSAGE_LIST_SLICE)
    const isAlreadyInTail = state.viewportIds.includes(GLOBAL_LATEST_MESSAGE_ID)

    const log = makeLogs([
      {
        type: 'LOCAL_CACHE_HIT',
        title: '返回主干底部 (#1000)',
        detail: `复用主干尾部 ${formatRange(tailViewport)}，保留 ${state.outlyingLists.length} 座离岛`,
      },
    ])

    set({
      activeRegion: { type: 'main' },
      viewportIds: isAlreadyInTail ? state.viewportIds : tailViewport,
      focusedTarget: {
        messageId: GLOBAL_LATEST_MESSAGE_ID,
        direction: isAlreadyInTail ? undefined : FocusDirection.Down,
        position: 'end',
        noHighlight: true,
        nonce: focusNonceSeed++,
      },
      localCacheHitCount: state.localCacheHitCount + 1,
      mergeLogs: [...log, ...state.mergeLogs].slice(0, 40),
    })
  },

  resetAll: async () => {
    await get().initChat()
  },
}))
