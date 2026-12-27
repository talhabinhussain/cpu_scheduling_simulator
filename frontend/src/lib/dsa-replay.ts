import type {
  AgingReorderInfo,
  AlgorithmId,
  CircularQueueSnapshot,
  CpuStatus,
  DataStructureKind,
  DsaReplayState,
  FifoQueueSnapshot,
  HeapNodeItem,
  HeapPhase,
  HeapSnapshot,
  PreemptionInfo,
  ProcessRuntimeState,
  SimulationEvent,
  SimulationResult,
} from './types.ts'

export function getExpectedStructure(algorithmId: AlgorithmId): DataStructureKind {
  if (algorithmId === 'fcfs') return 'fifo_queue'
  if (algorithmId === 'round_robin') return 'circular_queue'
  return 'min_heap'
}

export function getStructureTitle(structure: DataStructureKind): string {
  if (structure === 'fifo_queue') return 'FIFO Queue'
  if (structure === 'circular_queue') return 'Circular Queue'
  return 'Binary Min-Heap'
}

export function getKeyLabel(algorithmId: AlgorithmId): string {
  if (algorithmId === 'sjf') return 'Burst'
  if (algorithmId === 'srtf') return 'Remaining'
  if (algorithmId === 'priority') return 'Eff. Priority'
  return 'Key'
}

export function formatKeyTuple(algorithmId: AlgorithmId, key: number[] | null | undefined): string {
  if (!key || key.length === 0) return '—'
  if (algorithmId === 'sjf') {
    return `(burst=${key[0]}, arr=${key[1] ?? '?'}, idx=${key[2] ?? '?'})`
  }
  if (algorithmId === 'srtf') {
    return `(rem=${key[0]}, arr=${key[1] ?? '?'}, idx=${key[2] ?? '?'})`
  }
  if (algorithmId === 'priority') {
    return `(eff=${key[0]}, arr=${key[1] ?? '?'}, idx=${key[2] ?? '?'})`
  }
  return `(${key.join(', ')})`
}

