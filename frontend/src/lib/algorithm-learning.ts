import type { AlgorithmId } from './types.ts'

export interface ComplexityRow {
  variant: string
  coreTime: string
  eventCount: string
  endToEndTime: string
  workingSpace: string
  eventLogSpace: string
}

export interface AlgorithmLearningInfo {
  id: AlgorithmId
  name: string
  schedulingType: 'Non-preemptive' | 'Preemptive'
  dataStructure: string
  whyAppropriate: string
  workingPrinciple: string
  tieBreakingRule: string
  advantages: string[]
  disadvantages: string[]
  formulaNote?: string
  complexityRows: ComplexityRow[]
}

export const COMPLEXITY_VARIABLES: { symbol: string; meaning: string }[] = [
  { symbol: 'n', meaning: 'Total number of input processes' },
  { symbol: 'a', meaning: 'Active processes with burst_time > 0 (a ≤ n)' },
  { symbol: 'B', meaning: 'Total CPU work (sum of active burst times)' },
  { symbol: 'q', meaning: 'Round Robin time quantum (q > 0)' },
  { symbol: 'S', meaning: 'Total RR slices = Σ ceil(burst_i / q) ≤ a + B/q' },
  { symbol: 'E', meaning: 'Number of emitted backend events (sorted in O(E log E))' },
]

