import { useMemo, useState } from 'react'
import { Activity, ArrowDownToLine, Clock3, Cpu, Gauge, Medal, Timer, TrendingUp, Trophy } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { compareAlgorithms } from '@/lib/api'
import type { AlgorithmId, SimulationOptions, SimulationResult } from '@/lib/types'

const processColors = ['#3b82f6', '#14b8a6', '#22c55e', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', '#ec4899']
const chartTipStyle = {
  background: '#111723',
  border: '1px solid rgba(220,232,255,.15)',
  borderRadius: 10,
  color: '#eef2ff',
  fontSize: 11,
}
const metricColor = { waiting: '#ef4444', turnaround: '#f59e0b', response: '#10b981' }

interface DashboardProps {
  result: SimulationResult
  colorsByPid: Map<string, string>
  defaultQuantum: number
  defaultAging: { enabled: boolean; threshold: number }
  options: Omit<SimulationOptions, 'algorithm'> & { algorithm: AlgorithmId }
}

export function Dashboard({
  result,
  colorsByPid,
  defaultQuantum,
  defaultAging,
  options,
}: DashboardProps) {
  const [comparison, setComparison] = useState<SimulationResult[] | null>(null)
  const [loadingCompare, setLoadingCompare] = useState(false)
  const [compareError, setCompareError] = useState('')

  const chartRows = useMemo(
    () =>
      result.processes.map((process) => ({
        pid: process.pid,
        waiting: process.waiting_time,
        turnaround: process.turnaround_time,
        response: process.response_time,
      })),
    [result]
  )

  const pieRows = useMemo(() => {
    const working = result.gantt
      .filter((segment) => segment.pid !== 'IDLE')
      .reduce<Record<string, number>>((acc, segment) => {
        acc[segment.pid] = (acc[segment.pid] ?? 0) + segment.duration
        return acc
      }, {})
    const rows = Object.entries(working).map(([name, value]) => ({ name, value }))
    if (result.total_idle_time > 0) rows.push({ name: 'IDLE', value: result.total_idle_time })
    return rows
  }, [result])

  const avgBurst = result.processes.length
    ? result.processes.reduce((sum, process) => sum + process.burst_time, 0) / result.processes.length
    : 0
  const utilization = result.averages.cpu_utilization * 100
  const throughput =
    result.summary.total_time > 0 ? result.summary.process_count / result.summary.total_time : 0
  const responseLabel =
    result.averages.average_response_time <= avgBurst * 0.5
      ? 'Good'
      : result.averages.average_response_time <= avgBurst * 1.5
        ? 'Fair'
        : 'High'

  const best = comparison
    ?.slice()
    .sort(
      (a, b) =>
        a.averages.average_waiting_time - b.averages.average_waiting_time ||
        a.averages.average_turnaround_time - b.averages.average_turnaround_time ||
        a.averages.average_response_time - b.averages.average_response_time
    )[0]

  async function runCompare() {
    const missingPriority = options.processes.filter((p) => !Number.isInteger(p.priority))
    if (missingPriority.length > 0) {
      setCompareError(
        `Provide priority values for all processes (${missingPriority.map((p) => p.pid).join(', ')}) before comparing with Priority Scheduling.`
      )
      return
    }
    const q = options.time_quantum ?? defaultQuantum
    if (!Number.isInteger(q) || q < 1) {
      setCompareError('Round Robin time quantum must be an integer ≥ 1 to compare all algorithms.')
      return
    }

    setLoadingCompare(true)
    setCompareError('')
    try {
      const rows = await compareAlgorithms({
        processes: options.processes,
        time_quantum: options.time_quantum ?? defaultQuantum,
        aging: options.aging ?? defaultAging,
      })
      setComparison(rows)
    } catch (error) {
      setCompareError(error instanceof Error ? error.message : 'Unable to compare algorithms.')
    } finally {
      setLoadingCompare(false)
    }
  }

  function exportFile(format: 'json' | 'csv') {
    const content =
      format === 'json'
        ? JSON.stringify(result, null, 2)
        : [
            'Process ID,Arrival,Burst,Priority,Start,Completion,Turnaround,Waiting,Response',
            ...result.processes.map((process) =>
              [
                process.pid,
                process.arrival_time,
                process.burst_time,
                process.priority ?? '',
                process.start_time,
                process.completion_time,
                process.turnaround_time,
                process.waiting_time,
                process.response_time,
              ].join(',')
            ),
          ].join('\n')
    const blob = new Blob([content], {
      type: format === 'json' ? 'application/json' : 'text/csv',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `cpu-scheduler-${result.algorithm.id}.${format}`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Card className="dashboard-section" id="performance-dashboard">
      <div className="dashboard-header">
        <div>
          <h2 className="panel-heading">Performance Dashboard</h2>
          <p className="muted-copy">
            {result.algorithm.name} scheduling analysis and insights
          </p>
        </div>
        <div className="export-menu">
          <Button className="quiet-button" variant="outline" onClick={() => exportFile('csv')}>
            <ArrowDownToLine /> Export CSV
          </Button>
          <Button className="quiet-button" variant="outline" onClick={() => exportFile('json')}>
            <ArrowDownToLine /> JSON
          </Button>
        </div>
      </div>

      <div className="kpi-grid kpi-grid-5">
        <div className="kpi-card">
          <div className="kpi-title">
            <span>CPU Utilization</span>
            <Gauge />
          </div>
          <div className="kpi-value">{utilization.toFixed(1)}%</div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${Math.min(100, utilization)}%` }} />
          </div>
          <span className="metric-pill">
            {utilization >= 90 ? 'Excellent' : utilization >= 70 ? 'Good' : 'Low'}
          </span>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">
            <span>Throughput</span>
            <TrendingUp />
          </div>
          <div className="kpi-value">{throughput.toFixed(2)}</div>
          <div className="kpi-note">processes / time unit</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">
            <span>Avg Turnaround</span>
            <Clock3 />
          </div>
          <div className="kpi-value">{result.averages.average_turnaround_time.toFixed(2)}</div>
          <div className="kpi-note">time units</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">
            <span>Avg Waiting</span>
            <Timer />
          </div>
          <div className="kpi-value">{result.averages.average_waiting_time.toFixed(2)}</div>
          <div className="kpi-note">time units</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">
            <span>Avg Response</span>
            <Activity />
          </div>
          <div className="kpi-value">{result.averages.average_response_time.toFixed(2)}</div>
          <div className="kpi-note">
            {responseLabel} · {avgBurst ? `avg burst ${avgBurst.toFixed(1)}` : 'no burst data'}
          </div>
        </div>
      </div>

      <div className="dashboard-substats">
        <span>
          <Clock3 /> Total time: <strong>{result.summary.total_time}</strong>
        </span>
        <span>
          <Activity /> Idle time: <strong>{result.total_idle_time}</strong>
        </span>
        <span>
          <Cpu /> Context switches: <strong>{result.summary.context_switches}</strong>
        </span>
      </div>

      <div className="dashboard-charts">
        <div className="chart-card">
          <h3>Process Performance Comparison</h3>
          <p>Waiting, turnaround, and response times by process</p>
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartRows} margin={{ top: 8, right: 8, left: -20, bottom: 2 }} barGap={3}>
                <CartesianGrid stroke="rgba(171,190,220,.13)" strokeDasharray="3 4" vertical={false} />
                <XAxis
                  dataKey="pid"
                  tick={{ fill: '#8b96aa', fontSize: 10 }}
                  axisLine={{ stroke: 'rgba(220,232,255,.12)' }}
                  tickLine={false}
                />
                <YAxis allowDecimals={false} tick={{ fill: '#7e899d', fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={chartTipStyle} cursor={{ fill: 'rgba(255,255,255,.04)' }} />
                <Legend wrapperStyle={{ fontSize: 10, color: '#aeb9ca' }} />
                <Bar dataKey="waiting" name="Waiting" fill={metricColor.waiting} radius={[3, 3, 0, 0]} />
                <Bar dataKey="turnaround" name="Turnaround" fill={metricColor.turnaround} radius={[3, 3, 0, 0]} />
                <Bar dataKey="response" name="Response" fill={metricColor.response} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="chart-card">
          <h3>CPU Time Distribution</h3>
          <p>Execution share across processes and idle time</p>
          <div className="chart-wrap">
            {pieRows.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieRows}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="47%"
                    innerRadius={56}
                    outerRadius={88}
                    paddingAngle={2}
                    labelLine={{ stroke: '#7e899d' }}
                    label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
                  >
                    {pieRows.map((row, index) => (
                      <Cell
                        key={row.name}
                        fill={
                          row.name === 'IDLE'
                            ? '#596579'
                            : (colorsByPid.get(row.name) ?? processColors[index % processColors.length])
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={chartTipStyle}
                    formatter={(value) => [`${value} time units`, 'CPU time']}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="gantt-empty">No CPU execution time to plot.</div>
            )}
          </div>
        </div>
      </div>

      <div className="compare-card sim-panel">
        <div className="compare-controls">
          <div>
            <h3 className="panel-heading">Algorithm Comparison</h3>
            <p className="muted-copy">
              Compare all five schedulers on the same workload (RR q = {options.time_quantum ?? defaultQuantum}).
            </p>
          </div>
          <Button className="action-button" onClick={runCompare} disabled={loadingCompare}>
            {loadingCompare ? (
              'Comparing…'
            ) : (
              <>
                <Trophy /> Compare all
              </>
            )}
          </Button>
        </div>
        {compareError && (
          <p className="compare-error" role="alert">
            {compareError}
          </p>
        )}
        {comparison && (
          <div className="table-scroll">
            <table className="process-table compare-table">
              <thead>
                <tr>
                  <th>Algorithm</th>
                  <th>Avg Waiting</th>
                  <th>Avg Turnaround</th>
                  <th>Avg Response</th>
                  <th>CPU Util</th>
                  <th>Throughput</th>
                  <th>Idle</th>
                  <th>Switches</th>
                  <th>Total Time</th>
                </tr>
              </thead>
              <tbody>
                {comparison.map((row) => (
                  <tr
                    key={row.algorithm.id}
                    className={best?.algorithm.id === row.algorithm.id ? 'best-row' : ''}
                  >
                    <td>
                      <strong>{row.algorithm.id.toUpperCase()}</strong>
                      {best?.algorithm.id === row.algorithm.id && (
                        <span className="best-mark">
                          <Medal /> Best
                        </span>
                      )}
                    </td>
                    <td>{row.averages.average_waiting_time.toFixed(2)}</td>
                    <td>{row.averages.average_turnaround_time.toFixed(2)}</td>
                    <td>{row.averages.average_response_time.toFixed(2)}</td>
                    <td>{(row.averages.cpu_utilization * 100).toFixed(1)}%</td>
                    <td>
                      {row.summary.total_time
                        ? (row.summary.process_count / row.summary.total_time).toFixed(2)
                        : '0.00'}
                    </td>
                    <td>{row.total_idle_time}</td>
                    <td>{row.summary.context_switches}</td>
                    <td>{row.summary.total_time}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!comparison && !compareError && (
          <div className="table-empty">
            Run “Compare all” to view all five algorithms together.
          </div>
        )}
      </div>
    </Card>
  )
}
