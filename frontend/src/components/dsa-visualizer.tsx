import { Cpu, Layers } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { CircularQueueView } from '@/components/visualizers/circular-queue-view'
import { FifoQueueView } from '@/components/visualizers/fifo-queue-view'
import { MinHeapView } from '@/components/visualizers/min-heap-view'
import { getStructureTitle } from '@/lib/dsa-replay'
import type { DsaReplayState } from '@/lib/types'

interface DsaVisualizerProps {
  replayState: DsaReplayState | null
  colorsByPid: Map<string, string>
  isDemoMode: boolean
}

export function DsaVisualizer({ replayState, colorsByPid, isDemoMode }: DsaVisualizerProps) {
  const structureTitle = replayState ? getStructureTitle(replayState.structure) : 'Data Structure'
  const cpuLabel = !replayState
    ? 'Ready'
    : replayState.cpuStatus === 'running' && replayState.runningPid
      ? `Running ${replayState.runningPid}${replayState.runningRemaining !== null ? ` (rem ${replayState.runningRemaining})` : ''}`
      : replayState.cpuStatus === 'idle'
        ? 'CPU Idle'
        : replayState.cpuStatus === 'complete'
          ? 'Complete'
          : 'Initial (t = 0)'

  return (
    <section className="sim-panel dsa-card" aria-labelledby="dsa-heading">
      <div className="card-heading-row dsa-header-row">
        <div>
          <h2 className="panel-heading dsa-title" id="dsa-heading">
            <Layers className="dsa-heading-icon" />
            Live DSA Visualization
            {replayState && <Badge className="metric-pill">{structureTitle}</Badge>}
            {isDemoMode && <Badge className="demo-badge">Demo data</Badge>}
          </h2>
          <p className="muted-copy">
            {replayState
              ? replayState.operationSummary
              : 'Run a simulation to step through the scheduler’s actual ready queue or binary min-heap.'}
          </p>
        </div>

        {replayState && (
          <div className="dsa-status-chips">
            <span className="playback-clock">t = {replayState.clock}</span>
            <span className={`cpu-state-pill status-${replayState.cpuStatus}`}>
              <Cpu /> {cpuLabel}
            </span>
          </div>
        )}
      </div>

      {!replayState ? (
        <div className="dsa-placeholder">
          <Layers />
          <p>Queue and heap operations will appear here synchronized with the backend event stream.</p>
        </div>
      ) : replayState.zeroBurstOnly ? (
        <div className="dsa-placeholder">
          <Cpu />
          <p>
            All processes have zero CPU burst time, so they complete immediately at their arrival
            times without entering the {structureTitle.toLowerCase()}.
          </p>
        </div>
      ) : replayState.structure === 'fifo_queue' ? (
        <FifoQueueView replayState={replayState} colorsByPid={colorsByPid} />
      ) : replayState.structure === 'circular_queue' ? (
        <CircularQueueView replayState={replayState} colorsByPid={colorsByPid} />
      ) : (
        <MinHeapView replayState={replayState} colorsByPid={colorsByPid} />
      )}
    </section>
  )
}
