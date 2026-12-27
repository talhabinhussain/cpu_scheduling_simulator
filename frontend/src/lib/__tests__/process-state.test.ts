import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildSimulationOptions, validateProcesses } from '../process-state.ts'
import type { ProcessInput } from '../types.ts'

const workload: ProcessInput[] = [
  { pid: 'P1', arrival_time: 0, burst_time: 5, priority: 2 },
  { pid: 'P2', arrival_time: 1, burst_time: 0, priority: 1 },
]

test('validates editable workloads while preserving zero burst time', () => {
  assert.equal(
    validateProcesses(workload, { requiresPriority: true, requiresTimeQuantum: false }, 2, false, 5),
    null
  )
})

test('rejects duplicate IDs, invalid times, and missing algorithm parameters', () => {
  assert.match(
    validateProcesses(
      [{ ...workload[0], pid: 'p1' }, { ...workload[1], pid: 'P1' }],
      { requiresPriority: false, requiresTimeQuantum: false },
      2,
      false,
      5
    ) ?? '',
    /Duplicate process ID/
  )
  assert.match(
    validateProcesses(
      [{ ...workload[0], arrival_time: -1 }],
      { requiresPriority: false, requiresTimeQuantum: false },
      2,
      false,
      5
    ) ?? '',
    /arrival time/
  )
  assert.match(
    validateProcesses(workload, { requiresPriority: false, requiresTimeQuantum: true }, 0, false, 5) ?? '',
    /Time quantum/
  )
})

test('builds only the configuration fields required by the selected algorithm', () => {
  assert.deepEqual(
    buildSimulationOptions(
      'round_robin',
      workload,
      3,
      false,
      5,
      { requiresPriority: false, requiresTimeQuantum: true }
    ),
    { algorithm: 'round_robin', processes: workload, time_quantum: 3 }
  )

  assert.deepEqual(
    buildSimulationOptions(
      'priority',
      workload,
      3,
      true,
      7,
      { requiresPriority: true, requiresTimeQuantum: false }
    ),
    { algorithm: 'priority', processes: workload, aging: { enabled: true, threshold: 7 } }
  )
})
