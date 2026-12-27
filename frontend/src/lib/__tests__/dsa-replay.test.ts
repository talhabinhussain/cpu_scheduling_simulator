import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { ALGORITHM_LEARNING, COMPLEXITY_VARIABLES } from '../algorithm-learning.ts'
import { formatKeyTuple, getExpectedStructure, replayDsaState } from '../dsa-replay.ts'
import type { AlgorithmId, SimulationResult } from '../types.ts'

const demoJson = JSON.parse(
  readFileSync(new URL('../demo-data.json', import.meta.url), 'utf8')
) as { results: Record<AlgorithmId, SimulationResult> }

const allAlgorithms: AlgorithmId[] = ['fcfs', 'sjf', 'srtf', 'priority', 'round_robin']

test('reset state (eventIndex = -1) restores initial empty structure at t = 0', () => {
  for (const id of allAlgorithms) {
    const result = demoJson.results[id]
    const state = replayDsaState(result, -1)
    assert.equal(state.clock, 0)
    assert.equal(state.cpuStatus, 'ready')
    assert.equal(state.runningPid, null)
    assert.equal(state.activeEvent, null)
    assert.equal(state.structure, getExpectedStructure(id))
    if (state.fifo) assert.equal(state.fifo.size, 0)
    if (state.circular) {
      assert.equal(state.circular.size, 0)
      assert.equal(state.circular.front, 0)
      assert.equal(state.circular.rear, 0)
    }
    if (state.heap) assert.equal(state.heap.size, 0)
  }
})

test('FIFO queue replay matches backend queue_size at every event', () => {
  const result = demoJson.results.fcfs
  for (let i = 0; i < result.events.length; i += 1) {
    const state = replayDsaState(result, i)
    const event = result.events[i]
    assert.ok(state.fifo)
    if (event.type === 'queue_enqueue' || event.type === 'queue_dequeue') {
      assert.equal(state.fifo.size, event.details?.queue_size)
    }
  }
  const finalState = replayDsaState(result, result.events.length - 1)
  assert.equal(finalState.fifo?.size, 0)
  assert.equal(finalState.cpuStatus, 'complete')
})

test('Circular queue replay matches backend queue_size, front/rear wrap, and quantum expiry', () => {
  const result = demoJson.results.round_robin
  let sawRequeue = false
  let sawWrap = false
  for (let i = 0; i < result.events.length; i += 1) {
    const state = replayDsaState(result, i)
    const event = result.events[i]
    assert.ok(state.circular)
    assert.equal(state.circular.capacity, 4)
    if (event.type === 'queue_enqueue' || event.type === 'queue_dequeue') {
      assert.equal(state.circular.size, event.details?.queue_size)
    }
    if (state.circular.quantumExpiredPid) sawRequeue = true
    if (state.circular.lastWrapped) sawWrap = true
  }
  assert.equal(sawRequeue, true)
  assert.equal(sawWrap, true)
  const finalState = replayDsaState(result, result.events.length - 1)
  assert.equal(finalState.circular?.size, 0)
  assert.equal(finalState.cpuStatus, 'complete')
})

test('Min-heap replay matches backend heap_size across SJF, SRTF, and Priority', () => {
  for (const id of ['sjf', 'srtf', 'priority'] as AlgorithmId[]) {
    const result = demoJson.results[id]
    let sawCompare = false
    let sawSwap = false
    for (let i = 0; i < result.events.length; i += 1) {
      const state = replayDsaState(result, i)
      const event = result.events[i]
      assert.ok(state.heap)
      if (event.type === 'heap_insert' || event.type === 'heap_extract') {
        assert.equal(state.heap.size, event.details?.heap_size)
      }
      if (event.type === 'heap_compare') {
        assert.ok(state.heap.comparedIndices !== null)
        sawCompare = true
      }
      if (event.type === 'heap_swap') {
        assert.ok(state.heap.swappedIndices !== null)
        sawSwap = true
      }
    }
    assert.equal(sawCompare, true, `${id} should emit heap_compare`)
    const finalState = replayDsaState(result, result.events.length - 1)
    assert.equal(finalState.heap?.size, 0)
    assert.equal(finalState.cpuStatus, 'complete')
    void sawSwap
  }
})

test('SRTF replay exposes preemption banner with remaining times and compared keys', () => {
  const result = demoJson.results.srtf
  const preemptIndex = result.events.findIndex((event) => event.type === 'process_preempt')
  assert.ok(preemptIndex >= 0, 'SRTF demo data should include a preemption event')
  const state = replayDsaState(result, preemptIndex)
  assert.ok(state.preemption)
  assert.equal(state.preemption.preemptedPid, 'P1')
  assert.equal(state.preemption.byPid, 'P2')
  assert.equal(state.preemption.currentRemaining, 4)
  assert.equal(state.preemption.candidateRemaining, 3)
})

