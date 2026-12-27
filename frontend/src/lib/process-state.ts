import type { AlgorithmInfo, ProcessInput, SimulationOptions } from './types'

export interface ValidationRequirements {
  requiresPriority: boolean
  requiresTimeQuantum: boolean
}

export function getValidationRequirements(
  algorithm: AlgorithmInfo | undefined,
  algorithmId: string
): ValidationRequirements {
  return {
    requiresPriority: algorithm?.requires_priority ?? algorithmId === 'priority',
    requiresTimeQuantum: algorithm?.requires_time_quantum ?? algorithmId === 'round_robin',
  }
}

export function validateProcesses(
  processes: ProcessInput[],
  requirements: ValidationRequirements,
  timeQuantum: number,
  agingEnabled: boolean,
  agingThreshold: number
): string | null {
  if (processes.length === 0) return 'Add at least one process before running the simulation.'

  const seen = new Set<string>()
  for (const process of processes) {
    const pid = process.pid.trim()
    if (!pid || pid.length > 32) return 'Process IDs must contain 1–32 characters.'
    const normalizedPid = pid.toLowerCase()
    if (seen.has(normalizedPid)) return `Duplicate process ID: ${pid}.`
    seen.add(normalizedPid)
    if (!Number.isInteger(process.arrival_time) || process.arrival_time < 0) {
      return `${pid}: arrival time must be a non-negative integer.`
    }
    if (!Number.isInteger(process.burst_time) || process.burst_time < 0) {
      return `${pid}: burst time must be a non-negative integer.`
    }
    if (requirements.requiresPriority && !Number.isInteger(process.priority)) {
      return `${pid}: priority is required for this algorithm.`
    }
  }

  if (requirements.requiresTimeQuantum && (!Number.isInteger(timeQuantum) || timeQuantum < 1)) {
    return 'Time quantum must be an integer of at least 1.'
  }
  if (agingEnabled && (!Number.isInteger(agingThreshold) || agingThreshold < 1)) {
    return 'Aging threshold must be an integer of at least 1.'
  }
  return null
}

export function buildSimulationOptions(
  algorithm: string,
  processes: ProcessInput[],
  timeQuantum: number,
  agingEnabled: boolean,
  agingThreshold: number,
  requirements: ValidationRequirements
): SimulationOptions {
  return {
    algorithm,
    processes: processes.map((process) => ({ ...process, pid: process.pid.trim() })),
    ...(requirements.requiresTimeQuantum ? { time_quantum: timeQuantum } : {}),
    ...(requirements.requiresPriority
      ? { aging: { enabled: agingEnabled, threshold: agingThreshold } }
      : {}),
  }
}
