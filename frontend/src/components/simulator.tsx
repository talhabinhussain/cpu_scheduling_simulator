import { useEffect, useMemo, useRef, useState } from 'react'
import useSWR from 'swr'
import {
  Activity,
  ArrowLeft,
  BarChart3,
  CirclePause,
  CirclePlay,
  Clock3,
  Cpu,
  Download,
  ListPlus,
  Play,
  RefreshCw,
  RotateCcw,
  SkipBack,
  SkipForward,
  Trash2,
  WandSparkles,
  WifiOff,
} from 'lucide-react'
import { AlgorithmLearningPanel } from '@/components/algorithm-learning-panel'
import { Dashboard } from '@/components/dashboard'
import { DsaVisualizer } from '@/components/dsa-visualizer'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  algorithmNames,
  checkHealth,
  fetchAlgorithms,
  IS_DEMO_MODE,
  sampleProcesses,
  simulate,
} from '@/lib/api'
import { replayDsaState } from '@/lib/dsa-replay'
import {
  buildSimulationOptions,
  getValidationRequirements,
  validateProcesses,
} from '@/lib/process-state'
import type {
  AlgorithmId,
  ProcessInput,
  SimulationEvent,
  SimulationResult,
} from '@/lib/types'

const processColors = ['#3b82f6', '#14b8a6', '#22c55e', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', '#ec4899']
const baseCategoryFilters = ['all', 'scheduling', 'data_structure', 'execution', 'preemption']
const emptyEvents: SimulationEvent[] = []
const descriptions: Record<string, string> = {
  fcfs: 'Processes jobs in order of arrival.',
  sjf: 'Selects the shortest available job.',
  srtf: 'Preemptive shortest remaining time.',
  round_robin: 'Fixed time quantum for fair CPU sharing.',
  priority: 'Lower priority number runs first.',
}

function formatDetailValue(value: unknown): string {
  if (value === null || value === undefined) return 'null'
  if (Array.isArray(value)) return `[${value.map((v) => String(v)).join(', ')}]`
  if (typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => `${k}: ${String(v)}`)
      .join(', ')
  }
  return String(value)
}

interface SimulatorPageProps {
  onHome: () => void
}

