import { RefreshCw, RotateCw } from 'lucide-react'
import type { DsaReplayState } from '@/lib/types'

interface CircularQueueViewProps {
  replayState: DsaReplayState
  colorsByPid: Map<string, string>
}

export function CircularQueueView({ replayState, colorsByPid }: CircularQueueViewProps) {
  const circular = replayState.circular
  if (!circular) return null

  const {
    capacity,
    slots,
    front,
    rear,
    size,
    lastEnqueuedPid,
    lastDequeuedPid,
    quantumExpiredPid,
    timeQuantum,
    lastWrapped,
    lastOperation,
  } = circular

  const svgSize = 310
  const cx = svgSize / 2
  const cy = svgSize / 2
  const ringRadius = capacity <= 2 ? 96 : capacity <= 6 ? 104 : 112
  const nodeRadius = capacity <= 6 ? 27 : capacity <= 10 ? 22 : 18
  const pointerRadius = ringRadius + nodeRadius + 16

  const slotPosition = (index: number, radius: number) => {
    const angle = (index / capacity) * Math.PI * 2 - Math.PI / 2
    return {
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    }
  }

  const runningPid = replayState.runningPid
  const runningColor = runningPid ? (colorsByPid.get(runningPid) ?? '#3b82f6') : undefined
  const runningRem = replayState.runningRemaining

  return (
    <div className="dsa-view circular-view">
      <div className="dsa-op-strip">
        <div className="dsa-stat-pill">
          <span>Size / Cap</span>
          <strong>
            {size} / {capacity}
          </strong>
        </div>
        <div className="dsa-stat-pill">
          <span>front</span>
          <strong className="accent-cyan">{front}</strong>
        </div>
        <div className="dsa-stat-pill">
          <span>rear</span>
          <strong className="accent-purple">{rear}</strong>
        </div>
        {timeQuantum !== null && (
          <div className="dsa-stat-pill">
            <span>Quantum q</span>
            <strong>{timeQuantum}</strong>
          </div>
        )}
        {lastWrapped && (
          <span className="dsa-action-chip wrap">
            <RotateCw /> Modulo wrap → index 0
          </span>
        )}
        {lastOperation === 'dequeue' && lastDequeuedPid && (
          <span className="dsa-action-chip dequeue">Dequeued {lastDequeuedPid} from [{(front - 1 + capacity) % capacity}]</span>
        )}
        {lastOperation === 'enqueue' && lastEnqueuedPid && (
          <span className="dsa-action-chip enqueue">Enqueued {lastEnqueuedPid} at [{(rear - 1 + capacity) % capacity}]</span>
        )}
      </div>

      {quantumExpiredPid && (
        <div className="dsa-callout callout-amber" role="status">
          <RefreshCw />
          <div>
            <strong>Time quantum expired:</strong> {quantumExpiredPid} still has{' '}
            <strong>{replayState.processStates[quantumExpiredPid]?.remainingTime ?? '?'}</strong> unit(s)
            remaining — re-queued at rear after newly arrived processes.
          </div>
        </div>
      )}

      <div className="circular-layout">
        <div className="circular-svg-wrap">
          <svg
            viewBox={`0 0 ${svgSize} ${svgSize}`}
            className="circular-svg"
            role="img"
            aria-label={`Circular queue with capacity ${capacity}, size ${size}, front ${front}, rear ${rear}`}
          >
            <circle
              cx={cx}
              cy={cy}
              r={ringRadius}
              fill="none"
              stroke="rgba(171,190,220,0.16)"
              strokeWidth="2"
              strokeDasharray="6 6"
            />

            {/* Center CPU hub */}
            <circle
              cx={cx}
              cy={cy}
              r={52}
              fill="rgba(17,23,35,0.95)"
              stroke={runningColor ?? 'rgba(220,232,255,0.15)'}
              strokeWidth={runningPid ? 2.5 : 1.5}
            />
            <text x={cx} y={cy - 14} textAnchor="middle" className="ring-hub-label">
              {runningPid ? 'RUNNING' : replayState.cpuStatus === 'idle' ? 'CPU IDLE' : replayState.cpuStatus === 'complete' ? 'DONE' : 'CPU READY'}
            </text>
            <text x={cx} y={cy + 6} textAnchor="middle" className="ring-hub-pid" fill={runningColor ?? '#dce5f5'}>
              {runningPid ?? '—'}
            </text>
            <text x={cx} y={cy + 22} textAnchor="middle" className="ring-hub-meta">
              {runningPid && runningRem !== null
                ? `rem: ${runningRem}`
                : timeQuantum !== null
                  ? `q = ${timeQuantum}`
                  : `t = ${replayState.clock}`}
            </text>

            {/* Circular slots */}
            {slots.map((pid, idx) => {
              const pos = slotPosition(idx, ringRadius)
              const pPos = slotPosition(idx, pointerRadius)
              const isFront = idx === front
              const isRear = idx === rear
              const isActiveWrite = (lastOperation === 'enqueue' || lastOperation === 'requeue') && idx === (rear - 1 + capacity) % capacity
              const isActiveRead = lastOperation === 'dequeue' && idx === (front - 1 + capacity) % capacity
              const pState = pid ? replayState.processStates[pid] : undefined
              const color = pid ? (colorsByPid.get(pid) ?? '#3b82f6') : 'rgba(220,232,255,0.18)'

              const pointerText = isFront && isRear ? 'F/R' : isFront ? 'F' : isRear ? 'R' : null
              const pointerFill = isFront && isRear ? '#a78bfa' : isFront ? '#22d3ee' : '#c084fc'

              return (
                <g key={idx}>
                  <title>
                    {pid
                      ? `Slot [${idx}]: ${pid} (remaining: ${pState?.remainingTime ?? '?'}, arrival: ${pState?.arrivalTime ?? '?'})`
                      : `Slot [${idx}]: empty`}
                    {isFront ? ' · FRONT' : ''}
                    {isRear ? ' · REAR' : ''}
                  </title>
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={nodeRadius}
                    fill={pid ? 'rgba(23,32,50,0.95)' : 'rgba(11,16,26,0.75)'}
                    stroke={isActiveWrite ? '#10b981' : isActiveRead ? '#f59e0b' : color}
                    strokeWidth={isActiveWrite || isActiveRead ? 3 : pid ? 2.2 : 1.2}
                    strokeDasharray={pid ? undefined : '4 3'}
                  />
                  <text
                    x={pos.x}
                    y={pos.y - nodeRadius + 10}
                    textAnchor="middle"
                    className="ring-slot-idx"
                  >
                    {idx}
                  </text>
                  {pid ? (
                    <>
                      <text x={pos.x} y={pos.y + 2} textAnchor="middle" className="ring-slot-pid">
                        {pid}
                      </text>
                      <text x={pos.x} y={pos.y + 14} textAnchor="middle" className="ring-slot-rem">
                        r:{pState?.remainingTime ?? '?'}
                      </text>
                    </>
                  ) : (
                    <text x={pos.x} y={pos.y + 5} textAnchor="middle" className="ring-slot-empty">
                      ·
                    </text>
                  )}

                  {pointerText && (
                    <g>
                      <rect
                        x={pPos.x - (pointerText.length > 1 ? 14 : 9)}
                        y={pPos.y - 9}
                        width={pointerText.length > 1 ? 28 : 18}
                        height={18}
                        rx={6}
                        fill="rgba(10,15,24,0.96)"
                        stroke={pointerFill}
                        strokeWidth={1.3}
                      />
                      <text
                        x={pPos.x}
                        y={pPos.y + 4}
                        textAnchor="middle"
                        className="ring-pointer-text"
                        fill={pointerFill}
                      >
                        {pointerText}
                      </text>
                    </g>
                  )}
                </g>
              )
            })}
          </svg>
        </div>

        <div className="circular-array-panel">
          <div className="subpanel-heading">Backing Array (size {size} / capacity {capacity})</div>
          <p className="subpanel-note">
            <code>rear = (rear + 1) % {capacity}</code> · <code>front = (front + 1) % {capacity}</code>
            {front === rear && (
              <span>
                {' '}
                · <strong>front == rear</strong> ({size === 0 ? 'empty' : 'full'} via size counter)
              </span>
            )}
          </p>
          <div className="array-strip">
            {slots.map((pid, idx) => {
              const isFront = idx === front
              const isRear = idx === rear
              const pState = pid ? replayState.processStates[pid] : undefined
              const color = pid ? (colorsByPid.get(pid) ?? '#3b82f6') : undefined
              return (
                <div
                  key={idx}
                  className={`array-cell ${pid ? 'occupied' : 'empty'} ${isFront ? 'ptr-front-cell' : ''} ${isRear ? 'ptr-rear-cell' : ''}`}
                >
                  <span className="array-idx">[{idx}]</span>
                  <strong style={color ? { color } : undefined}>{pid ?? 'null'}</strong>
                  <small>{pid ? `rem ${pState?.remainingTime ?? '?'}` : 'empty'}</small>
                  <div className="array-ptrs">
                    {isFront && <span className="ptr-mini front">F</span>}
                    {isRear && <span className="ptr-mini rear">R</span>}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="ring-legend">
            <span><i className="dot-cyan" /> F = next dequeue</span>
            <span><i className="dot-purple" /> R = next enqueue</span>
            <span><i className="dot-green" /> Enqueue write</span>
            <span><i className="dot-amber" /> Dequeue read</span>
          </div>
        </div>
      </div>
    </div>
  )
}
