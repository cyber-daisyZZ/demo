import { useState } from 'react'
import { Code2, ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { MobileBottomSheet } from './MobileBottomSheet'

export interface GuideFlowStep {
  title: string
  subtitle?: string
  detail: string
  badge?: string
  /** 核心状态流转路径（例如 A -> B -> C） */
  stateTransition?: string
  /** 该阶段覆盖的边界条件与防呆策略 */
  edgeCases?: string[]
}

export interface GuideKeyVariable {
  name: string
  type: string
  location: string
  role: string
  lifecycle?: string
}

export interface GuideKeyFunction {
  name: string
  signature: string
  location: string
  timing: string
  logic: string
  complexityOrNote?: string
}

export interface GuideKnowledgePoint {
  title: string
  category: string
  summary: string
  bullets: string[]
}

export interface GuideCodeInsight {
  title: string
  file?: string
  kind: 'highlight' | 'pitfall'
  code?: string
  explanation: string
}

export interface GuideExperiment {
  title: string
  action: string
  expected: string
}

export interface DemoGuideConfig {
  title: string
  subtitle: string
  sourceNote: string
  tags: string[]
  flowSteps: GuideFlowStep[]
  keyVariables: GuideKeyVariable[]
  keyFunctions: GuideKeyFunction[]
  knowledgePoints: GuideKnowledgePoint[]
  codeInsights: GuideCodeInsight[]
  experiments: GuideExperiment[]
}

type TabKey = 'flow' | 'variables' | 'functions' | 'knowledge' | 'code'

const TABS: { key: TabKey; label: string }[] = [
  { key: 'flow', label: '关键逻辑' },
  { key: 'variables', label: '关键变量' },
  { key: 'functions', label: '关键函数' },
  { key: 'knowledge', label: '核心知识' },
  { key: 'code', label: '源码与验证' },
]

/**
 * 极简克制的移动端文档说明抽屉：
 * 纯白底 + 细分割线 + 清晰字号层级，支持一键跳转 IDE 源码浏览器定位对应文件
 */
export function GuideBottomDrawer({
  open,
  onClose,
  guide,
  onOpenCode,
}: {
  open: boolean
  onClose: () => void
  guide: DemoGuideConfig
  onOpenCode?: (filePath?: string) => void
}) {
  const [activeTab, setActiveTab] = useState<TabKey>('flow')

  const openInIde = (filePath?: string) => {
    if (!onOpenCode) return
    onClose()
    onOpenCode(filePath)
  }

  return (
    <MobileBottomSheet
      open={open}
      onClose={onClose}
      title={guide.title}
      maxHeightClassName="max-h-[88%]"
      headerExtra={
        onOpenCode ? (
          <button
            type="button"
            onClick={() => openInIde()}
            className="flex h-[32px] items-center gap-1 rounded-full bg-[#F5F5FA] px-3 text-[12px] font-medium text-[#6254FF] transition active:scale-95 hover:bg-[#ECEAFD] cursor-pointer"
          >
            <Code2 className="h-[14px] w-[14px]" />
            <span>源码</span>
          </button>
        ) : undefined
      }
    >
      {/* 简介段落 */}
      <p className="text-[13px] leading-[1.6] text-[#616184]">{guide.subtitle}</p>

      {/* 极简下划线分段 Tab */}
      <div className="sticky top-0 z-10 -mx-5 mt-3 mb-2 border-b border-[#EBEBF4] bg-white px-5">
        <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
          {TABS.map((tab) => {
            const active = activeTab === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'relative shrink-0 py-2.5 text-[13.5px] transition cursor-pointer',
                  active ? 'font-semibold text-[#12122A]' : 'font-normal text-[#8989AB]'
                )}
              >
                {tab.label}
                {active && (
                  <span className="absolute bottom-0 left-1/2 h-[2.5px] w-[18px] -translate-x-1/2 rounded-full bg-[#6254FF]" />
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Tab 1: 关键逻辑 */}
      {activeTab === 'flow' && (
        <div className="divide-y divide-[#F0F0F7]">
          {guide.flowSteps.map((step) => (
            <section key={step.title} className="py-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-[14px] font-semibold leading-snug text-[#12122A]">
                  {step.title}
                </h3>
                {step.badge && (
                  <span className="shrink-0 text-[11px] font-medium text-[#6254FF]">
                    {step.badge}
                  </span>
                )}
              </div>
              {step.subtitle && (
                <div className="mt-1 font-mono text-[11px] text-[#8989AB]">{step.subtitle}</div>
              )}
              <p className="mt-1.5 text-[13px] leading-[1.68] text-[#333333]">{step.detail}</p>

              {step.stateTransition && (
                <div className="mt-2 rounded-[8px] bg-[#F7F8FC] px-2.5 py-1.5 font-mono text-[11px] leading-relaxed text-[#4B5168] border border-[#EFEFF6]">
                  {step.stateTransition}
                </div>
              )}

              {step.edgeCases && step.edgeCases.length > 0 && (
                <ul className="mt-2 space-y-1 text-[12.5px] leading-[1.6] text-[#616184]">
                  {step.edgeCases.map((edge) => (
                    <li key={edge} className="flex gap-2">
                      <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-[#6254FF]/65" />
                      <span>{edge}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}

      {/* Tab 2: 关键变量 */}
      {activeTab === 'variables' && (
        <div className="divide-y divide-[#F0F0F7]">
          {guide.keyVariables.map((item) => (
            <section key={`${item.location}:${item.name}`} className="py-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                <code className="font-mono text-[13.5px] font-semibold text-[#12122A]">
                  {item.name}
                </code>
                {onOpenCode ? (
                  <button
                    type="button"
                    onClick={() => openInIde(item.location)}
                    className="inline-flex items-center gap-0.5 font-mono text-[11px] text-[#6254FF] hover:underline cursor-pointer"
                  >
                    <span>{item.location}</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                ) : (
                  <span className="font-mono text-[11px] text-[#8989AB]">{item.location}</span>
                )}
              </div>

              <div className="mt-1 font-mono text-[11px] text-[#0E7490]">{item.type}</div>
              <p className="mt-1.5 text-[13px] leading-[1.65] text-[#333333]">{item.role}</p>

              {item.lifecycle && (
                <p className="mt-1.5 text-[12px] leading-[1.55] text-[#616184]">
                  <span className="font-medium text-[#8989AB]">生命周期：</span>
                  {item.lifecycle}
                </p>
              )}
            </section>
          ))}
        </div>
      )}

      {/* Tab 3: 关键函数 */}
      {activeTab === 'functions' && (
        <div className="divide-y divide-[#F0F0F7]">
          {guide.keyFunctions.map((fn) => (
            <section key={`${fn.location}:${fn.name}`} className="py-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                <code className="font-mono text-[13.5px] font-semibold text-[#2563EB]">
                  {fn.name}
                </code>
                {onOpenCode ? (
                  <button
                    type="button"
                    onClick={() => openInIde(fn.location)}
                    className="inline-flex items-center gap-0.5 font-mono text-[11px] text-[#6254FF] hover:underline cursor-pointer"
                  >
                    <span>{fn.location}</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                ) : (
                  <span className="font-mono text-[11px] text-[#8989AB]">{fn.location}</span>
                )}
              </div>

              <div className="mt-1.5 rounded-[8px] bg-[#F7F8FC] px-2.5 py-1.5 font-mono text-[11px] text-[#334155] border border-[#EFEFF6] overflow-x-auto">
                {fn.signature}
              </div>

              <p className="mt-2 text-[12px] text-[#616184]">
                <span className="font-medium text-[#8989AB]">调用时机：</span>
                {fn.timing}
              </p>

              <p className="mt-1.5 text-[13px] leading-[1.68] text-[#333333]">{fn.logic}</p>

              {fn.complexityOrNote && (
                <p className="mt-1.5 text-[12px] leading-[1.55] text-[#6254FF]">
                  {fn.complexityOrNote}
                </p>
              )}
            </section>
          ))}
        </div>
      )}

      {/* Tab 4: 核心知识 */}
      {activeTab === 'knowledge' && (
        <div className="divide-y divide-[#F0F0F7]">
          {guide.knowledgePoints.map((kp) => (
            <section key={kp.title} className="py-3.5">
              <div className="text-[11px] font-medium text-[#6254FF]">{kp.category}</div>
              <h3 className="mt-0.5 text-[14px] font-semibold text-[#12122A]">{kp.title}</h3>
              <p className="mt-1 text-[12.5px] text-[#616184]">{kp.summary}</p>
              <ul className="mt-2 space-y-1.5 text-[13px] leading-[1.6] text-[#333333]">
                {kp.bullets.map((bullet) => (
                  <li key={bullet} className="flex gap-2">
                    <span className="mt-[8px] h-1 w-1 shrink-0 rounded-full bg-[#8989AB]" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {/* Tab 5: 源码与验证 */}
      {activeTab === 'code' && (
        <div className="space-y-5">
          <div className="divide-y divide-[#F0F0F7]">
            {guide.codeInsights.map((item) => (
              <section key={item.title} className="py-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className={cn(
                      'text-[11px] font-medium',
                      item.kind === 'pitfall' ? 'text-[#D96B1B]' : 'text-[#6254FF]'
                    )}
                  >
                    {item.kind === 'pitfall' ? '边界与避坑' : '核心代码'}
                  </span>
                  {item.file &&
                    (onOpenCode ? (
                      <button
                        type="button"
                        onClick={() => openInIde(item.file)}
                        className="inline-flex items-center gap-0.5 font-mono text-[11px] text-[#6254FF] hover:underline cursor-pointer"
                      >
                        <span>{item.file}</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    ) : (
                      <span className="font-mono text-[11px] text-[#8989AB]">{item.file}</span>
                    ))}
                </div>
                <h3 className="mt-0.5 text-[14px] font-semibold text-[#12122A]">{item.title}</h3>
                <p className="mt-1.5 text-[13px] leading-[1.65] text-[#333333]">
                  {item.explanation}
                </p>
                {item.code && (
                  <pre className="mt-2.5 overflow-x-auto rounded-[10px] bg-[#F7F9FC] p-3 font-mono text-[11.5px] leading-[1.55] text-[#26263A] border border-[#EBEBF4]">
                    <code>{item.code}</code>
                  </pre>
                )}
              </section>
            ))}
          </div>

          <div className="border-t border-[#EBEBF4] pt-3.5">
            <div className="text-[12px] font-semibold text-[#616184]">交互验证清单</div>
            <div className="mt-1 divide-y divide-[#F0F0F7]">
              {guide.experiments.map((exp, idx) => (
                <section key={exp.title} className="py-3">
                  <h4 className="text-[13.5px] font-semibold text-[#12122A]">
                    {idx + 1}. {exp.title}
                  </h4>
                  <p className="mt-1 text-[12.5px] leading-[1.6] text-[#333333]">
                    <span className="font-medium text-[#616184]">操作：</span>
                    {exp.action}
                  </p>
                  <p className="mt-0.5 text-[12.5px] leading-[1.6] text-[#333333]">
                    <span className="font-medium text-[#616184]">预期：</span>
                    {exp.expected}
                  </p>
                </section>
              ))}
            </div>
          </div>
        </div>
      )}
    </MobileBottomSheet>
  )
}
