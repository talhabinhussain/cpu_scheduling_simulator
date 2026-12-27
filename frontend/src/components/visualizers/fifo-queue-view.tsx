import { ArrowLeft, ArrowRight } from 'lucide-react'
import type { DsaReplayState } from '@/lib/types'

interface FifoQueueViewProps {
  replayState: DsaReplayState
  colorsByPid: Map<string, string>
}

export function FifoQueueView({ replayState, colorsByPid }: FifoQueueViewProps) {
  const fifo = replayState.fifo
  if (!fifo) return null

  const { items, size, lastEnqueuedPid, lastDequeuedPid, lastOperation } = fifo

  return (
    <div className="dsa-view fifo-view">
      <div className="dsa-op-strip">
        <div className="dsa-stat-pill">
          <span>Size</span>
          <strong>{size}</strong>
        </div>
        <div className="dsa-stat-pill">
          <span>Front</span>
          <strong>{items[0] ?? '—'}</strong>
        </div>
        <div className="dsa-stat-pill">
          <span>Rear</span>
          <strong>{items[items.length - 1] ?? '—'}</strong>
        </div>
        {lastOperation === 'enqueue' && lastEnqueuedPid && (
          <span className="dsa-action-chip enqueue">
            <ArrowLeft /> Enqueued {lastEnqueuedPid} at rear
          </span>
        )}
        {lastOperation === 'dequeue' && lastDequeuedPid && (
          <span className="dsa-action-chip dequeue">
            <ArrowRight /> Dequeued {lastDequeuedPid} from front
          </span>
        )}
      </div>

      <div className="fifo-lane-scroll">
        <div className="fifo-lane" aria-label="FIFO Ready Queue">
          <div className="fifo-direction-label">
            <span>DEQUEUE</span>
            <ArrowLeft />
            <small>Front out</small>
          </div>

          <div className="fifo-track">
            {items.length > 0 ? (
              items.map((pid, idx) => {
                const isFront = idx === 0
                const isRear = idx === items.length - 1
                const isNew = lastOperation === 'enqueue' && pid === lastEnqueuedPid && isRear
                const pState = replayState.processStates[pid]
                const color = colorsByPid.get(pid) ?? '#3b82f6'

                return (
                  <div
                    key={`${pid}-${idx}`}
                    className={`fifo-slot ${isFront ? 'is-front' : ''} ${isRear ? 'is-rear' : ''} ${isNew ? 'is-highlight-insert' : ''}`}
                    title={`${pid} · Arrival ${pState?.arrivalTime ?? '?'} · Burst ${pState?.burstTime ?? '?'} · Queue position ${idx}`}
                  >
                    <div className="fifo-pointers">
                      {isFront && <span className="ptr-badge ptr-front">FRONT</span>}
                      {isRear && <span className="ptr-badge ptr-rear">REAR</span>}
                    </div>
                    <div className="fifo-slot-body" style={{ borderColor: color }}>
                      <span className="fifo-slot-index">[{idx}]</span>
                      <div className="fifo-slot-pid">
                        <i className="process-color" style={{ background: color }} />
                        <strong>{pid}</strong>
                      </div>
                      <div className="fifo-slot-meta">
                        <span>arr {pState?.arrivalTime ?? '?'}</span>
                        <span>burst {pState?.burstTime ?? '?'}</span>
                      </div>
                    </div>
                  </div>
                )
              })
            ) : (
              <div className="dsa-empty-slot">
                {lastDequeuedPid
                  ? `Queue empty (last dequeued: ${lastDequeuedPid})`
                  : 'FIFO queue is empty'}
              </div>
            )}
          </div>

          <div className="fifo-direction-label">
            <span>ENQUEUE</span>
            <ArrowLeft />
            <small>Rear in</small>
          </div>
        </div>
      </div>

      <p className="dsa-caption">
        First-In, First-Out order: newly admitted processes join at <strong>REAR</strong> and dispatch
        strictly from <strong>FRONT</strong>.
      </p>
    </div>
  )
}
