// Algorithm IDs are supplied by the backend. The known IDs are still used by
// the educational replay helpers, but the API layer must remain extensible.
export type AlgorithmId = string

export type DataStructureKind = 'fifo_queue' | 'circular_queue' | 'min_heap'

export interface HealthResponse {
  status: string
  app: string
  version?: string
}

export interface ProcessInput {
  pid: string
  arrival_time: number
  burst_time: number
  priority?: number
}

export interface AlgorithmInfo {
  id: AlgorithmId
  name: string
  description: string
  requires_priority: boolean
  requires_time_quantum: boolean
  parameters: string[]
}

export interface GanttSegment {
  pid: string
  start: number
  end: number
  duration: number
}

export interface ProcessMetrics {
  pid: string
  arrival_time: number
  burst_time: number
  priority: number | null
  start_time: number
  completion_time: number
  turnaround_time: number
  waiting_time: number
  response_time: number
}

export interface SimulationEvent {
  sequence: number
  category: string
  type: string
  time: number
  pid: string | null
  description: string
  details?: Record<string, unknown>
}

export interface SimulationResult {
  algorithm: AlgorithmInfo
  gantt: GanttSegment[]
  processes: ProcessMetrics[]
  averages: {
    average_turnaround_time: number
    average_waiting_time: number
    average_response_time: number
    cpu_utilization: number
  }
  total_idle_time: number
  events: SimulationEvent[]
  summary: {
    process_count: number
    total_burst_time: number
    total_time: number
    total_idle_time: number
    context_switches: number
  }
}

export interface SimulationOptions {
  algorithm: AlgorithmId
  processes: ProcessInput[]
  time_quantum?: number
  aging?: { enabled: boolean; threshold: number }
}

export type ProcessRuntimeStatus = 'not_arrived' | 'ready' | 'running' | 'preempted' | 'completed'

export interface ProcessRuntimeState {
  pid: string
  arrivalTime: number
  burstTime: number
  remainingTime: number
  basePriority: number | null
  effectivePriority: number | null
  status: ProcessRuntimeStatus
}

export interface FifoQueueSnapshot {
  items: string[]
  size: number
  lastEnqueuedPid: string | null
  lastDequeuedPid: string | null
  lastOperation: 'enqueue' | 'dequeue' | null
}

export interface CircularQueueSnapshot {
  capacity: number
  slots: (string | null)[]
  front: number
  rear: number
  size: number
  lastEnqueuedPid: string | null
  lastDequeuedPid: string | null
  quantumExpiredPid: string | null
  timeQuantum: number | null
  lastWrapped: boolean
  lastOperation: 'enqueue' | 'requeue' | 'dequeue' | null
}

export interface HeapNodeItem {
  pid: string
  key: number[]
  primaryValue: number
  arrivalTime: number | null
  inputIndex: number | null
  basePriority: number | null
  effectivePriority: number | null
  remainingTime: number
}

export type HeapPhase = 'idle' | 'insert' | 'extract' | 'heapify_up' | 'heapify_down' | 'build' | 'reorder'

export interface HeapSnapshot {
  items: HeapNodeItem[]
  size: number
  comparedIndices: [number, number] | null
  compareWinner: 'child' | 'parent' | null
  swappedIndices: [number, number] | null
  insertedIndex: number | null
  extractedItem: { pid: string; key: number[] } | null
  promotedFromIndex: number | null
  activePhase: HeapPhase
  operationLabel: string | null
}

export interface PreemptionInfo {
  preemptedPid: string
  byPid: string
  currentRemaining: number | null
  candidateRemaining: number | null
  currentKey: number[] | null
  candidateKey: number[] | null
}

export interface AgingReorderInfo {
  items: string[]
  agedKeys: Record<string, number>
  reason: string
}

export type CpuStatus = 'ready' | 'running' | 'idle' | 'complete'

export interface DsaReplayState {
  algorithmId: AlgorithmId
  structure: DataStructureKind
  clock: number
  eventIndex: number
  cpuStatus: CpuStatus
  runningPid: string | null
  runningRemaining: number | null
  activeEvent: SimulationEvent | null
  processStates: Record<string, ProcessRuntimeState>
  fifo: FifoQueueSnapshot | null
  circular: CircularQueueSnapshot | null
  heap: HeapSnapshot | null
  preemption: PreemptionInfo | null
  agingReorder: AgingReorderInfo | null
  zeroBurstOnly: boolean
  activeProcessCount: number
  operationSummary: string
}
