# Frontend Optimization Demos

移动端三大高频性能与交互优化场景独立测试工程，配套离线 Mock 数据、左上角透明毛玻璃控制组与白底上滑说明/监控抽屉。

## 快速启动

```bash
pnpm install
pnpm run dev
```

默认监听 `http://localhost:5178`（已开启 `host: true`，手机连接同一局域网即可真机实测）。

## 案例目录

1. **`/waterfall` · 虚拟图片瀑布流**
   - 保留双列 `VirtualWaterfall.ts`、响应式多列 `MultiColumnVirtualWaterfall.ts`、`NewTagTab.tsx`（140ms 防快滑延迟、LQIP 模糊底图渐进加载、事件委托、`React.memo`、`useSafeEventListener`）。
   - 本地 `public/mock-media/` 预生成 24 套高清与 `cdn-cgi/image/width=200,fit=contain,quality=15/` 低清 SVG 资产。
2. **`/keyboard` · 移动端 H5 / iOS 键盘适配**
   - 保留 `MessagePageIOS.tsx`（FAKE/REAL 双输入框切换、容器锁高、非 passive `touchmove` 滚动锁、发送按钮保焦连发、100ms `scrollIntoView` 复位）、`useKeybordHeight.tsx`、`EventDOM.tsx`、`useAutoBlueOnScroll.ts`。
   - 内置 `window.visualViewport` 浏览器桥接层，真机 Safari / Chrome 直接唤起原生软键盘即可生效。
3. **`/telegram-chat` · Telegram 聊天列表核心引擎**
   - 精简重构 `messagesById / listedIds / outlyingLists / viewportIds` 四层数据模型、双向无限滚动、跳楼离岛加载、岛合并岛、离岛并入主干与 `useLayoutEffect` 锚点防跳动。
