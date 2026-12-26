import { create } from 'zustand'

export interface MockChatMessage {
  id: string
  sender: 'me' | 'other'
  senderName: string
  text: string
  time: string
  replyTo?: {
    id: string
    toUsername: string
    message: string
  }
}

export interface KeyboardEventLog {
  id: number
  time: string
  tag: string
  detail: string
  tone: 'info' | 'warn' | 'success'
}

interface MockChatStore {
  messages: MockChatMessage[]
  replyMessage: {
    id: string
    channel: string
    toUsername: string
    message: string
  } | null
  logs: KeyboardEventLog[]
  setReplyMessage: (reply: MockChatStore['replyMessage']) => void
  sendTextMessage: (text: string) => void
  pushLog: (tag: string, detail: string, tone?: KeyboardEventLog['tone']) => void
  clearLogs: () => void
  resetMessages: () => void
}

// 真实自然的日常对话内容（不再出现解释组件原理的元文本）
const INITIAL_MESSAGES: MockChatMessage[] = [
  {
    id: 'm1',
    sender: 'other',
    senderName: 'Elena',
    text: '周末去西湖边那家新开的咖啡馆喝手冲吗？听说很安静。',
    time: '14:01',
  },
  {
    id: 'm2',
    sender: 'me',
    senderName: 'Alex',
    text: '可以啊，大概几点出发比较合适？',
    time: '14:02',
  },
  {
    id: 'm3',
    sender: 'other',
    senderName: 'Elena',
    text: '下午两点半左右吧，光线正好适合拍几张照片。',
    time: '14:03',
  },
  {
    id: 'm4',
    sender: 'me',
    senderName: 'Alex',
    text: '好，我顺便把富士相机带上，上次那卷胶片还没拍完。',
    time: '14:04',
  },
  {
    id: 'm5',
    sender: 'other',
    senderName: 'Elena',
    text: '太棒了！对了，晚上要不要顺路去吃那家酸汤牛肉？',
    time: '14:05',
  },
  {
    id: 'm6',
    sender: 'me',
    senderName: 'Alex',
    text: '完全没问题，我提前半小时在线上取个号。',
    time: '14:06',
  },
]

let logSeq = 1

function nowLabel() {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
}

export const useMockChatStore = create<MockChatStore>((set, get) => ({
  messages: INITIAL_MESSAGES,
  replyMessage: null,
  logs: [],
  setReplyMessage: (reply) => set({ replyMessage: reply }),
  sendTextMessage: (text) => {
    const reply = get().replyMessage
    const msg: MockChatMessage = {
      id: `m-${Date.now()}`,
      sender: 'me',
      senderName: 'Alex',
      text,
      time: nowLabel().slice(0, 5),
      replyTo: reply
        ? {
            id: reply.id,
            toUsername: reply.toUsername,
            message: reply.message,
          }
        : undefined,
    }
    set((s) => ({
      messages: [...s.messages, msg],
      replyMessage: null,
    }))
  },
  pushLog: (tag, detail, tone = 'info') =>
    set((s) => ({
      logs: [{ id: logSeq++, time: nowLabel(), tag, detail, tone }, ...s.logs].slice(0, 40),
    })),
  clearLogs: () => set({ logs: [] }),
  resetMessages: () => set({ messages: INITIAL_MESSAGES, replyMessage: null }),
}))