test('Priority aging heap_reorder updates effective priorities before Floyd build', () => {
  const synthetic: SimulationResult = {
    algorithm: {
      id: 'priority',
      name: 'Priority Scheduling - Non-preemptive',
      description: 'Test',
      requires_priority: true,
      requires_time_quantum: false,
      parameters: ['processes', 'priority', 'aging (optional)'],
    },
    gantt: [],
    processes: [
      { pid: 'P1', arrival_time: 0, burst_time: 10, priority: 0, start_time: 0, completion_time: 10, turnaround_time: 10, waiting_time: 0, response_time: 0 },
      { pid: 'P2', arrival_time: 1, burst_time: 2, priority: 5, start_time: 10, completion_time: 12, turnaround_time: 11, waiting_time: 9, response_time: 9 },
      { pid: 'P3', arrival_time: 2, burst_time: 2, priority: 2, start_time: 12, completion_time: 14, turnaround_time: 12, waiting_time: 10, response_time: 10 },
    ],
    averages: { average_turnaround_time: 11, average_waiting_time: 6.33, average_response_time: 6.33, cpu_utilization: 1 },
    total_idle_time: 0,
    summary: { process_count: 3, total_burst_time: 14, total_time: 14, total_idle_time: 0, context_switches: 2 },
    events: [
      { sequence: 0, category: 'data_structure', type: 'heap_insert', time: 10, pid: 'P2', description: 'Insert P2', details: { index: 0, key: [5, 1, 1], heap_size: 1 } },
      { sequence: 1, category: 'data_structure', type: 'heap_insert', time: 10, pid: 'P3', description: 'Insert P3', details: { index: 1, key: [2, 2, 2], heap_size: 2 } },
      { sequence: 2, category: 'data_structure', type: 'heap_reorder', time: 10, pid: null, description: 'Aging rebuild', details: { reason: 'priority aging', items: ['P2', 'P3'], aged_keys: { P2: 1, P3: -2 } } },
      { sequence: 3, category: 'data_structure', type: 'heap_build_start', time: 10, pid: null, description: 'Build start', details: { size: 2 } },
      { sequence: 4, category: 'data_structure', type: 'heap_compare', time: 10, pid: 'P3', description: 'Compare', details: { index: 0, child_index: 1, winner: 'child', operation: 'heapify_down' } },
      { sequence: 5, category: 'data_structure', type: 'heap_swap', time: 10, pid: 'P2', description: 'Swap', details: { first_index: 0, second_index: 1, first_pid: 'P2', second_pid: 'P3', operation: 'heapify_down' } },
      { sequence: 6, category: 'data_structure', type: 'heap_build_complete', time: 10, pid: 'P3', description: 'Build complete', details: { size: 2 } },
      { sequence: 7, category: 'data_structure', type: 'heap_extract', time: 10, pid: 'P3', description: 'Extract P3', details: { index: 0, key: [-2, 2, 2], size_before: 2, heap_size: 1 } },
    ],
  }

  const reorderState = replayDsaState(synthetic, 2)
  assert.ok(reorderState.agingReorder)
  assert.equal(reorderState.processStates.P2.effectivePriority, 1)
  assert.equal(reorderState.processStates.P3.effectivePriority, -2)

  const afterSwap = replayDsaState(synthetic, 5)
  assert.equal(afterSwap.heap?.items[0].pid, 'P3')
  assert.deepEqual(afterSwap.heap?.swappedIndices, [0, 1])

  const afterExtract = replayDsaState(synthetic, 7)
  assert.equal(afterExtract.heap?.size, 1)
  assert.equal(afterExtract.heap?.items[0].pid, 'P2')
})

test('zero-burst-only workload sets zeroBurstOnly flag without invalid circular capacity', () => {
  const zeroOnly: SimulationResult = {
    algorithm: { id: 'round_robin', name: 'Round Robin', description: '', requires_priority: false, requires_time_quantum: true, parameters: ['processes', 'time_quantum'] },
    gantt: [],
    processes: [{ pid: 'Z1', arrival_time: 2, burst_time: 0, priority: null, start_time: 2, completion_time: 2, turnaround_time: 0, waiting_time: 0, response_time: 0 }],
    averages: { average_turnaround_time: 0, average_waiting_time: 0, average_response_time: 0, cpu_utilization: 0 },
    total_idle_time: 0,
    events: [
      { sequence: 0, category: 'scheduling', type: 'process_arrival', time: 2, pid: 'Z1', description: 'Arrived', details: { burst_time: 0 } },
      { sequence: 1, category: 'execution', type: 'process_complete', time: 2, pid: 'Z1', description: 'Done', details: { burst_time: 0 } },
    ],
    summary: { process_count: 1, total_burst_time: 0, total_time: 0, total_idle_time: 0, context_switches: 0 },
  }

  const state = replayDsaState(zeroOnly, 1)
  assert.equal(state.zeroBurstOnly, true)
  assert.equal(state.activeProcessCount, 0)
  assert.ok(state.circular && state.circular.capacity >= 1)
  assert.equal(state.cpuStatus, 'complete')
})

test('algorithm learning metadata covers all 5 algorithms and complexity variables', () => {
  for (const id of allAlgorithms) {
    const info = ALGORITHM_LEARNING[id]
    assert.ok(info.name)
    assert.ok(info.workingPrinciple)
    assert.ok(info.whyAppropriate)
    assert.ok(info.tieBreakingRule)
    assert.ok(info.advantages.length >= 2)
    assert.ok(info.disadvantages.length >= 2)
    assert.ok(info.complexityRows.length >= 1)
  }
  assert.equal(ALGORITHM_LEARNING.priority.complexityRows.length, 2)
  assert.ok(COMPLEXITY_VARIABLES.length >= 6)
  assert.match(formatKeyTuple('srtf', [3, 1, 2]), /rem=3/)
})