export function SimulatorPage({ onHome }: SimulatorPageProps) {
  const {
    data: algorithms = [],
    error: algorithmsError,
    mutate: retryAlgorithms,
  } = useSWR('algorithms', fetchAlgorithms, { shouldRetryOnError: false })
  const {
    data: health,
    error: healthError,
    mutate: retryHealth,
  } = useSWR('health', checkHealth, { shouldRetryOnError: false })

  const [algorithm, setAlgorithm] = useState<AlgorithmId>('fcfs')
  const [processes, setProcesses] = useState<ProcessInput[]>(() => structuredClone(sampleProcesses))
  const [quantum, setQuantum] = useState(2)
  const [agingEnabled, setAgingEnabled] = useState(false)
  const [agingThreshold, setAgingThreshold] = useState(5)
  const [draftPid, setDraftPid] = useState('P5')
  const [draftArrival, setDraftArrival] = useState('4')
  const [draftBurst, setDraftBurst] = useState('4')
  const [draftPriority, setDraftPriority] = useState('2')
  const [formError, setFormError] = useState('')
  const [requestError, setRequestError] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<SimulationResult | null>(null)
  const [eventIndex, setEventIndex] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [filter, setFilter] = useState('all')
  const eventListRef = useRef<HTMLDivElement | null>(null)

  const apiUnavailable = IS_DEMO_MODE || Boolean(healthError || algorithmsError)
  const activeAlgorithm = algorithms.find((item) => item.id === algorithm)
  const requirements = useMemo(
    () => getValidationRequirements(activeAlgorithm, algorithm),
    [activeAlgorithm, algorithm]
  )
  const events = result?.events ?? emptyEvents

  const replayState = useMemo(
    () => (result ? replayDsaState(result, eventIndex) : null),
    [result, eventIndex]
  )

  const currentEvent: SimulationEvent | null = replayState?.activeEvent ?? null
  const totalTime = result?.summary.total_time ?? 0
  const clock = replayState?.clock ?? 0

  const categoryFilters = useMemo(() => {
    const hasSystem = events.some((event) => event.category === 'system')
    return hasSystem ? [...baseCategoryFilters, 'system'] : baseCategoryFilters
  }, [events])

  const filteredEvents = useMemo(
    () => (filter === 'all' ? events : events.filter((event) => event.category === filter)),
    [events, filter]
  )

  const quantumInvalid = !Number.isInteger(quantum) || quantum < 1
  const thresholdInvalid = agingEnabled && (!Number.isInteger(agingThreshold) || agingThreshold < 1)

  useEffect(() => {
    if (!playing || events.length === 0) return
    const timer = window.setTimeout(() => {
      if (eventIndex >= events.length - 1) setPlaying(false)
      else setEventIndex((current) => current + 1)
    }, Math.max(180, 1000 / speed))
    return () => window.clearTimeout(timer)
  }, [playing, eventIndex, events.length, speed])

  // Keep active event row visible within the event list container without scrolling the page
  useEffect(() => {
    if (!currentEvent || !eventListRef.current) return
    const container = eventListRef.current
    const activeEl = container.querySelector<HTMLElement>(`[data-seq="${currentEvent.sequence}"]`)
    if (!activeEl) return
    const elTop = activeEl.offsetTop
    const elBottom = elTop + activeEl.offsetHeight
    if (elTop < container.scrollTop) {
      container.scrollTop = elTop - 6
    } else if (elBottom > container.scrollTop + container.clientHeight) {
      container.scrollTop = elBottom - container.clientHeight + 6
    }
  }, [currentEvent, filter])

  function retryConnection() {
    void retryHealth()
    void retryAlgorithms()
  }

  function updateProcesses(next: ProcessInput[]) {
    setProcesses(next)
    setResult(null)
    setPlaying(false)
    setEventIndex(-1)
  }

  function addProcess() {
    const pid = draftPid.trim()
    const arrival = Number(draftArrival)
    const burst = Number(draftBurst)
    const priority = Number(draftPriority)
    if (!pid || pid.length > 32) return setFormError('Process ID must contain 1–32 characters.')
    if (processes.some((process) => process.pid.toLowerCase() === pid.toLowerCase()))
      return setFormError('Process IDs must be unique.')
    if (!Number.isInteger(arrival) || arrival < 0)
      return setFormError('Arrival time must be a non-negative integer.')
    if (!Number.isInteger(burst) || burst < 0)
      return setFormError('Burst time must be a non-negative integer.')
    if (requirements.requiresPriority && !Number.isInteger(priority))
      return setFormError('Enter a valid integer priority.')

    const next: ProcessInput = {
      pid,
      arrival_time: arrival,
      burst_time: burst,
      priority: Number.isInteger(priority) ? priority : 1,
    }
    setFormError('')
    updateProcesses([...processes, next])
    const nextNumber = processes.length + 2
    setDraftPid(`P${nextNumber}`)
    setDraftArrival(String(arrival + 1))
    setDraftBurst('4')
    setDraftPriority('2')
  }

  function updateProcess(index: number, key: keyof ProcessInput, value: string) {
    const copy = processes.map((process) => ({ ...process }))
    const process = copy[index]
    if (key === 'pid') process.pid = value
    if (key === 'arrival_time') process.arrival_time = value === '' ? 0 : Number(value)
    if (key === 'burst_time') process.burst_time = value === '' ? 0 : Number(value)
    if (key === 'priority') process.priority = value === '' ? undefined : Number(value)
    updateProcesses(copy)
  }

  function loadSample() {
    updateProcesses(structuredClone(sampleProcesses))
    setAlgorithm('fcfs')
    setQuantum(2)
    setAgingEnabled(false)
    setAgingThreshold(5)
    setFormError('')
    setRequestError('')
  }

  function loadRandom() {
    const next = Array.from({ length: 5 }, (_, index) => ({
      pid: `P${index + 1}`,
      arrival_time: index === 0 ? 0 : Math.floor(Math.random() * 7),
      burst_time: 1 + Math.floor(Math.random() * 9),
      priority: 1 + Math.floor(Math.random() * 5),
    })).sort((a, b) => a.arrival_time - b.arrival_time)
    updateProcesses(next)
    setFormError('')
  }

  function clearAllProcesses() {
    if (processes.length === 0 || window.confirm('Remove all processes from the workload?')) {
      updateProcesses([])
      setFormError('')
      setRequestError('')
    }
  }

  function validateWorkload(): string | null {
    return validateProcesses(processes, requirements, quantum, agingEnabled, agingThreshold)
    /*
    if (!processes.length) return 'Add at least one process before running the simulation.'
    const seen = new Set<string>()
    for (const process of processes) {
      const pid = process.pid.trim()
      if (!pid || pid.length > 32) return 'Process IDs must contain 1–32 characters.'
      if (seen.has(pid.toLowerCase())) return `Duplicate process ID: ${pid}.`
      seen.add(pid.toLowerCase())
      if (!Number.isInteger(process.arrival_time) || process.arrival_time < 0)
        return `${pid}: arrival time must be a non-negative integer.`
      if (!Number.isInteger(process.burst_time) || process.burst_time < 0)
        return `${pid}: burst time must be a non-negative integer.`
      if (algorithm === 'priority' && !Number.isInteger(process.priority))
        return `${pid}: priority is required for Priority Scheduling.`
    }
    if (algorithm === 'round_robin' && quantumInvalid)
      return 'Time quantum must be an integer of at least 1.'
    if (algorithm === 'priority' && thresholdInvalid)
      return 'Aging threshold must be an integer of at least 1.'
    return null */
  }

  async function runSimulation() {
    const validation = validateWorkload()
    if (validation) {
      setRequestError(validation)
      return
    }
    setLoading(true)
    setPlaying(false)
    setRequestError('')
    try {
      const options = buildSimulationOptions(
        algorithm,
        processes,
        quantum,
        agingEnabled,
        agingThreshold,
        requirements
      )
      const nextResult = await simulate(options)
      setResult(nextResult)
      setEventIndex(nextResult.events.length ? 0 : -1)
      setFilter('all')
    } catch (error) {
      setRequestError(
        error instanceof Error
          ? error.message
          : 'Simulation request failed. Check your API connection and try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  function step(direction: -1 | 1) {
    setPlaying(false)
    setEventIndex((current) =>
      Math.max(0, Math.min(events.length - 1, current < 0 ? 0 : current + direction))
    )
  }

  function seekToSequence(sequence: number) {
    const targetIdx = events.findIndex((item) => item.sequence === sequence)
    if (targetIdx >= 0) {
      setPlaying(false)
      setEventIndex(targetIdx)
    }
  }

  function resetPlayback() {
    setPlaying(false)
    setEventIndex(-1)
  }

  const colorsByPid = useMemo(
    () =>
      new Map(
        processes.map((process, index) => [
          process.pid.trim() || process.pid,
          processColors[index % processColors.length],
        ])
      ),
    [processes]
  )
  const showPriority = requirements.requiresPriority
  const showQuantum = requirements.requiresTimeQuantum
  const timeScale =
    totalTime > 0
      ? totalTime
      : Math.max(1, ...processes.map((process) => process.arrival_time + process.burst_time))

  const activeGanttSegment = useMemo(() => {
    if (!result || !replayState) return null
    if (replayState.cpuStatus === 'idle') {
      return result.gantt.find(
        (segment) => segment.pid === 'IDLE' && segment.start <= clock && segment.end > clock
      ) ?? null
    }
    if (!replayState.runningPid) return null
    return (
      result.gantt.find(
        (segment) =>
          segment.pid === replayState.runningPid &&
          segment.start <= clock &&
          segment.end >= clock
      ) ?? null
    )
  }, [result, replayState, clock])

  const cpuIndicatorText = !replayState
    ? 'Ready'
    : replayState.cpuStatus === 'running' && replayState.runningPid
      ? `Running ${replayState.runningPid}${replayState.runningRemaining !== null ? ` (rem ${replayState.runningRemaining})` : ''}`
      : replayState.cpuStatus === 'idle'
        ? 'CPU Idle'
        : replayState.cpuStatus === 'complete'
          ? 'Complete'
          : 'Initial'

  const playheadPercent = totalTime > 0 ? Math.min(100, (clock / totalTime) * 100) : 0

  return (
    <div className="simulator-shell">
      <header className="sim-topbar">
        <div className="sim-brand-row">
          <div className="sim-logo">
            <Cpu />
          </div>
          <div>
            <div className="sim-brand-title">
              OS Scheduler <Badge className="metric-pill">v2.0</Badge>
            </div>
            <div className="sim-brand-subtitle">
              Interactive CPU scheduling &amp; DSA visualization
            </div>
          </div>
        </div>
        <div className="sim-top-actions">
          {apiUnavailable ? (
            <Badge className="offline-badge">
              <WifiOff /> API unreachable
            </Badge>
          ) : health?.status === 'ok' ? (
            <Badge className="live-badge">
              <span className="live-dot" /> Live API{health.version ? ` v${health.version}` : ''}
            </Badge>
          ) : null}
          <Button variant="outline" className="back-button" onClick={onHome}>
            <ArrowLeft /> <span>Home</span>
          </Button>
        </div>
      </header>

      <main className="sim-main">
        {apiUnavailable && (
          <div className="connection-banner" role="alert">
            <WifiOff />
            <div>
              <strong>Could not connect to the FastAPI backend.</strong>{' '}
              <span>{(healthError ?? algorithmsError)?.message}</span>
            </div>
            <Button variant="outline" className="quiet-button" onClick={retryConnection}>
              <RefreshCw /> Retry
            </Button>
          </div>
        )}

        <div className="sim-workspace">
          <aside className="sim-panel algorithm-panel">
            <h2 className="panel-heading">Algorithm Selection</h2>
            <p className="panel-subtitle">Choose and configure a scheduling algorithm.</p>
            <div className="algorithm-list" role="tablist" aria-label="Scheduling algorithms">
              {algorithms.map((item) => {
                const id = item.id
                return (
                <button
                  key={id}
                  role="tab"
                  aria-selected={algorithm === id}
                  className={`algorithm-option ${algorithm === id ? 'selected' : ''}`}
                  onClick={() => {
                    setAlgorithm(id)
                    setResult(null)
                    setPlaying(false)
                    setEventIndex(-1)
                    setRequestError('')
                  }}
                >
                  <strong>
                    <span>{item.name || algorithmNames[id] || id}</span>
                    {id === 'fcfs' ? (
                      <span className="algo-tag">Simple</span>
                    ) : id === 'srtf' || id === 'round_robin' ? (
                      <span className="algo-tag">Preemptive</span>
                    ) : null}
                  </strong>
                  <p>{item.description || descriptions[id] || 'Backend-provided scheduling algorithm.'}</p>
                </button>
                )
              })}
            </div>

            <div className="config-divider" />

            {showQuantum && (
              <div className="config-block">
                <div className="config-row">
                  <div>
                    <div className="config-label">Time quantum</div>
                    <div className="config-help">CPU slice per process</div>
                  </div>
                  <input
                    className={`small-input ${quantumInvalid ? 'input-invalid' : ''}`}
                    aria-label="Time quantum"
                    type="number"
                    min="1"
                    step="1"
                    value={quantum}
                    onChange={(event) => setQuantum(Number(event.target.value))}
                  />
                </div>
                {quantumInvalid && (
                  <p className="form-error" role="alert">
                    Time quantum must be an integer ≥ 1.
                  </p>
                )}
                <p className="config-edu-note">
                  Smaller quantum improves response time but increases context switches; larger
                  quantum behaves closer to FCFS.
                </p>
              </div>
            )}

            {showPriority && algorithm === 'priority' && (
              <div className="priority-config">
                <div className="config-row">
                  <div>
                    <div className="config-label">Priority aging</div>
                    <div className="config-help">Lower number = higher priority</div>
                  </div>
                  <button
                    className={`switch ${agingEnabled ? 'on' : ''}`}
                    type="button"
                    role="switch"
                    aria-checked={agingEnabled}
                    aria-label="Toggle priority aging"
                    onClick={() => setAgingEnabled(!agingEnabled)}
                  >
                    <span />
                  </button>
                </div>
                {agingEnabled && (
                  <>
                    <div className="config-row threshold-row">
                      <div className="config-label">Aging threshold</div>
                      <input
                        className={`small-input ${thresholdInvalid ? 'input-invalid' : ''}`}
                        aria-label="Aging threshold"
                        type="number"
                        min="1"
                        step="1"
                        value={agingThreshold}
                        onChange={(event) => setAgingThreshold(Number(event.target.value))}
                      />
                    </div>
                    {thresholdInvalid && (
                      <p className="form-error" role="alert">
                        Aging threshold must be an integer ≥ 1.
                      </p>
                    )}
                  </>
                )}
                <p className="config-edu-note">
                  Non-preemptive priority. Aging prevents starvation by lowering effective priority
                  by 1 every <code>threshold</code> units waited (
                  <code>priority − floor(wait / threshold)</code>).
                </p>
              </div>
            )}

            {apiUnavailable ? (
              <div className="health-status error">
                <span className="health-dot offline" /> Backend unreachable
              </div>
            ) : health ? (
              <div className="health-status">
                <span className={`health-dot ${health.status === 'ok' ? 'healthy' : ''}`} />
                API {health.status === 'ok' ? 'connected' : health.status}
              </div>
            ) : null}
          </aside>

          <section className="sim-panel process-pane" aria-labelledby="process-heading">
            <div className="pane-header">
              <div>
                <h1 className="panel-heading" id="process-heading">
                  Process Management
                </h1>
                <p className="muted-copy">
                  Add, edit, or remove processes from the scheduling workload
                </p>
              </div>
              <div className="pane-actions">
                <Button
                  className="quiet-button"
                  variant="outline"
                  onClick={loadSample}
                >
                  <Download /> Load Sample
                </Button>
                <Button
                  className="quiet-button"
                  variant="outline"
                  onClick={loadRandom}
                >
                  <WandSparkles /> Random
                </Button>
                <Button className="quiet-button" variant="outline" onClick={clearAllProcesses}>
                  <Trash2 /> Clear All
                </Button>
              </div>
            </div>

            {(
              <div className="process-form">
                <h2 className="process-form-heading">Add New Process</h2>
                <div className={`process-form-grid ${showPriority ? 'priority-fields' : ''}`}>
                  <div>
                    <label className="field-label" htmlFor="new-pid">
                      Process ID
                    </label>
                    <input
                      id="new-pid"
                      className="process-input"
                      value={draftPid}
                      maxLength={32}
                      onChange={(event) => setDraftPid(event.target.value)}
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="new-arrival">
                      Arrival Time
                    </label>
                    <input
                      id="new-arrival"
                      className="process-input"
                      type="number"
                      min="0"
                      step="1"
                      value={draftArrival}
                      onChange={(event) => setDraftArrival(event.target.value)}
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="new-burst">
                      Burst Time
                    </label>
                    <input
                      id="new-burst"
                      className="process-input"
                      type="number"
                      min="0"
                      step="1"
                      value={draftBurst}
                      onChange={(event) => setDraftBurst(event.target.value)}
                    />
                  </div>
                  {showPriority && (
                    <div>
                      <label className="field-label" htmlFor="new-priority">
                        Priority
                      </label>
                      <input
                        id="new-priority"
                        className="process-input"
                        type="number"
                        step="1"
                        value={draftPriority}
                        onChange={(event) => setDraftPriority(event.target.value)}
                      />
                    </div>
                  )}
                  <Button className="action-button add-process" onClick={addProcess}>
                    <ListPlus /> Add Process
                  </Button>
                </div>
                {formError && (
                  <p className="form-error" role="alert">
                    {formError}
                  </p>
                )}
              </div>
            )}

            <div className="section-label-row">
              <strong>Current Processes ({processes.length})</strong>
              <span>
                {showPriority
                  ? 'Lower priority number runs first'
                  : `${processes.filter((process) => process.burst_time > 0).length} with CPU burst`}
              </span>
            </div>

            <div className="table-scroll">
              <table className="process-table">
                <thead>
                  <tr>
                    <th>Process ID</th>
                    <th>Arrival Time</th>
                    <th>Burst Time</th>
                    {showPriority && <th>Priority</th>}
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {processes.length ? (
                    processes.map((process, index) => (
                      <tr key={index}>
                        <td>
                          <span className="pid-chip">
                            <i
                              className="process-color"
                              style={{ background: processColors[index % processColors.length] }}
                            />
                            <input
                              className="inline-edit inline-pid"
                              aria-label={`Process ${index + 1} ID`}
                              maxLength={32}
                              value={process.pid}
                              onChange={(event) => updateProcess(index, 'pid', event.target.value)}
                            />
                          </span>
                        </td>
                        <td>
                          <input
                              className="inline-edit"
                              aria-label={`${process.pid} arrival time`}
                              type="number"
                              min="0"
                              step="1"
                              value={process.arrival_time}
                              onChange={(event) =>
                                updateProcess(index, 'arrival_time', event.target.value)
                              }
                            />
                        </td>
                        <td>
                          <input
                              className="inline-edit"
                              aria-label={`${process.pid} burst time`}
                              type="number"
                              min="0"
                              step="1"
                              value={process.burst_time}
                              onChange={(event) =>
                                updateProcess(index, 'burst_time', event.target.value)
                              }
                            />
                        </td>
                        {showPriority && (
                          <td>
                            <input
                                className="inline-edit"
                                aria-label={`${process.pid} priority`}
                                type="number"
                                step="1"
                                value={process.priority ?? ''}
                                onChange={(event) =>
                                  updateProcess(index, 'priority', event.target.value)
                                }
                              />
                          </td>
                        )}
                        <td>
                          <button
                              type="button"
                              className="row-action"
                              aria-label={`Remove ${process.pid}`}
                              title={`Remove ${process.pid}`}
                              onClick={() =>
                                updateProcesses(
                                  processes.filter((_, rowIndex) => rowIndex !== index)
                                )
                              }
                            >
                              <Trash2 />
                            </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="table-empty" colSpan={showPriority ? 5 : 4}>
                        No processes yet. Add a process to begin.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {requestError && (
              <div className="error-alert" role="alert">
                {requestError}
              </div>
            )}

            <div className="run-row">
              <span>
                {activeAlgorithm?.name ?? algorithmNames[algorithm]}
                {apiUnavailable ? ' · backend unavailable' : ''}
              </span>
              <Button
                className="action-button run-button"
                onClick={runSimulation}
                disabled={loading || !processes.length}
              >
                {loading ? (
                  'Running…'
                ) : (
                  <>
                    <Play fill="currentColor" /> Run Simulation
                  </>
                )}
              </Button>
            </div>
          </section>
        </div>

        {/* Gantt Chart + Unified Playback */}
        <section className="sim-panel gantt-card" aria-labelledby="gantt-heading">
          <div className="card-heading-row">
            <div>
              <h2 className="panel-heading" id="gantt-heading">
                Gantt Chart Visualization
              </h2>
              <p className="muted-copy">
                {result
                  ? `${result.algorithm.name} execution timeline`
                  : 'Run a simulation to see the CPU execution timeline'}
              </p>
            </div>
            <div className="gantt-tools">
              {replayState && (
                <span className={`cpu-state-pill status-${replayState.cpuStatus}`}>
                  <Cpu /> {cpuIndicatorText}
                </span>
              )}
              <span className="metric-pill">
                {result ? `${Math.round((clock / Math.max(1, totalTime)) * 100)}%` : 'Ready'}
              </span>
            </div>
          </div>

          {result && (
            <div className="gantt-legend" aria-label="Process legend">
              {processes.map((process, index) => (
                <span className="legend-item" key={`${process.pid}-${index}`}>
                  <i
                    className="legend-swatch"
                    style={{ background: processColors[index % processColors.length] }}
                  />
                  {process.pid}
                  <span>
                    ({process.burst_time} CPU, arr {process.arrival_time})
                  </span>
                </span>
              ))}
              {result.gantt.some((segment) => segment.pid === 'IDLE') && (
                <span className="legend-item">
                  <i className="legend-swatch idle-swatch" />
                  IDLE <span>(CPU not in use)</span>
                </span>
              )}
            </div>
          )}

          <div className="gantt-scroll">
            {result ? (
              result.gantt.length > 0 ? (
                <div
                  className="gantt-board"
                  style={{ minWidth: `${Math.max(600, timeScale * 31 + 80)}px` }}
                >
                  <div className="time-ruler">
                    {Array.from(
                      {
                        length:
                          Math.min(
                            13,
                            Math.ceil(timeScale / Math.max(1, Math.ceil(timeScale / 12))) + 1
                          ),
                      },
                      (_, index) => {
                        const steps = Math.max(
                          1,
                          Math.min(
                            12,
                            Math.ceil(timeScale / Math.max(1, Math.ceil(timeScale / 12)))
                          )
                        )
                        const tick = Math.round((index * timeScale) / steps)
                        return (
                          <span
                            className="time-tick"
                            style={{
                              left: `calc(${(tick / Math.max(1, timeScale)) * 100}% + ${65 * (1 - tick / Math.max(1, timeScale))}px)`,
                            }}
                            key={`${tick}-${index}`}
                          >
                            {tick}
                          </span>
                        )
                      }
                    )}
                  </div>

                  <div className="gantt-lane">
                    <div className="gantt-lane-label">CPU</div>
                    <div className="gantt-track">
                      {/* Ghost full-schedule outlines */}
                      {result.gantt.map((segment, index) => {
                        const left = (segment.start / timeScale) * 100
                        const width = (segment.duration / timeScale) * 100
                        const color =
                          segment.pid === 'IDLE'
                            ? undefined
                            : (colorsByPid.get(segment.pid) ??
                              processColors[index % processColors.length])
                        return (
                          <div
                            key={`ghost-${segment.pid}-${segment.start}-${index}`}
                            className={`gantt-segment ghost ${segment.pid === 'IDLE' ? 'idle' : ''}`}
                            style={{ left: `${left}%`, width: `${width}%`, backgroundColor: color }}
                            title={`${segment.pid}: ${segment.start}–${segment.end} (duration ${segment.duration})`}
                          >
                            <span>{width > 7 ? segment.pid : ''}</span>
                          </div>
                        )
                      })}

                      {/* Active progress segments up to current clock */}
                      {result.gantt.map((segment, index) => {
                        const visibleEnd = Math.min(segment.end, clock)
                        const visibleWidth = Math.max(0, visibleEnd - segment.start)
                        if (visibleWidth <= 0) return null
                        const left = (segment.start / timeScale) * 100
                        const width = (visibleWidth / timeScale) * 100
                        const color =
                          segment.pid === 'IDLE'
                            ? undefined
                            : (colorsByPid.get(segment.pid) ??
                              processColors[index % processColors.length])
                        const isCurrent = activeGanttSegment === segment
                        return (
                          <div
                            key={`${segment.pid}-${segment.start}-${index}`}
                            className={`gantt-segment ${segment.pid === 'IDLE' ? 'idle' : ''} ${isCurrent ? 'current' : ''}`}
                            style={{ left: `${left}%`, width: `${width}%`, backgroundColor: color }}
                            title={`${segment.pid}: ${segment.start}–${segment.end} (duration ${segment.duration})`}
                          >
                            <span>{width > 7 ? segment.pid : ''}</span>
                          </div>
                        )
                      })}

                      {/* Synchronized playhead line */}
                      <div
                        className="gantt-playhead"
                        style={{ left: `${playheadPercent}%` }}
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  <div className="gantt-axis">
                    <span style={{ left: '65px' }}>0</span>
                    {Array.from(
                      new Set(
                        result.gantt
                          .flatMap((segment) => [segment.start, segment.end])
                          .filter((time) => time > 0 && time < timeScale)
                      )
                    )
                      .sort((a, b) => a - b)
                      .map((time) => (
                        <span
                          key={time}
                          style={{
                            left: `calc(${(time / timeScale) * 100}% + ${65 * (1 - time / timeScale)}px)`,
                          }}
                        >
                          {time}
                        </span>
                      ))}
                    <span style={{ left: '100%' }}>{timeScale}</span>
                  </div>
                </div>
              ) : (
                <div className="gantt-empty">
                  <div>
                    <Clock3 />
                    <p>No CPU execution segments (all processes have zero burst time).</p>
                  </div>
                </div>
              )
            ) : (
              <div className="gantt-empty">
                <div>
                  <BarChart3 />
                  <p>Your timeline will appear here after the simulation runs.</p>
                </div>
              </div>
            )}
          </div>

          {result && (
            <div className="playback-row">
              <div className="playback-buttons">
                <button
                  className="playback-button"
                  aria-label="Reset playback"
                  title="Reset to initial state (t = 0)"
                  onClick={resetPlayback}
                >
                  <RotateCcw />
                </button>
                <button
                  className="playback-button"
                  aria-label="Previous event"
                  title="Step backward one event"
                  onClick={() => step(-1)}
                  disabled={!events.length || eventIndex <= 0}
                >
                  <SkipBack />
                </button>
                <button
                  className="playback-button primary"
                  aria-label={playing ? 'Pause playback' : 'Start playback'}
                  title={playing ? 'Pause playback' : 'Play event sequence'}
                  onClick={() => {
                    if (!playing && eventIndex >= events.length - 1) setEventIndex(0)
                    setPlaying(!playing)
                  }}
                >
                  {playing ? <CirclePause /> : <CirclePlay />}
                </button>
                <button
                  className="playback-button"
                  aria-label="Next event"
                  title="Step forward one event"
                  onClick={() => step(1)}
                  disabled={!events.length || eventIndex >= events.length - 1}
                >
                  <SkipForward />
                </button>
                <span className="playback-clock">t = {clock}</span>
              </div>
              <label className="playback-speed">
                Speed{' '}
                <input
                  type="range"
                  min="0.5"
                  max="3"
                  step="0.5"
                  value={speed}
                  onChange={(event) => setSpeed(Number(event.target.value))}
                />
                <span>{speed}×</span>
              </label>
              <div className="playback-clock">
                Event {Math.max(0, eventIndex + 1)} / {events.length}
              </div>
            </div>
          )}
        </section>

        {/* Interactive DSA Visualization */}
        <DsaVisualizer
          replayState={replayState}
          colorsByPid={colorsByPid}
          isDemoMode={IS_DEMO_MODE}
        />

        {/* Execution Event Log */}
        <section className="sim-panel events-card" aria-labelledby="events-heading">
          <div className="card-heading-row">
            <div>
              <h2 className="panel-heading" id="events-heading">
                Execution Event Log
              </h2>
              <p className="muted-copy">
                Click any event to jump playback — filtering never breaks synchronization
              </p>
            </div>
            <Badge className="metric-pill">
              {filteredEvents.length === events.length
                ? `${events.length} events`
                : `${filteredEvents.length} / ${events.length} shown`}
            </Badge>
          </div>

          <div className="event-filter" aria-label="Filter events">
            {categoryFilters.map((category) => (
              <button
                key={category}
                className={`filter-pill ${filter === category ? 'active' : ''}`}
                onClick={() => setFilter(category)}
              >
                {category === 'all' ? 'All events' : category.replace('_', ' ')}
              </button>
            ))}
          </div>

          <div className="event-list" ref={eventListRef}>
            {filteredEvents.length ? (
              filteredEvents.map((event) => {
                const isActive = eventIndex >= 0 && event.sequence === currentEvent?.sequence
                const detailsEntries = event.details ? Object.entries(event.details) : []
                return (
                  <button
                    type="button"
                    key={`${event.sequence}-${event.time}-${event.type}`}
                    data-seq={event.sequence}
                    className={`event-row ${isActive ? 'active' : ''}`}
                    onClick={() => seekToSequence(event.sequence)}
                  >
                    <span className="event-seq">#{event.sequence}</span>
                    <span className="event-time">t={event.time}</span>
                    <span className="event-category">{event.category.replace('_', ' ')}</span>
                    <span className="event-type-badge">{event.type}</span>
                    <span className="event-desc">
                      {event.pid && <strong>{event.pid} · </strong>}
                      {event.description}
                      {isActive && detailsEntries.length > 0 && (
                        <span className="event-details-grid">
                          {detailsEntries.map(([key, value]) => (
                            <span key={key} className="event-detail-chip">
                              <em>{key}:</em> {formatDetailValue(value)}
                            </span>
                          ))}
                        </span>
                      )}
                    </span>
                  </button>
                )
              })
            ) : (
              <div className="event-empty">
                {result
                  ? 'No events in this category.'
                  : 'Event history will appear after you run a simulation.'}
              </div>
            )}
          </div>
        </section>

        {/* Educational Learning & Complexity Panel */}
        <AlgorithmLearningPanel algorithmId={algorithm} />

        {/* Results Table & Performance Dashboard */}
        {result && (
          <>
            <section className="sim-panel results-card" aria-labelledby="results-heading">
              <div className="card-heading-row">
                <div>
                  <h2 className="panel-heading" id="results-heading">
                    Process Results
                  </h2>
                  <p className="muted-copy">Completion and response metrics for each process</p>
                </div>
                <Button
                  className="quiet-button"
                  variant="outline"
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(result, null, 2)], {
                      type: 'application/json',
                    })
                    const link = document.createElement('a')
                    link.href = URL.createObjectURL(blob)
                    link.download = `cpu-scheduler-${result.algorithm.id}-results.json`
                    link.click()
                    URL.revokeObjectURL(link.href)
                  }}
                >
                  <Download /> Export
                </Button>
              </div>
              <div className="table-scroll">
                <table className="process-table results-table">
                  <thead>
                    <tr>
                      <th>Process</th>
                      <th>Arrival</th>
                      <th>Burst</th>
                      <th>Priority</th>
                      <th>Start</th>
                      <th>Completion</th>
                      <th>Turnaround</th>
                      <th>Waiting</th>
                      <th>Response</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.processes.map((process, index) => (
                      <tr key={process.pid}>
                        <td>
                          <span className="pid-chip">
                            <i
                              className="process-color"
                              style={{
                                background:
                                  colorsByPid.get(process.pid) ??
                                  processColors[index % processColors.length],
                              }}
                            />
                            {process.pid}
                          </span>
                        </td>
                        <td>{process.arrival_time}</td>
                        <td>{process.burst_time}</td>
                        <td>{process.priority ?? '—'}</td>
                        <td>{process.start_time}</td>
                        <td>{process.completion_time}</td>
                        <td>{process.turnaround_time}</td>
                        <td>{process.waiting_time}</td>
                        <td>{process.response_time}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="result-summary">
                <span>
                  <Clock3 /> Total time <strong>{result.summary.total_time}</strong>
                </span>
                <span>
                  <Activity /> Idle time <strong>{result.total_idle_time}</strong>
                </span>
                <span>
                  <Cpu /> Context switches <strong>{result.summary.context_switches}</strong>
                </span>
              </div>
            </section>

            <Dashboard
              result={result}
              colorsByPid={colorsByPid}
              defaultQuantum={quantum}
              defaultAging={{ enabled: agingEnabled, threshold: agingThreshold }}
              options={{
                algorithm,
                processes: processes.map((process) => ({ ...process, pid: process.pid.trim() })),
                ...(algorithm === 'round_robin' ? { time_quantum: quantum } : {}),
                ...(algorithm === 'priority'
                  ? { aging: { enabled: agingEnabled, threshold: agingThreshold } }
                  : {}),
              }}
            />
          </>
        )}
      </main>
    </div>
  )
}
