export type AlgorithmId = 'fcfs' | 'sjf' | 'srtf' | 'priority' | 'round_robin'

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
