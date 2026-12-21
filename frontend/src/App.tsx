import { useEffect, useState } from 'react'
import './App.css'
import { LandingPage } from '@/components/landing'
import { SimulatorPage } from '@/components/simulator'

function navigate(path: string) {
  window.history.pushState({}, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function App() {
  const [path, setPath] = useState(window.location.pathname)

  useEffect(() => {
    const updatePath = () => setPath(window.location.pathname)
    window.addEventListener('popstate', updatePath)
    return () => window.removeEventListener('popstate', updatePath)
  }, [])

  if (path === '/simulator') return <SimulatorPage onHome={() => navigate('/')} />
  return <LandingPage onLaunch={() => navigate('/simulator')} onDemo={() => navigate('/simulator')} />
}

export default App
