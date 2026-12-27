import { useState } from 'react'
import { ArrowDownUp, Sparkles, Zap } from 'lucide-react'
import { formatKeyTuple, getKeyLabel } from '@/lib/dsa-replay'
import type { DsaReplayState } from '@/lib/types'

interface MinHeapViewProps {
  replayState: DsaReplayState
  colorsByPid: Map<string, string>
}

interface PositionedNode {
  index: number
  x: number
  y: number
  parent: number | null
}

function layoutTree(count: number): { width: number; height: number; nodes: PositionedNode[] } {
  if (count <= 0) return { width: 420, height: 140, nodes: [] }
  const levels = Math.floor(Math.log2(count)) + 1
  const maxLeaves = Math.pow(2, levels - 1)
  const leafSpacing = 84
  const levelHeight = 76
  const padX = 48
  const padY = 40
  const width = Math.max(420, maxLeaves * leafSpacing + padX * 2)
  const height = Math.max(150, (levels - 1) * levelHeight + padY * 2 + 12)

  const nodes: PositionedNode[] = []
  for (let i = 0; i < count; i += 1) {
    const level = Math.floor(Math.log2(i + 1))
    const posInLevel = i - (Math.pow(2, level) - 1)
    const nodesInLevel = Math.pow(2, level)
    const usableWidth = width - padX * 2
    const x = padX + ((posInLevel + 0.5) / nodesInLevel) * usableWidth
    const y = padY + level * levelHeight
    const parent = i === 0 ? null : Math.floor((i - 1) / 2)
    nodes.push({ index: i, x, y, parent })
  }
  return { width, height, nodes }
}

const phaseLabels: Record<string, string> = {
  idle: 'Stable',
  insert: 'Insert',
  extract: 'Extract Min',
  heapify_up: 'Heapify-Up',
  heapify_down: 'Heapify-Down',
  build: 'Floyd Build',
  reorder: 'Aging Reorder',
}

