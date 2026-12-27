import demoData from './demo-data.json'
import type {
  AlgorithmId,
  AlgorithmInfo,
  HealthResponse,
  ProcessInput,
  SimulationOptions,
  SimulationResult,
} from './types'

const rawApiUrl = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  import.meta.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:8000'
).trim()
export const API_BASE_URL = rawApiUrl.replace(/\/+$/, '').replace(/\/api$/, '')
// Local development uses the FastAPI server by default. A configured URL still
// takes precedence for staging and production deployments.
export const IS_DEMO_MODE = false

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
  description:
    id === 'srtf'
      ? 'Preemptive shortest-remaining-time scheduling.'
      : id === 'round_robin'
        ? 'Shares CPU time using a fixed quantum.'
        : id === 'priority'
          ? 'Lower priority numbers run first.'
          : id === 'sjf'
            ? 'Selects the shortest available process.'
            : 'Runs processes in arrival order.',
  requires_priority: id === 'priority',
  requires_time_quantum: id === 'round_robin',
  parameters:
    id === 'priority'
      ? ['processes', 'priority', 'aging (optional)']
      : id === 'round_robin'
        ? ['processes', 'time_quantum']
        : ['processes'],
}))

function formatErrorDetail(body: unknown, status: number): string {
  if (body && typeof body === 'object' && 'detail' in body) {
    const detail = (body as { detail: unknown }).detail
    if (typeof detail === 'string' && detail.trim()) {
      return detail
    }
    if (Array.isArray(detail) && detail.length > 0) {
      const messages = detail
        .map((item) => {
          if (typeof item === 'string') return item
          if (item && typeof item === 'object') {
            const entry = item as { loc?: unknown[]; msg?: string }
            const path = Array.isArray(entry.loc)
              ? entry.loc.filter((part) => part !== 'body').join('.')
              : ''
            return path && entry.msg ? `${path}: ${entry.msg}` : entry.msg || JSON.stringify(item)
          }
          return String(item)
        })
        .filter(Boolean)
      if (messages.length > 0) return messages.join(' · ')
    }
  }
  return `Request failed (${status})`
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}/api${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    })
  } catch (error) {
    const reason = error instanceof Error && error.message ? ` (${error.message})` : ''
    throw new Error(
      `Unable to reach the FastAPI backend at ${API_BASE_URL}/api${path}${reason}. Confirm the server is running and CORS allows this origin.`
    )
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(formatErrorDetail(body, response.status))
  }
  return response.json() as Promise<T>
}

export async function fetchAlgorithms(): Promise<AlgorithmInfo[]> {
  return request<AlgorithmInfo[]>('/algorithms')
}

export async function checkHealth(): Promise<HealthResponse> {
  return request<HealthResponse>('/health')
}

export async function simulate(options: SimulationOptions): Promise<SimulationResult> {
  return request<SimulationResult>('/simulate', {
    method: 'POST',
    body: JSON.stringify(options),
  })
}

export async function compareAlgorithms(
  options: Omit<SimulationOptions, 'algorithm'>
): Promise<SimulationResult[]> {
  return Promise.all(
    algorithmIds.map((algorithm) =>
      simulate({
        algorithm,
        processes: options.processes,
        ...(algorithm === 'round_robin' && options.time_quantum !== undefined
          ? { time_quantum: options.time_quantum }
          : {}),
        ...(algorithm === 'priority' && options.aging !== undefined
          ? { aging: options.aging }
          : {}),
      })
    )
  )
}
