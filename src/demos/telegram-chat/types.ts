/**
 * Telegram 聊天列表精简版核心类型定义
 * 对应 Telegram Web 客户端的四层状态分层：
 *   byId          -> 全量实体缓存池（去重 O(1) 读取）
 *   listedIds     -> 与最新消息相连的「主干连续区间」
 *   outlyingLists -> 跳楼/回复定位产生的若干「离岛连续区间」
 *   viewportIds   -> 当前挂载到 DOM 的「滑动渲染窗口」（SLICE=40，滑动时最多 2*SLICE=80 重叠窗口）
 */

export enum LoadDirection {
  /** 向上滚动：加载更早的历史消息（消息 ID 变小） */
  Backwards = 'Backwards',
  /** 向下滚动：加载更新的消息（消息 ID 变大） */
  Forwards = 'Forwards',
  /** 定点跳转（点击回复/置顶/搜索）：以目标消息为中心向两侧各取半页 */
  Around = 'Around',
}

/** 对应 telegram-tt 的 FocusDirection，用于驱动 animateScroll 的定向滑入动画 */
export enum FocusDirection {
  Up = 'Up',
  Down = 'Down',
  Static = 'Static',
}

export interface ChatSender {
  id: string
  name: string
  role: string
  avatarBg: string
  isMe?: boolean
}

export interface ChatMessage {
  id: number
  sender: ChatSender
  text: string
  timeLabel: string
  dateGroup: string
  /** 引用的历史消息 ID（点击触发离岛跳楼加载） */
  replyToId?: number
  replyPreview?: string
  imageUrl?: string
}

export type ActiveRegion =
  | { type: 'main' }
  | { type: 'island'; islandIndex: number }

export interface FocusedTarget {
  messageId: number
  direction?: FocusDirection
  position: 'center' | 'end'
  noHighlight?: boolean
  nonce: number
}

export type MergeEventType =
  | 'INIT_MAIN'
  | 'LOCAL_CACHE_HIT'
  | 'BUDGET_PRELOAD'
  | 'EXTEND_MAIN'
  | 'CREATE_ISLAND'
  | 'EXTEND_ISLAND'
  | 'MERGE_ISLANDS'
  | 'ABSORB_INTO_MAIN'

export interface RegionMergeLog {
  id: number
  time: string
  type: MergeEventType
  title: string
  detail: string
}