export const ALGORITHM_LEARNING: Record<AlgorithmId, AlgorithmLearningInfo> = {
  fcfs: {
    id: 'fcfs',
    name: 'First Come First Serve (FCFS)',
    schedulingType: 'Non-preemptive',
    dataStructure: 'FIFO Queue (list + moving head index with compaction)',
    whyAppropriate:
      'FCFS must execute processes in the exact order they arrive. A FIFO queue preserves arrival order directly with O(1) amortized enqueue and dequeue—no re-sorting or scanning required.',
    workingPrinciple:
      'Processes are admitted to the rear of the ready queue as they arrive and dispatched from the front. Each selected process runs to completion without interruption.',
    tieBreakingRule: 'Arrival time, then original input order (input_index).',
    advantages: [
      'Simple, deterministic, and easy to reason about.',
      'Zero starvation—every arrived process eventually reaches the front.',
      'Minimal scheduling overhead with no preemption context switches.',
    ],
    disadvantages: [
      'Convoy effect: short jobs wait behind a long CPU-bound job.',
      'Often produces high average waiting and turnaround times.',
      'Poor responsiveness for interactive workloads.',
    ],
    complexityRows: [
      {
        variant: 'Standard',
        coreTime: 'O(n log n) sort + O(n) queue ops',
        eventCount: 'O(n)',
        endToEndTime: 'O(n log n)',
        workingSpace: 'O(n)',
        eventLogSpace: 'O(n)',
      },
    ],
  },
  sjf: {
    id: 'sjf',
    name: 'Shortest Job First (SJF) — Non-preemptive',
    schedulingType: 'Non-preemptive',
    dataStructure: 'Binary Min-Heap keyed by (burst_time, arrival_time, input_index)',
    whyAppropriate:
      'SJF repeatedly extracts the minimum-burst job among all ready processes. A binary min-heap provides O(1) peek and O(log k) insert/extract instead of O(k) linear rescans.',
    workingPrinciple:
      'Arriving processes are inserted into the min-heap. Whenever the CPU is free, the root (shortest burst) is extracted and executed until completion.',
    tieBreakingRule: 'Burst time, then arrival time, then original input order.',
    advantages: [
      'Optimal average waiting time among non-preemptive algorithms when all jobs are available together.',
      'Clears short jobs quickly, reducing queue buildup.',
      'Efficient O(log k) ready-set maintenance using a binary min-heap.',
    ],
    disadvantages: [
      'Long jobs can starve when short jobs keep arriving.',
      'Requires knowing burst times in advance.',
      'Non-preemptive: a very short new arrival must still wait for the running job to finish.',
    ],
    complexityRows: [
      {
        variant: 'Standard',
        coreTime: 'O(n log n) sort + O(a log a) heap ops',
        eventCount: 'O(a log a) worst case',
        endToEndTime: 'O(n log² n) worst case',
        workingSpace: 'O(n)',
        eventLogSpace: 'O(n log n) worst case',
      },
    ],
  },
  srtf: {
    id: 'srtf',
    name: 'Shortest Remaining Time First (SRTF)',
    schedulingType: 'Preemptive',
    dataStructure: 'Binary Min-Heap keyed by (remaining_time, arrival_time, input_index)',
    whyAppropriate:
      'SRTF needs the minimum remaining-time job at every arrival boundary and must re-insert preempted processes. A min-heap supports O(1) peek for preemption checks and O(log k) insert/extract.',
    workingPrinciple:
      'The process with the smallest remaining time runs until completion or the next arrival event. If a newly arrived process has a strictly smaller key, the running process is preempted, re-inserted into the heap, and replaced.',
    tieBreakingRule:
      'Remaining time, then arrival time, then input order; the currently running process continues when keys tie.',
    advantages: [
      'Minimum possible average waiting time across all scheduling policies (preemptive or non-preemptive).',
      'Fast response for short incoming jobs.',
      'Event-jump simulation avoids wasteful per-tick loops.',
    ],
    disadvantages: [
      'Risk of starvation for long jobs under steady short arrivals.',
      'Higher context-switch overhead than non-preemptive SJF (at most O(a) preemptions).',
      'Requires accurate remaining burst-time knowledge.',
    ],
    complexityRows: [
      {
        variant: 'Standard',
        coreTime: 'O(n log n) sort + O(a log a) heap ops',
        eventCount: 'O(a log a) worst case',
        endToEndTime: 'O(n log² n) worst case',
        workingSpace: 'O(n)',
        eventLogSpace: 'O(n log n) worst case',
      },
    ],
  },
  priority: {
    id: 'priority',
    name: 'Priority Scheduling — Non-preemptive',
    schedulingType: 'Non-preemptive',
    dataStructure: 'Binary Min-Heap keyed by (effective_priority, arrival_time, input_index)',
    whyAppropriate:
      'Priority scheduling repeatedly picks the lowest numerical priority (highest urgency) among ready jobs. The min-heap handles fast O(log k) insert/extract, and supports O(k) Floyd rebuild when aging changes waiting priorities.',
    workingPrinciple:
      'Lower numerical value means higher priority (e.g., priority 1 runs before priority 5). At each scheduling decision, the root is extracted and runs to completion. With aging enabled, waiting jobs gradually improve their effective priority and the heap is rebuilt via Floyd build.',
    tieBreakingRule:
      'Effective priority (lower number wins), then arrival time, then original input order.',
    formulaNote: 'effective_priority = priority − floor((now − arrival_time) / aging_threshold)',
    advantages: [
      'Ensures urgent/critical tasks run ahead of background work.',
      'Optional aging systematically reduces starvation of low-priority jobs.',
      'Clean O(k) heap rebuild via Floyd build when aging alters keys.',
    ],
    disadvantages: [
      'Without aging, low-priority processes can starve indefinitely.',
      'Aging rebuilds add O(a²) total core work across decisions and generate more events.',
      'Non-preemptive version cannot interrupt an already running lower-priority process.',
    ],
    complexityRows: [
      {
        variant: 'Without aging',
        coreTime: 'O(n log n) sort + O(a log a) heap ops',
        eventCount: 'O(a log a) worst case',
        endToEndTime: 'O(n log² n) worst case',
        workingSpace: 'O(n)',
        eventLogSpace: 'O(n log n) worst case',
      },
      {
        variant: 'With aging',
        coreTime: 'O(n log n) + a × O(a) rebuild = O(a²)',
        eventCount: 'O(a²)',
        endToEndTime: 'O(n² log n) worst case',
        workingSpace: 'O(n)',
        eventLogSpace: 'O(n²) worst case',
      },
    ],
  },
  round_robin: {
    id: 'round_robin',
    name: 'Round Robin (RR)',
    schedulingType: 'Preemptive',
    dataStructure: 'Fixed-capacity Circular Queue (array + front/rear modulo indices)',
    whyAppropriate:
      'Round Robin continuously dequeues from the front and re-enqueues unfinished processes at the rear. Modular arithmetic gives strict O(1) operations in bounded O(a) space (each active process appears at most once).',
    workingPrinciple:
      'Each process runs for at most one time quantum q. If it finishes within q, it completes. Otherwise, newly arrived processes at that boundary are admitted first, and the unfinished process is re-queued at the rear.',
    tieBreakingRule:
      'Arrival order initially; at a quantum boundary, newly arrived processes are admitted before the unfinished process is re-queued.',
    advantages: [
      'Fair CPU time-sharing and strong response time for interactive workloads.',
      'No starvation—every ready process executes within one queue cycle.',
      'Strict O(1) enqueue/dequeue using modular front/rear pointers.',
    ],
    disadvantages: [
      'Small q increases context switches and lowers efficiency (approaches processor sharing).',
      'Large q reduces responsiveness and degenerates toward FCFS.',
      'Average waiting time is often higher than SJF/SRTF.',
    ],
    complexityRows: [
      {
        variant: 'Time quantum q > 0',
        coreTime: 'O(n log n) sort + O(S) slices',
        eventCount: 'O(n + S)',
        endToEndTime: 'O((n + S) log(n + S))',
        workingSpace: 'O(n)',
        eventLogSpace: 'O(n + S)',
      },
    ],
  },
}