export function MinHeapView({ replayState, colorsByPid }: MinHeapViewProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const heap = replayState.heap
  if (!heap) return null

  const { algorithmId, preemption, agingReorder } = replayState
  const {
    items,
    size,
    comparedIndices,
    compareWinner,
    swappedIndices,
    insertedIndex,
    extractedItem,
    activePhase,
    operationLabel,
  } = heap

  const keyLabel = getKeyLabel(algorithmId)
  const layout = layoutTree(items.length)
  const hoveredParent = hoveredIndex !== null && hoveredIndex > 0 ? Math.floor((hoveredIndex - 1) / 2) : null
  const hoveredLeft = hoveredIndex !== null && 2 * hoveredIndex + 1 < size ? 2 * hoveredIndex + 1 : null
  const hoveredRight = hoveredIndex !== null && 2 * hoveredIndex + 2 < size ? 2 * hoveredIndex + 2 : null

  const isRelatedToHover = (idx: number) =>
    hoveredIndex !== null &&
    (idx === hoveredIndex || idx === hoveredParent || idx === hoveredLeft || idx === hoveredRight)

  return (
    <div className="dsa-view heap-view">
      <div className="dsa-op-strip">
        <div className="dsa-stat-pill">
          <span>Heap size</span>
          <strong>{size}</strong>
        </div>
        <div className="dsa-stat-pill">
          <span>Root (min)</span>
          <strong>{items[0] ? `${items[0].pid} (${items[0].primaryValue})` : '—'}</strong>
        </div>
        <div className="dsa-stat-pill">
          <span>Key</span>
          <strong>{keyLabel}</strong>
        </div>
        <span className={`dsa-phase-pill phase-${activePhase}`}>
          {phaseLabels[activePhase] ?? activePhase}
        </span>
        {operationLabel && <span className="dsa-action-chip heap-op">{operationLabel}</span>}
        {algorithmId === 'priority' && (
          <span className="dsa-rule-note">Lower number = higher priority</span>
        )}
      </div>

      {/* SRTF Preemption Banner */}
      {preemption && (
        <div className="dsa-callout callout-rose" role="status">
          <Zap />
          <div>
            <strong>Preemption triggered:</strong> {preemption.preemptedPid} (rem:{' '}
            <strong>{preemption.currentRemaining ?? '?'}</strong>) preempted by{' '}
            <strong>{preemption.byPid}</strong> (rem:{' '}
            <strong>{preemption.candidateRemaining ?? '?'}</strong>).{' '}
            <span className="callout-code">
              {formatKeyTuple(algorithmId, preemption.candidateKey)} &lt;{' '}
              {formatKeyTuple(algorithmId, preemption.currentKey)}
            </span>
          </div>
        </div>
      )}

      {/* Priority Aging Rebuild Banner */}
      {agingReorder && (
        <div className="dsa-callout callout-purple" role="status">
          <Sparkles />
          <div>
            <strong>Aging priority rebuild (Floyd build):</strong>{' '}
            {agingReorder.items.map((pid, idx) => {
              const base = replayState.processStates[pid]?.basePriority
              const eff = agingReorder.agedKeys[pid]
              return (
                <span key={pid} className="aging-delta-chip">
                  {pid}: {base !== null && base !== undefined ? `${base} → ` : ''}
                  <strong>{eff ?? '?'}</strong>
                  {idx < agingReorder.items.length - 1 ? '' : ''}
                </span>
              )
            })}
          </div>
        </div>
      )}

      {/* Extracted Minimum Chip */}
      {extractedItem && (
        <div className="dsa-callout callout-amber" role="status">
          <ArrowDownUp />
          <div>
            <strong>Extracted root:</strong> {extractedItem.pid} with key{' '}
            <span className="callout-code">{formatKeyTuple(algorithmId, extractedItem.key)}</span>
            {size > 0 && ' — last element promoted to [0] for heapify-down.'}
          </div>
        </div>
      )}

      {/* Binary Heap Tree */}
      <div className="heap-tree-scroll">
        {items.length > 0 ? (
          <svg
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="heap-tree-svg"
            style={{ minWidth: `${Math.min(900, Math.max(380, layout.width * 0.85))}px` }}
            role="img"
            aria-label={`Binary min-heap tree with ${items.length} node(s)`}
          >
            {/* Edges */}
            {layout.nodes.map((node) => {
              if (node.parent === null) return null
              const parentNode = layout.nodes[node.parent]
              const isComparedEdge =
                comparedIndices !== null &&
                ((comparedIndices[0] === node.parent && comparedIndices[1] === node.index) ||
                  (comparedIndices[1] === node.parent && comparedIndices[0] === node.index))
              const isSwappedEdge =
                swappedIndices !== null &&
                ((swappedIndices[0] === node.parent && swappedIndices[1] === node.index) ||
                  (swappedIndices[1] === node.parent && swappedIndices[0] === node.index))
              const isHoverEdge =
                hoveredIndex !== null &&
                ((node.parent === hoveredIndex && (node.index === hoveredLeft || node.index === hoveredRight)) ||
                  (node.index === hoveredIndex && node.parent === hoveredParent))

              return (
                <line
                  key={`edge-${node.parent}-${node.index}`}
                  x1={parentNode.x}
                  y1={parentNode.y}
                  x2={node.x}
                  y2={node.y}
                  className={`heap-edge ${isSwappedEdge ? 'edge-swap' : isComparedEdge ? 'edge-compare' : isHoverEdge ? 'edge-hover' : ''}`}
                />
              )
            })}

            {/* Nodes */}
            {layout.nodes.map((node) => {
              const item = items[node.index]
              if (!item) return null
              const color = colorsByPid.get(item.pid) ?? '#3b82f6'
              const isRoot = node.index === 0
              const isInserted = insertedIndex === node.index
              const isSwapped = swappedIndices !== null && (swappedIndices[0] === node.index || swappedIndices[1] === node.index)
              const isComparedParent = comparedIndices !== null && comparedIndices[0] === node.index
              const isComparedChild = comparedIndices !== null && comparedIndices[1] === node.index
              const isWinner =
                (isComparedParent && compareWinner === 'parent') ||
                (isComparedChild && compareWinner === 'child')
              const agedChanged =
                algorithmId === 'priority' &&
                item.basePriority !== null &&
                item.effectivePriority !== null &&
                item.effectivePriority !== item.basePriority

              const nodeClass = [
                'heap-node',
                isRoot ? 'is-root' : '',
                isInserted ? 'is-insert' : '',
                isSwapped ? 'is-swap' : '',
                isComparedParent || isComparedChild ? 'is-compare' : '',
                isWinner ? 'is-winner' : '',
                isRelatedToHover(node.index) ? 'is-hover-rel' : '',
              ]
                .filter(Boolean)
                .join(' ')

              return (
                <g
                  key={`node-${node.index}-${item.pid}`}
                  className={nodeClass}
                  transform={`translate(${node.x}, ${node.y})`}
                  onMouseEnter={() => setHoveredIndex(node.index)}
                  onMouseLeave={() => setHoveredIndex(null)}
                >
                  <title>
                    {`Index [${node.index}] · ${item.pid}\nKey: ${formatKeyTuple(algorithmId, item.key)}`}
                    {node.parent !== null ? `\nParent: [${node.parent}]` : '\nRoot (minimum)'}
                    {2 * node.index + 1 < size ? ` · Left: [${2 * node.index + 1}]` : ''}
                    {2 * node.index + 2 < size ? ` · Right: [${2 * node.index + 2}]` : ''}
                    {agedChanged ? `\nBase priority: ${item.basePriority} → Effective: ${item.effectivePriority}` : ''}
                  </title>
                  <rect x={-30} y={-24} width={60} height={48} rx={12} className="heap-node-rect" style={{ stroke: isSwapped ? '#f59e0b' : isWinner ? '#10b981' : isInserted ? '#22d3ee' : isComparedParent || isComparedChild ? '#a78bfa' : color }} />
                  <text y={-11} textAnchor="middle" className="heap-node-idx">
                    [{node.index}]{isRoot ? ' min' : ''}
                  </text>
                  <text y={4} textAnchor="middle" className="heap-node-pid">
                    {item.pid}
                  </text>
                  <text y={17} textAnchor="middle" className="heap-node-key">
                    {algorithmId === 'srtf'
                      ? `rem:${item.primaryValue}`
                      : algorithmId === 'sjf'
                        ? `b:${item.primaryValue}`
                        : agedChanged
                          ? `e:${item.primaryValue} (${item.basePriority})`
                          : `p:${item.primaryValue}`}
                  </text>
                </g>
              )
            })}
          </svg>
        ) : (
          <div className="dsa-empty-slot">Min-heap is empty — no ready processes waiting</div>
        )}
      </div>

      {/* Synchronized Backing Array */}
      <div className="heap-array-section">
        <div className="subpanel-heading">
          Array Representation
          <span className="subpanel-formula">
            parent = ⌊(i − 1) / 2⌋ · left = 2i + 1 · right = 2i + 2
          </span>
        </div>
        {items.length > 0 ? (
          <div className="array-strip">
            {items.map((item, idx) => {
              const color = colorsByPid.get(item.pid) ?? '#3b82f6'
              const isSwapped = swappedIndices !== null && (swappedIndices[0] === idx || swappedIndices[1] === idx)
              const isCompared = comparedIndices !== null && (comparedIndices[0] === idx || comparedIndices[1] === idx)
              const isInserted = insertedIndex === idx
              const isWinner =
                comparedIndices !== null &&
                ((comparedIndices[0] === idx && compareWinner === 'parent') ||
                  (comparedIndices[1] === idx && compareWinner === 'child'))
              return (
                <div
                  key={`${item.pid}-${idx}`}
                  className={`array-cell occupied ${isSwapped ? 'cell-swap' : isWinner ? 'cell-winner' : isInserted ? 'cell-insert' : isCompared ? 'cell-compare' : ''} ${isRelatedToHover(idx) ? 'cell-hover' : ''}`}
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  title={formatKeyTuple(algorithmId, item.key)}
                >
                  <span className="array-idx">[{idx}]</span>
                  <strong style={{ color }}>{item.pid}</strong>
                  <small>
                    {algorithmId === 'srtf' ? `rem ${item.primaryValue}` : algorithmId === 'sjf' ? `burst ${item.primaryValue}` : `eff ${item.primaryValue}`}
                  </small>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="array-empty">[ ]</div>
        )}
        <div className="ring-legend">
          <span><i className="dot-cyan" /> Insert</span>
          <span><i className="dot-purple" /> Compare</span>
          <span><i className="dot-green" /> Winner</span>
          <span><i className="dot-amber" /> Swap / Extract</span>
        </div>
      </div>
    </div>
  )
}
