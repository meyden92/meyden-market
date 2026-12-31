export type Demo = {
  spinner: boolean
  tagTools: boolean
  guard: boolean
  context: boolean
  status: boolean
  ticking: boolean
  ticks: number
  clicks: number
  color: string
  echo: string
  output: string[]
}

// Figures the band keeps between turns; the status line has none of them
export type Stats = {
  // The compaction window when it is smaller than the model's, from the context breakdown
  compactWindow?: number
  effort?: string
  // Context tokens at the end of the last main-loop turn, and the change from the one before
  lastTokens?: number
  delta?: number
  // Share of the last turn's input tokens the prompt cache served, 0 to 100
  cacheRate?: number
}

// The part of the context breakdown the pane draws
export type Breakdown = {
  categories: { name: string; tokens: number; isDeferred: boolean; kind: 'used' | 'free' | 'buffer' | 'deferred' }[]
  totalTokens: number
  rawMaxTokens: number
  percentage: number
  autocompactSource: string
}

export type ContextPane = {
  breakdown: Breakdown | null
  isLoading: boolean
}

// One skill the session or a subagent loaded, or asked for in vain
export type SkillLoad = {
  // The Skill call's tool_use_id; none for a typed or preloaded skill
  id?: string
  skill: string
  at: number
  trigger: 'claude' | 'typed' | 'preload'
  // The subagent it was loaded in; none for the main conversation
  agent?: string
  // Length of the text Claude read
  chars?: number
  isFailed: boolean
}

// One subagent the session started
export type AgentRun = {
  id: string
  // The Agent call whose row shows it; none when a subagent or a workflow started it
  toolUseId?: string
  label: string
  model: string
  effort?: string
  status: 'running' | 'done' | 'stopped' | 'failed'
  // Its latest request's input and all its output; none before it first ends
  tokens?: number
  // Summed over its runs, when it was resumed
  durationMs: number
}

declare module 'claude-code' {
  interface PluginState {
    'meyden-usage': { demo: Demo; stats: Stats; contextPane: ContextPane; skillLoads: SkillLoad[]; agentRuns: AgentRun[] }
  }
}