function asNumberArray(value: unknown): number[] {
  if (Array.isArray(value)) {
    return value.map((item) => Number(item)).filter((item) => Number.isFinite(item))
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return [value]
  }
  return []
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function createHeapNode(
  pid: string,
  key: number[],
  processState: ProcessRuntimeState | undefined
): HeapNodeItem {
  const primaryValue = key.length > 0 ? key[0] : (processState?.remainingTime ?? 0)
  return {
    pid,
    key,
    primaryValue,
    arrivalTime: key.length > 1 ? key[1] : (processState?.arrivalTime ?? null),
    inputIndex: key.length > 2 ? key[2] : null,
    basePriority: processState?.basePriority ?? null,
    effectivePriority: processState?.effectivePriority ?? null,
    remainingTime: processState?.remainingTime ?? 0,
  }
}

function summarizeOperation(
  event: SimulationEvent | null,
  structure: DataStructureKind,
  algorithmId: AlgorithmId
): string {
  if (!event) {
    return 'Initial ready state at t = 0. Step forward or press Play to inspect each backend event.'
  }
  const details = event.details ?? {}
  switch (event.type) {
    case 'process_arrival': {
      const admittedAt = asNumber(details.admitted_at)
      if (admittedAt !== null && admittedAt > event.time) {
        return `${event.pid ?? 'Process'} arrived at t = ${event.time} (admitted to ready structure at t = ${admittedAt}).`
      }
      return event.description
    }
    case 'queue_enqueue': {
      const reason = asString(details.reason)
      if (structure === 'circular_queue' && reason && reason.toLowerCase().includes('quantum')) {
        return `Time quantum expired — ${event.pid ?? 'process'} re-queued at rear (remaining: ${details.remaining_time ?? '?'}).`
      }
      return event.description
    }
    case 'queue_dequeue':
      return event.description
    case 'heap_insert':
      return `Inserted ${event.pid ?? 'process'} at index ${details.index ?? '?'} with key ${formatKeyTuple(algorithmId, asNumberArray(details.key))}.`
    case 'heap_extract':
      return `Extracted minimum ${event.pid ?? 'process'} from root [0]; size before extract: ${details.size_before ?? '?'}.`
    case 'heap_compare': {
      const parentIdx = asNumber(details.parent_index) ?? asNumber(details.index) ?? 0
      const childIdx = asNumber(details.child_index) ?? 0
      const winner = details.winner === 'child' ? `child [${childIdx}]` : `parent [${parentIdx}]`
      return `Compared child [${childIdx}] with parent [${parentIdx}] — ${winner} wins.`
    }
    case 'heap_swap':
      return `Swapped index [${details.first_index ?? '?'}] (${details.first_pid ?? '?'}) with index [${details.second_index ?? '?'}] (${details.second_pid ?? '?'}).`
    case 'heap_reorder':
      return `Aging recalculated effective priorities — rebuilding min-heap via Floyd build.`
    case 'process_preempt':
      return `${details.preempted_pid ?? event.pid ?? 'Running process'} preempted by ${details.by_pid ?? 'arriving process'} (rem ${details.current_remaining ?? '?'} > ${details.candidate_remaining ?? '?'}).`
    default:
      return event.description
  }
}

export function replayDsaState(result: SimulationResult, eventIndex: number): DsaReplayState {
  const algorithmId = result.algorithm.id
  const structure = getExpectedStructure(algorithmId)
  const events = result.events
  const clampedIndex = Math.max(-1, Math.min(eventIndex, events.length - 1))

  const processStates: Record<string, ProcessRuntimeState> = {}
  let activeProcessCount = 0
  for (const process of result.processes) {
    if (process.burst_time > 0) activeProcessCount += 1
    processStates[process.pid] = {
      pid: process.pid,
      arrivalTime: process.arrival_time,
      burstTime: process.burst_time,
      remainingTime: process.burst_time,
      basePriority: process.priority,
      effectivePriority: process.priority,
      status: 'not_arrived',
    }
  }
  const zeroBurstOnly = activeProcessCount === 0

  // Structure states
  const fifoItems: string[] = []
  let fifoLastEnqueued: string | null = null
  let fifoLastDequeued: string | null = null
  let fifoLastOp: 'enqueue' | 'dequeue' | null = null

  const circularCapacity = Math.max(1, activeProcessCount)
  const circularSlots: (string | null)[] = Array(circularCapacity).fill(null)
  let circularFront = 0
  let circularRear = 0
  let circularSize = 0
  let circularLastEnqueued: string | null = null
  let circularLastDequeued: string | null = null
  let circularQuantumExpired: string | null = null
  let circularLastWrapped = false
  let circularLastOp: 'enqueue' | 'requeue' | 'dequeue' | null = null
  let observedTimeQuantum: number | null = null

  let heapItems: HeapNodeItem[] = []
  let heapCompared: [number, number] | null = null
  let heapCompareWinner: 'child' | 'parent' | null = null
  let heapSwapped: [number, number] | null = null
  let heapInsertedIdx: number | null = null
  let heapExtracted: { pid: string; key: number[] } | null = null
  let heapPromotedFromIdx: number | null = null
  let heapPhase: HeapPhase = 'idle'
  let heapOpLabel: string | null = null
  let inHeapBuild = false

  let preemption: PreemptionInfo | null = null
  let agingReorder: AgingReorderInfo | null = null
  let clearAgingAfterCurrent = false

  let runningPid: string | null = null
  let cpuStatus: CpuStatus = 'ready'
  let clock = 0

  for (let i = 0; i <= clampedIndex; i += 1) {
    const event = events[i]
    const details = event.details ?? {}
    clock = event.time

    // Reset single-step visual highlights
    fifoLastEnqueued = null
    fifoLastDequeued = null
    fifoLastOp = null

    circularLastEnqueued = null
    circularLastDequeued = null
    circularQuantumExpired = null
    circularLastWrapped = false
    circularLastOp = null

    heapCompared = null
    heapCompareWinner = null
    heapSwapped = null
    heapInsertedIdx = null
    heapExtracted = null
    heapPromotedFromIdx = null
    heapOpLabel = null
    preemption = null

    if (clearAgingAfterCurrent) {
      agingReorder = null
      clearAgingAfterCurrent = false
    }

    const pid = event.pid
    const state = pid ? processStates[pid] : undefined

    switch (event.type) {
      case 'process_arrival': {
        if (state && state.status === 'not_arrived') {
          state.status = 'ready'
        }
        break
      }

      case 'queue_enqueue': {
        if (!pid) break
        if (state && state.status !== 'completed') {
          state.status = 'ready'
        }
        const remTime = asNumber(details.remaining_time)
        if (state && remTime !== null) {
          state.remainingTime = remTime
        }
        if (structure === 'fifo_queue') {
          fifoItems.push(pid)
          fifoLastEnqueued = pid
          fifoLastOp = 'enqueue'
        } else if (structure === 'circular_queue' && !zeroBurstOnly) {
          const prevRear = circularRear
          if (circularSize < circularCapacity) {
            circularSlots[circularRear] = pid
            circularRear = (circularRear + 1) % circularCapacity
            circularSize += 1
          }
          circularLastWrapped = prevRear === circularCapacity - 1 && circularRear === 0
          circularLastEnqueued = pid
          const reason = asString(details.reason)
          if (reason && reason.toLowerCase().includes('quantum')) {
            circularLastOp = 'requeue'
            circularQuantumExpired = pid
          } else {
            circularLastOp = 'enqueue'
          }
        }
        break
      }

      case 'queue_dequeue': {
        if (structure === 'fifo_queue') {
          if (fifoItems.length > 0) {
            fifoItems.shift()
          }
          fifoLastDequeued = pid
          fifoLastOp = 'dequeue'
        } else if (structure === 'circular_queue' && !zeroBurstOnly) {
          const prevFront = circularFront
          if (circularSize > 0) {
            circularSlots[circularFront] = null
            circularFront = (circularFront + 1) % circularCapacity
            circularSize -= 1
          }
          circularLastWrapped = prevFront === circularCapacity - 1 && circularFront === 0
          circularLastDequeued = pid
          circularLastOp = 'dequeue'
        }
        break
      }

      case 'heap_insert': {
        if (!pid) break
        const key = asNumberArray(details.key)
        const insertIndex = asNumber(details.index) ?? heapItems.length
        const node = createHeapNode(pid, key, state)
        if (insertIndex >= 0 && insertIndex <= heapItems.length) {
          heapItems.splice(insertIndex, 0, node)
        } else {
          heapItems.push(node)
        }
        if (state && state.status !== 'completed') {
          state.status = 'ready'
        }
        if (algorithmId === 'priority' && state && key.length > 0) {
          state.effectivePriority = key[0]
        }
        heapInsertedIdx = Math.min(insertIndex, heapItems.length - 1)
        heapPhase = 'insert'
        heapOpLabel = `Insert ${pid} at [${heapInsertedIdx}]`
        break
      }

      case 'heap_extract': {
        if (!pid) break
        const key = asNumberArray(details.key)
        const sizeBefore = asNumber(details.size_before) ?? heapItems.length
        heapExtracted = { pid, key }
        if (sizeBefore <= 1 || heapItems.length <= 1) {
          heapItems = []
          heapPromotedFromIdx = null
        } else {
          const oldLastIdx = heapItems.length - 1
          const last = heapItems.pop()
          if (last) {
            heapItems[0] = last
            heapPromotedFromIdx = oldLastIdx
          }
        }
        heapPhase = 'extract'
        heapOpLabel = `Extract min ${pid}`
        break
      }

      case 'heap_compare': {
        const parentIdx = asNumber(details.parent_index) ?? asNumber(details.index) ?? 0
        const childIdx = asNumber(details.child_index) ?? 0
        heapCompared = [parentIdx, childIdx]
        heapCompareWinner = details.winner === 'child' ? 'child' : 'parent'
        heapPhase = details.operation === 'heapify_up' ? 'heapify_up' : 'heapify_down'
        heapOpLabel = `Compare [${childIdx}] vs [${parentIdx}]`
        break
      }

      case 'heap_swap': {
        const firstIdx = asNumber(details.first_index)
        const secondIdx = asNumber(details.second_index)
        if (
          firstIdx !== null &&
          secondIdx !== null &&
          firstIdx >= 0 &&
          secondIdx >= 0 &&
          firstIdx < heapItems.length &&
          secondIdx < heapItems.length
        ) {
          const temp = heapItems[firstIdx]
          heapItems[firstIdx] = heapItems[secondIdx]
          heapItems[secondIdx] = temp
          heapSwapped = [firstIdx, secondIdx]
        }
        heapPhase = details.operation === 'heapify_up' ? 'heapify_up' : 'heapify_down'
        heapOpLabel = `Swap [${firstIdx ?? '?'}] ↔ [${secondIdx ?? '?'}]`
        break
      }

      case 'heapify_up_start':
        heapPhase = 'heapify_up'
        heapOpLabel = `Heapify-up from [${details.index ?? '?'}]`
        break

      case 'heapify_up_complete':
        heapPhase = inHeapBuild ? 'build' : 'idle'
        heapOpLabel = `Heapify-up settled at [${details.final_index ?? '?'}]`
        break

      case 'heapify_down_start':
        heapPhase = 'heapify_down'
        heapOpLabel = `Heapify-down from [${details.index ?? '?'}]`
        break

      case 'heapify_down_complete':
        heapPhase = inHeapBuild ? 'build' : 'idle'
        heapOpLabel = `Heapify-down settled at [${details.final_index ?? '?'}]`
        break

      case 'heap_build_start':
        inHeapBuild = true
        heapPhase = 'build'
        heapOpLabel = `Floyd build (${details.size ?? heapItems.length} items)`
        break

      case 'heap_build_complete':
        inHeapBuild = false
        heapPhase = 'idle'
        heapOpLabel = `Heap build complete`
        if (agingReorder) {
          clearAgingAfterCurrent = true
        }
        break

      case 'heap_reorder': {
        const itemsRaw = Array.isArray(details.items) ? details.items.map(String) : []
        const agedKeysRaw =
          details.aged_keys && typeof details.aged_keys === 'object'
            ? (details.aged_keys as Record<string, unknown>)
            : {}
        const agedKeys: Record<string, number> = {}
        for (const [keyPid, val] of Object.entries(agedKeysRaw)) {
          const num = asNumber(val)
          if (num !== null) agedKeys[keyPid] = num
        }

        const existingByPid = new Map(heapItems.map((item) => [item.pid, item]))
        const reordered: HeapNodeItem[] = []
        for (const itemPid of itemsRaw) {
          const existing = existingByPid.get(itemPid)
          const pState = processStates[itemPid]
          const aged = agedKeys[itemPid]
          if (pState && aged !== undefined) {
            pState.effectivePriority = aged
          }
          if (existing) {
            const nextKey = existing.key.length > 0 ? [...existing.key] : [aged ?? existing.primaryValue]
            if (aged !== undefined) nextKey[0] = aged
            reordered.push({
              ...existing,
              key: nextKey,
              primaryValue: aged ?? existing.primaryValue,
              effectivePriority: aged ?? existing.effectivePriority,
              remainingTime: pState?.remainingTime ?? existing.remainingTime,
            })
          } else {
            const nextKey = aged !== undefined ? [aged, pState?.arrivalTime ?? 0, 0] : []
            reordered.push(createHeapNode(itemPid, nextKey, pState))
          }
        }
        if (reordered.length > 0) {
          heapItems = reordered
        }

        agingReorder = {
          items: itemsRaw,
          agedKeys,
          reason: asString(details.reason) ?? 'priority aging',
        }
        heapPhase = 'reorder'
        heapOpLabel = 'Aging priority update'
        break
      }

      case 'process_select': {
        if (pid && state) {
          state.status = 'running'
          const eff = asNumber(details.effective_priority)
          if (eff !== null) state.effectivePriority = eff
        }
        const q = asNumber(details.time_quantum)
        if (q !== null) observedTimeQuantum = q
        runningPid = pid
        cpuStatus = pid ? 'running' : cpuStatus
        break
      }

      case 'process_preempt': {
        const preemptedPid = asString(details.preempted_pid) ?? pid ?? ''
        const byPid = asString(details.by_pid) ?? ''
        if (preemptedPid && processStates[preemptedPid]) {
          processStates[preemptedPid].status = 'preempted'
          const currRem = asNumber(details.current_remaining)
          if (currRem !== null) processStates[preemptedPid].remainingTime = currRem
        }
        preemption = {
          preemptedPid,
          byPid,
          currentRemaining: asNumber(details.current_remaining),
          candidateRemaining: asNumber(details.candidate_remaining),
          currentKey: details.current_key ? asNumberArray(details.current_key) : null,
          candidateKey: details.candidate_key ? asNumberArray(details.candidate_key) : null,
        }
        break
      }

      case 'process_execute': {
        if (pid && state) {
          state.status = 'running'
          const remAfter = asNumber(details.remaining_after)
          const remBefore = asNumber(details.remaining_before)
          const start = asNumber(details.start)
          const end = asNumber(details.end)
          if (remAfter !== null) {
            state.remainingTime = remAfter
          } else if (remBefore !== null && start !== null && end !== null) {
            state.remainingTime = Math.max(0, remBefore - (end - start))
          } else if (algorithmId === 'fcfs' || algorithmId === 'sjf' || algorithmId === 'priority') {
            // Non-preemptive execution runs the full burst; update after completion or keep burst during slice
            state.remainingTime = state.burstTime
          }
        }
        const q = asNumber(details.time_quantum)
        if (q !== null) observedTimeQuantum = q
        runningPid = pid
        cpuStatus = pid ? 'running' : cpuStatus
        break
      }

      case 'process_complete': {
        if (state) {
          state.status = 'completed'
          state.remainingTime = 0
        }
        if (runningPid === pid) {
          runningPid = null
        }
        break
      }

      case 'cpu_idle': {
        runningPid = null
        cpuStatus = 'idle'
        break
      }

      default:
        break
    }
  }

  // Keep heap node remainingTime synced with runtime state for SRTF
  if (structure === 'min_heap') {
    heapItems = heapItems.map((item) => {
      const pState = processStates[item.pid]
      return pState ? { ...item, remainingTime: pState.remainingTime } : item
    })
  }

  // Determine final CPU status when all processes completed
  const allCompleted =
    result.processes.length > 0 &&
    Object.values(processStates).every((item) => item.status === 'completed')
  if (clampedIndex < 0) {
    cpuStatus = 'ready'
    runningPid = null
    clock = 0
  } else if (allCompleted && runningPid === null) {
    cpuStatus = 'complete'
  } else if (runningPid !== null) {
    cpuStatus = 'running'
  }

  const activeEvent = clampedIndex >= 0 ? events[clampedIndex] ?? null : null
  const fifo: FifoQueueSnapshot | null =
    structure === 'fifo_queue'
      ? {
          items: fifoItems,
          size: fifoItems.length,
          lastEnqueuedPid: fifoLastEnqueued,
          lastDequeuedPid: fifoLastDequeued,
          lastOperation: fifoLastOp,
        }
      : null

  const circular: CircularQueueSnapshot | null =
    structure === 'circular_queue'
      ? {
          capacity: circularCapacity,
          slots: circularSlots,
          front: circularFront,
          rear: circularRear,
          size: circularSize,
          lastEnqueuedPid: circularLastEnqueued,
          lastDequeuedPid: circularLastDequeued,
          quantumExpiredPid: circularQuantumExpired,
          timeQuantum: observedTimeQuantum,
          lastWrapped: circularLastWrapped,
          lastOperation: circularLastOp,
        }
      : null

  const heap: HeapSnapshot | null =
    structure === 'min_heap'
      ? {
          items: heapItems,
          size: heapItems.length,
          comparedIndices: heapCompared,
          compareWinner: heapCompareWinner,
          swappedIndices: heapSwapped,
          insertedIndex: heapInsertedIdx,
          extractedItem: heapExtracted,
          promotedFromIndex: heapPromotedFromIdx,
          activePhase: heapPhase,
          operationLabel: heapOpLabel,
        }
      : null

  return {
    algorithmId,
    structure,
    clock,
    eventIndex: clampedIndex,
    cpuStatus,
    runningPid,
    runningRemaining: runningPid ? (processStates[runningPid]?.remainingTime ?? null) : null,
    activeEvent,
    processStates,
    fifo,
    circular,
    heap,
    preemption,
    agingReorder,
    zeroBurstOnly,
    activeProcessCount,
    operationSummary: summarizeOperation(activeEvent, structure, algorithmId),
  }
}
