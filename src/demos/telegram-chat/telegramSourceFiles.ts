import { type IdeSourceFile } from '@/components/CodeIdeModal'

import regionMergeRaw from './regionMerge.ts?raw'
import animateScrollRaw from './animateScroll.ts?raw'
import useTelegramChatStoreRaw from './useTelegramChatStore.ts?raw'
import telegramChatDemoPageRaw from './TelegramChatDemoPage.tsx?raw'
import regionVisualizerRaw from './RegionVisualizer.tsx?raw'
import typesRaw from './types.ts?raw'
import mockTelegramServerRaw from './mockTelegramServer.ts?raw'

export const TELEGRAM_SOURCE_FILES: IdeSourceFile[] = [
  {
    path: 'core/regionMerge.ts',
    name: 'regionMerge.ts',
    language: 'ts',
    code: regionMergeRaw,
    description: '核心算法：80 条重叠切片 getViewportSlice、mergeIdRanges 离岛归并与主干吸收',
  },
  {
    path: 'core/animateScroll.ts',
    name: 'animateScroll.ts',
    language: 'ts',
    code: animateScrollRaw,
    description: '滚动引擎：800px 封顶 6 次方定向惯性缓动 animateScroll 与 iOS 安全 resetScroll',
  },
  {
    path: 'store/useTelegramChatStore.ts',
    name: 'useTelegramChatStore.ts',
    language: 'ts',
    code: useTelegramChatStoreRaw,
    description: 'Zustand 状态机：Budget Preload、在途请求升级防卡死、跳楼聚焦与会话销毁',
  },
  {
    path: 'view/TelegramChatDemoPage.tsx',
    name: 'TelegramChatDemoPage.tsx',
    language: 'tsx',
    code: telegramChatDemoPageRaw,
    description: '视图层：持久单实例 IntersectionObserver、同帧锚定补偿与严格方向防震荡锁',
  },
  {
    path: 'view/RegionVisualizer.tsx',
    name: 'RegionVisualizer.tsx',
    language: 'tsx',
    code: regionVisualizerRaw,
    description: '主干 listedIds、离岛 outlyingLists 与视口窗口实时区间拓扑图',
  },
  {
    path: 'core/types.ts',
    name: 'types.ts',
    language: 'ts',
    code: typesRaw,
    description: '消息实体、加载方向 LoadDirection、聚焦方向 FocusDirection 与日志类型',
  },
  {
    path: 'mock/mockTelegramServer.ts',
    name: 'mockTelegramServer.ts',
    language: 'ts',
    code: mockTelegramServerRaw,
    description: '1000 条连续消息服务端模拟器（支持 Backwards / Forwards / Around 查询）',
  },
]
