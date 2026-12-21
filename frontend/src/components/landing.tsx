import { ArrowDown, ArrowRight, BarChart3, Check, ChevronRight, CircleHelp, Cpu, Play, Video } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import type { AlgorithmId } from '@/lib/types'

interface LandingProps {
  onLaunch: () => void
  onDemo: () => void
}

const algorithms: { label: string; id: AlgorithmId }[] = [
  { label: 'FCFS', id: 'fcfs' },
  { label: 'SJF', id: 'sjf' },
  { label: 'SRTF', id: 'srtf' },
  { label: 'RR', id: 'round_robin' },
  { label: 'Priority', id: 'priority' },
]

export function LandingPage({ onLaunch, onDemo }: LandingProps) {
  return (
    <main className="landing-shell">
      <div className="ambient ambient-left" aria-hidden="true" />
      <div className="ambient ambient-right" aria-hidden="true" />
      <div className="landing-frame">
        <header className="site-nav">
          <a className="brand" href="#top" aria-label="CPU Scheduler home">
            <span className="brand-dot" />
            <span>CPU Scheduler</span>
          </a>
          <nav className="nav-links" aria-label="Main navigation">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <a href="#demo">Demo</a>
            <Button className="nav-cta" variant="outline" onClick={onLaunch}>Simulator <ChevronRight /></Button>
          </nav>
        </header>

        <section className="hero-section" id="top">
          <div className="hero-copy">
            <Badge className="eyebrow"><span className="status-dot" /> Interactive DSA Learning Tool</Badge>
            <h1>Understand <span className="gradient-text">CPU Scheduling</span> with Visual Simulation</h1>
            <p className="hero-description">Compare FCFS, SJF, Round Robin and Priority Scheduling with animated Gantt charts, detailed tables, and automatic best-algorithm selection.</p>
            <div className="hero-actions">
              <Button className="primary-cta" onClick={onLaunch}><Play fill="currentColor" /> Launch Simulator</Button>
              <Button className="secondary-cta" variant="outline" onClick={onDemo}><Video /> Watch Demo</Button>
            </div>
            <div className="hero-facts" aria-label="Project highlights">
              <div className="fact-card"><span>REAL BACKEND</span><strong>FastAPI + Algorithms</strong></div>
              <div className="fact-card"><span>ANIMATED</span><strong>Gantt + Tables</strong></div>
              <div className="fact-card"><span>METRICS</span><strong>WT • TAT • RT</strong></div>
            </div>
          </div>

          <div className="preview-wrap" aria-label="Preview of the CPU scheduling simulator">
            <div className="preview-window">
              <div className="window-titlebar"><div className="window-controls"><i /><i /><i /></div><strong>CPU Scheduling Simulator</strong><CircleHelp /></div>
              <div className="preview-content">
                <div className="algorithm-chips">{algorithms.map((algorithm, index) => <span className={index === 2 ? 'chip active-chip' : 'chip'} key={algorithm.id}>{algorithm.label}</span>)}</div>
                <div className="preview-gantt" aria-label="Example Gantt chart">
                  <div className="gantt-block p1">P1</div><div className="gantt-block p2">P2</div><div className="gantt-block p3">P3</div><div className="gantt-block p4">P4</div>
                </div>
                <div className="mini-stats">
                  <div className="mini-stat"><span>AVG WT</span><strong>5.00</strong></div>
                  <div className="mini-stat"><span>AVG TAT</span><strong>10.50</strong></div>
                  <div className="mini-stat"><span>BEST</span><strong className="blue-value">SRTF</strong></div>
                  <div className="mini-stat"><span>QUANTUM</span><strong>2</strong></div>
                </div>
                <p className="preview-tip"><span>Tip:</span> Add processes → Run → Compare algorithms → View best selection.</p>
              </div>
            </div>
            <div className="preview-caption"><span><span className="live-dot" /> Live simulation preview</span><span>Interactive learning workspace</span></div>
          </div>
        </section>

        <section className="features-section" id="features">
          <div className="section-heading"><span className="section-kicker">BUILT FOR LEARNING</span><h2>See how scheduling decisions shape performance</h2><p>From the ready queue to final metrics, every step is made visible.</p></div>
          <div className="feature-grid">
            <article className="feature-card"><span className="feature-icon"><Cpu /></span><h3>Real algorithm execution</h3><p>Run familiar CPU scheduling strategies against one shared set of processes.</p></article>
            <article className="feature-card"><span className="feature-icon cyan-icon"><BarChart3 /></span><h3>Timeline you can control</h3><p>Step through execution events and see the Gantt chart fill as the clock advances.</p></article>
            <article className="feature-card"><span className="feature-icon green-icon"><Check /></span><h3>Compare the trade-offs</h3><p>Explore waiting, turnaround, response time, utilization, and throughput together.</p></article>
          </div>
        </section>

        <section className="steps-section" id="how-it-works">
          <div className="section-heading"><span className="section-kicker">A CLEARER WAY TO LEARN</span><h2>From process list to performance insight</h2></div>
          <div className="steps-row"><div><span className="step-icon">01</span><strong>Add processes</strong><p>Set arrival, burst, and priority values.</p></div><ArrowRight /><div><span className="step-icon">02</span><strong>Run</strong><p>Send the workload to the scheduler.</p></div><ArrowRight /><div><span className="step-icon">03</span><strong>Step through</strong><p>Follow events as the CPU clock moves.</p></div><ArrowRight /><div><span className="step-icon">04</span><strong>Compare</strong><p>Find the algorithm that fits your goal.</p></div></div>
        </section>

        <section className="demo-section" id="demo">
          <div><span className="section-kicker">READY WHEN YOU ARE</span><h2>Make the invisible work visible.</h2><p>Load the sample workload and explore scheduling without setup.</p></div>
          <Button className="primary-cta" onClick={onDemo}>Open the demo <ArrowRight /></Button>
        </section>
        <footer className="landing-footer"><a className="brand" href="#top"><span className="brand-dot" />CPU Scheduler</a><span>A university DSA learning project</span><a href="#top" aria-label="Back to top">Back to top <ArrowDown /></a></footer>
      </div>
    </main>
  )
}
