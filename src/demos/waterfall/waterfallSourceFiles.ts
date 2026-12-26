import { type IdeSourceFile } from '@/components/CodeIdeModal'

import virtualWaterfallRaw from './verbatim/VirtualWaterfall.ts?raw'
import multiColumnVirtualWaterfallRaw from './verbatim/MultiColumnVirtualWaterfall.ts?raw'
import newTagTabRaw from './verbatim/NewTagTab.tsx?raw'
import nonVirtualWaterfallTabRaw from './NonVirtualWaterfallTab.tsx?raw'
import masonrySkeletonRaw from './verbatim/MasonrySkeleton.tsx?raw'
import schedulersRaw from './verbatim/schedulers.ts?raw'
import listenerRaw from './verbatim/listener.tsx?raw'
import utilsRaw from './verbatim/utils.ts?raw'
import typesRaw from './verbatim/types.ts?raw'
import mockFeedApiRaw from './mockFeedApi.ts?raw'

export const WATERFALL_SOURCE_FILES: IdeSourceFile[] = [
  {
    path: 'engine/VirtualWaterfall.ts',
    name: 'VirtualWaterfall.ts',
    language: 'ts',
    code: virtualWaterfallRaw,
    description: '双列虚拟瀑布流引擎：预计算布局、rAF 帧同步与 O(log N) 二分裁剪',
  },
  {
    path: 'engine/MultiColumnVirtualWaterfall.ts',
    name: 'MultiColumnVirtualWaterfall.ts',
    language: 'ts',
    code: multiColumnVirtualWaterfallRaw,
    description: '响应式多列虚拟瀑布流：动态列数计算与 600ms 防抖 Resize 锚点恢复',
  },
  {
    path: 'components/NewTagTab.tsx',
    name: 'NewTagTab.tsx',
    language: 'tsx',
    code: newTagTabRaw,
    description: '列表容器与 ItemCard：140ms 防快滑废请求、LQIP 渐进淡入、下拉刷新与事件委托',
  },
  {
    path: 'components/NonVirtualWaterfallTab.tsx',
    name: 'NonVirtualWaterfallTab.tsx',
    language: 'tsx',
    code: nonVirtualWaterfallTabRaw,
    description: '无虚拟滚动对照组：全量挂载卡片用于横向对比 DOM 节点数与内存占用',
  },
  {
    path: 'components/MasonrySkeleton.tsx',
    name: 'MasonrySkeleton.tsx',
    language: 'tsx',
    code: masonrySkeletonRaw,
    description: '首屏双列错落加载骨架屏组件',
  },
  {
    path: 'utils/schedulers.ts',
    name: 'schedulers.ts',
    language: 'ts',
    code: schedulersRaw,
    description: 'throttle / debounce 调度工具函数',
  },
  {
    path: 'utils/listener.tsx',
    name: 'listener.tsx',
    language: 'tsx',
    code: listenerRaw,
    description: 'useSafeEventListener：基于 ref 避免闭包陈旧的安全全局事件监听',
  },
  {
    path: 'utils/utils.ts',
    name: 'utils.ts',
    language: 'ts',
    code: utilsRaw,
    description: '订阅状态判定与通用业务辅助函数',
  },
  {
    path: 'utils/types.ts',
    name: 'types.ts',
    language: 'ts',
    code: typesRaw,
    description: '瀑布流列表项与多媒体元数据 TypeScript 接口定义',
  },
  {
    path: 'mock/mockFeedApi.ts',
    name: 'mockFeedApi.ts',
    language: 'ts',
    code: mockFeedApiRaw,
    description: '无限分页 Mock 接口与多比例媒体尺寸生成器',
  },
]
