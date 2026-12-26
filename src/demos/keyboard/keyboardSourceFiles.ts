import { type IdeSourceFile } from '@/components/CodeIdeModal'

import messagePageIosRaw from './verbatim/MessagePageIOS.tsx?raw'
import messagePageIosOriginalRaw from './verbatim/MessagePageIOSOriginal.tsx?raw'
import naiveChatControlRaw from './NaiveChatControl.tsx?raw'
import inputPositionCauseDemoRaw from './InputPositionCauseDemo.tsx?raw'
import viewportBridgeRaw from './mockTelegramBridge.ts?raw'
import eventDomRaw from './verbatim/EventDOM.tsx?raw'
import useKeybordHeightRaw from './verbatim/useKeybordHeight.tsx?raw'
import useAutoBlueOnScrollRaw from './verbatim/useAutoBlueOnScroll.ts?raw'
import useMockChatStoreRaw from './useMockChatStore.ts?raw'

export const KEYBOARD_SOURCE_FILES: IdeSourceFile[] = [
  {
    path: 'chat/MessagePageIOS.tsx',
    name: 'MessagePageIOS.tsx',
    language: 'tsx',
    code: messagePageIosRaw,
    description: '浏览器兼容版：双输入框切换、visualViewport 锁高、touchmove 白名单与保焦连发',
  },
  {
    path: 'chat/MessagePageIOSOriginal.tsx',
    name: 'MessagePageIOSOriginal.tsx',
    language: 'tsx',
    code: messagePageIosOriginalRaw,
    description: 'WebView 原版：依赖宿主 WebApp viewportStableHeight 的原始实现',
  },
  {
    path: 'chat/NaiveChatControl.tsx',
    name: 'NaiveChatControl.tsx',
    language: 'tsx',
    code: naiveChatControlRaw,
    description: '无处理对照组：普通原生输入框与发送按钮，用于复现失焦闪收与遮挡问题',
  },
  {
    path: 'chat/InputPositionCauseDemo.tsx',
    name: 'InputPositionCauseDemo.tsx',
    language: 'tsx',
    code: inputPositionCauseDemoRaw,
    description: '原因演示页：对比屏幕上方与下方 Input 对视口上推及键盘遮挡的影响',
  },
  {
    path: 'bridge/viewportBridge.ts',
    name: 'viewportBridge.ts',
    language: 'ts',
    code: viewportBridgeRaw,
    description: '视口桥接层：把普通手机浏览器 visualViewport 统一适配为 viewportChanged 接口',
  },
  {
    path: 'hooks/EventDOM.tsx',
    name: 'EventDOM.tsx',
    language: 'tsx',
    code: eventDomRaw,
    description: '全局实时写入 --app-vh / --container-vh 并通过捕获阶段监听全局 focus/blur',
  },
  {
    path: 'hooks/useKeybordHeight.tsx',
    name: 'useKeybordHeight.tsx',
    language: 'tsx',
    code: useKeybordHeightRaw,
    description: '测量 iOS/Android 软键盘高度与输入框焦点状态的自定义 Hook',
  },
  {
    path: 'hooks/useAutoBlueOnScroll.ts',
    name: 'useAutoBlueOnScroll.ts',
    language: 'ts',
    code: useAutoBlueOnScrollRaw,
    description: '长表单滚动超过 10px 阈值时自动 blur 收起软键盘',
  },
  {
    path: 'store/useMockChatStore.ts',
    name: 'useMockChatStore.ts',
    language: 'ts',
    code: useMockChatStoreRaw,
    description: '聊天消息、引用回复状态与键盘事件日志 Store',
  },
]
