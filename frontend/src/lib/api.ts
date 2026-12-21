import demoData from './demo-data.json'
import type { AlgorithmId, AlgorithmInfo, ProcessInput, SimulationOptions, SimulationResult } from './types'

export const API_BASE_URL = import.meta.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') ?? ''
export const IS_DEMO_MODE = !API_BASE_URL

const demoResults = demoData.results as Record<AlgorithmId, SimulationResult>

export const algorithmNames: Record<AlgorithmId, string> = {
  fcfs: 'First Come First Serve',
  sjf: 'Shortest Job First',
  srtf: 'Shortest Remaining Time First',
  priority: 'Priority Scheduling',
  round_robin: 'Round Robin',
}

export const algorithmIds: AlgorithmId[] = ['fcfs', 'sjf', 'srtf', 'priority', 'round_robin']

export const sampleProcesses: ProcessInput[] = demoData.processes

export const fallbackAlgorithms: AlgorithmInfo[] = algorithmIds.map((id) => ({
  id,
  name: algorithmNames[id],
  description: id === 'srtf' ? 'Preemptive shortest-remaining-time scheduling.' : id === 'round_robin' ? 'Shares CPU time using a fixed quantum.' : id === 'priority' ? 'Lower priority numbers run first.' : id === 'sjf' ? 'Selects the shortest available process.' : 'Runs processes in arrival order.',
  requires_priority: id === 'priority',
  requires_time_quantum: id === 'round_robin',
  parameters: id === 'priority' ? ['priority', 'aging'] : id === 'round_robin' ? ['time_quantum'] : [],
}))

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const detail = typeof body?.detail === 'string' ? body.detail : `Request failed (${response.status})`
    throw new Error(detail)
  }
  return response.json() as Promise<T>
}

export async function fetchAlgorithms(): Promise<AlgorithmInfo[]> {
  if (IS_DEMO_MODE) return fallbackAlgorithms
  return request<AlgorithmInfo[]>('/algorithms')
}

export async function checkHealth(): Promise<{ status: string; app: string }> {
  if (IS_DEMO_MODE) return { status: 'demo', app: 'CPU Scheduler Demo' }
  return request<{ status: string; app: string }>('/health')
}

export async function simulate(options: SimulationOptions): Promise<SimulationResult> {
  if (IS_DEMO_MODE) {
    const result = demoResults[options.algorithm]
    if (!result) throw new Error('No demo result is available for this algorithm.')
    return structuredClone(result)
  }
  return request<SimulationResult>('/simulate', {
    method: 'POST',
    body: JSON.stringify(options),
  })
}

export async function compareAlgorithms(options: Omit<SimulationOptions, 'algorithm'>): Promise<SimulationResult[]> {
  return Promise.all(algorithmIds.map((algorithm) => simulate({ ...options, algorithm })))
}
