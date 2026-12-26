/**
 * Mock Telegram 聊天服务端（#1 ~ #1000 共 1000 条真实语境群聊记录）
 * 支持 Backwards / Forwards / Around 三种方向拉取协议
 */

import { ChatMessage, ChatSender, LoadDirection } from './types'
import {
  GLOBAL_FIRST_MESSAGE_ID,
  GLOBAL_LATEST_MESSAGE_ID,
  MESSAGE_LIST_SLICE,
} from './regionMerge'

const SENDERS: ChatSender[] = [
  { id: 'u1', name: 'Alex', role: 'Frontend', avatarBg: 'bg-[#6254FF]', isMe: true },
  { id: 'u2', name: 'Linus', role: 'Arch', avatarBg: 'bg-[#04C159]' },
  { id: 'u3', name: 'Mia', role: 'Mobile', avatarBg: 'bg-[#EB4B6D]' },
  { id: 'u4', name: 'Kaito', role: 'IM', avatarBg: 'bg-[#FF9142]' },
  { id: 'u5', name: 'Sora', role: 'Design', avatarBg: 'bg-[#2B6BFF]' },
]

// 自然真实的日常群聊对话内容
const TOPICS = [
  '今天下午三点的评审会议室改到 B 座 402 了，大家别走错。',
  '刚把新版图标导出传到 Figma 了，有空帮看下 2x 下的锐度。',
  '中午楼下那家云南米线人好多，要不今天点外卖？',
  '灰度包已经推上去了，iOS 和 Android 的启动耗时都降了大概 180ms。',
  '周末有谁想去徒步吗，天气预报说周六难得放晴。',
  '这版动画曲线顺很多，滑动停下来的阻尼感挺舒服的。',
  '测试环境刚刚重启了一下，大概两分钟后恢复。',
  '发一张昨天傍晚在窗边拍的晚霞。',
  '接口文档我更新到 v2.4 了，新增的两个字段都标了默认值。',
  '收到，我这边把列表边界情况再补两个回归用例。',
]

// 带真实跨时空引用关系的里程碑消息（点击引用气泡即可自然跳转对应历史消息）
const SPECIAL_MESSAGES: Record<
  number,
  { text: string; replyToId?: number; imageUrl?: string }
> = {
  1: {
    text: '群聊已创建，大家把项目相关文档和设计稿都发在这里同步吧。',
  },
  120: {
    text: '定稿了：主色调统一用 #6254FF，底色保持纯白和 #F7F7F7，卡片圆角统一 16px。',
  },
  180: {
    text: '按照上周定稿的配色方案，把聊天页和首页的高保真都出了第一版。',
    replyToId: 120,
  },
  260: {
    text: '刚拍的几组封面视觉，准备放进新版探索页的瀑布流里。',
    imageUrl: '/mock-media/photo-05.svg',
  },
  520: {
    text: '这周把暗黑和浅色两套字体字重都核了一遍，还是沿用定稿方案里的轻盈质感更好看。',
    replyToId: 120,
  },
  870: {
    text: '3.2 版本的预发包已经打好了，大家下班前记得装上体验一轮。',
  },
  988: {
    text: '关于详情页的紫色按钮色值，直接对齐最早定稿的那一版就行。',
    replyToId: 120,
  },
  993: {
    text: '探索页首屏封面图还是用之前发的那组吧，构图最干净。',
    replyToId: 260,
  },
  997: {
    text: '预发包我刚测完，整体都很稳，准备明天上午全量。',
    replyToId: 870,
  },
  1000: {
    text: '收到，明天十点准时发版，辛苦大家！',
  },
}

const SERVER_DATABASE: ChatMessage[] = Array.from(
  { length: GLOBAL_LATEST_MESSAGE_ID },
  (_, index) => {
    const id = index + 1
    const sender = SENDERS[(id * 3 + Math.floor(id / 7)) % SENDERS.length]
    const dayIndex = Math.floor((id - 1) / 100)
    const dateDay = 10 + dayIndex
    const minuteTotal = ((id - 1) % 100) * 9 + 540
    const hh = String(Math.floor(minuteTotal / 60) % 24).padStart(2, '0')
    const mm = String(minuteTotal % 60).padStart(2, '0')

    const special = SPECIAL_MESSAGES[id]
    const hasPeriodicImage = !special && id % 37 === 0
    const photoIdx = String(id % 24 || 24).padStart(2, '0')

    return {
      id,
      sender,
      text: special ? special.text : TOPICS[id % TOPICS.length],
      timeLabel: `${hh}:${mm}`,
      dateGroup: `Dec ${dateDay}`,
      replyToId: special?.replyToId,
      imageUrl:
        special?.imageUrl ??
        (hasPeriodicImage ? `/mock-media/photo-${photoIdx}.svg` : undefined),
    }
  }
)

for (const msg of SERVER_DATABASE) {
  if (msg.replyToId) {
    const target = SERVER_DATABASE[msg.replyToId - 1]
    if (target) {
      msg.replyPreview = `${target.sender.name}: ${target.text}`
    }
  }
}

export interface FetchMessagesParams {
  anchorId: number
  direction: LoadDirection
  limit?: number
  delayMs?: number
}

export async function fetchMockTelegramMessages({
  anchorId,
  direction,
  limit = MESSAGE_LIST_SLICE,
  delayMs = 260,
}: FetchMessagesParams): Promise<ChatMessage[]> {
  if (delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, delayMs))
  }

  let startId: number
  let endId: number

  if (direction === LoadDirection.Backwards) {
    endId = Math.min(GLOBAL_LATEST_MESSAGE_ID, anchorId)
    startId = Math.max(GLOBAL_FIRST_MESSAGE_ID, endId - limit + 1)
  } else if (direction === LoadDirection.Forwards) {
    startId = Math.max(GLOBAL_FIRST_MESSAGE_ID, anchorId)
    endId = Math.min(GLOBAL_LATEST_MESSAGE_ID, startId + limit - 1)
  } else {
    const half = Math.floor(limit / 2)
    startId = Math.max(GLOBAL_FIRST_MESSAGE_ID, anchorId - half)
    endId = Math.min(GLOBAL_LATEST_MESSAGE_ID, startId + limit - 1)
    if (endId - startId + 1 < limit) {
      startId = Math.max(GLOBAL_FIRST_MESSAGE_ID, endId - limit + 1)
    }
  }

  return SERVER_DATABASE.slice(startId - 1, endId)
}
