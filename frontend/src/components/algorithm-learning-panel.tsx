import { useState } from 'react'
import { BookOpen, CheckCircle2, ChevronDown, ChevronUp, Info, XCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { ALGORITHM_LEARNING, COMPLEXITY_VARIABLES } from '@/lib/algorithm-learning'
import type { AlgorithmId } from '@/lib/types'

interface AlgorithmLearningPanelProps {
  algorithmId: AlgorithmId
}

export function AlgorithmLearningPanel({ algorithmId }: AlgorithmLearningPanelProps) {
  const [expanded, setExpanded] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth > 740 : true
  )
  const info = ALGORITHM_LEARNING[algorithmId]

  return (
    <section className="sim-panel learning-card" aria-labelledby="learning-heading">
      <button
        type="button"
        className="learning-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded((current) => !current)}
      >
        <div className="learning-header-copy">
          <h2 className="panel-heading learning-title" id="learning-heading">
            <BookOpen className="dsa-heading-icon" />
            Algorithm Guide: {info.name}
            <Badge className="metric-pill">{info.schedulingType}</Badge>
          </h2>
          <p className="muted-copy">
            Data structure, tie-breaking rules, and core vs. event-logging complexity
          </p>
        </div>
        <span className="learning-chevron" aria-hidden="true">
          {expanded ? <ChevronUp /> : <ChevronDown />}
        </span>
      </button>

      {expanded && (
        <div className="learning-body">
          <div className="learning-grid">
            <div className="learning-block">
              <h3>Working Principle</h3>
              <p>{info.workingPrinciple}</p>
              <div className="learning-rule">
                <strong>Selection &amp; tie-breaking:</strong> {info.tieBreakingRule}
              </div>
              {info.formulaNote && (
                <div className="learning-formula">
                  <span>Aging formula</span>
                  <code>{info.formulaNote}</code>
                </div>
              )}
            </div>

            <div className="learning-block">
              <h3>Underlying Data Structure</h3>
              <p className="learning-ds-name">{info.dataStructure}</p>
              <p>{info.whyAppropriate}</p>
            </div>
          </div>

          <div className="learning-pros-cons">
            <div className="learning-block">
              <h3 className="pros-heading">
                <CheckCircle2 /> Advantages
              </h3>
              <ul>
                {info.advantages.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="learning-block">
              <h3 className="cons-heading">
                <XCircle /> Disadvantages
              </h3>
              <ul>
                {info.disadvantages.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="learning-complexity">
            <div className="subpanel-heading">
              Time &amp; Auxiliary Space Complexity
              <span className="subpanel-formula">
                Core scheduling cost vs. EventLogger sort O(E log E)
              </span>
            </div>
            <div className="table-scroll">
              <table className="process-table complexity-table">
                <thead>
                  <tr>
                    <th>Variant</th>
                    <th>Core Computation</th>
                    <th>Events (E)</th>
                    <th>End-to-End (incl. sort)</th>
                    <th>Working Space</th>
                    <th>Space w/ Event Log</th>
                  </tr>
                </thead>
                <tbody>
                  {info.complexityRows.map((row) => (
                    <tr key={row.variant}>
                      <td><strong>{row.variant}</strong></td>
                      <td><code>{row.coreTime}</code></td>
                      <td><code>{row.eventCount}</code></td>
                      <td><code>{row.endToEndTime}</code></td>
                      <td><code>{row.workingSpace}</code></td>
                      <td><code>{row.eventLogSpace}</code></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="complexity-vars">
              <Info />
              <div>
                {COMPLEXITY_VARIABLES.map((v) => (
                  <span key={v.symbol} className="var-chip" title={v.meaning}>
                    <code>{v.symbol}</code> {v.meaning}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
