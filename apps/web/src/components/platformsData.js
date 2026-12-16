import { useEffect, useState } from 'react'
import { Layers, Database, Cpu, Brain, BarChart3, Workflow, Cloud, Globe2, Rocket } from 'lucide-react'

const API_BASE = import.meta.env.VITE_API_BASE_URL || ''

export const PLATFORM_ICONS = {
  layers: Layers, database: Database, cpu: Cpu, brain: Brain, chart: BarChart3,
  workflow: Workflow, cloud: Cloud, globe: Globe2, rocket: Rocket,
}

// One request per page load, shared by the nav dropdown and the mobile menu.
let platformsRequest = null
function loadPlatforms() {
  if (!platformsRequest) {
    platformsRequest = fetch(`${API_BASE}/api/platforms/`)
      .then(r => (r.ok ? r.json() : []))
      .then(d => (Array.isArray(d) ? d : []))
      .catch(() => [])
  }
  return platformsRequest
}

export function usePlatforms() {
  const [platforms, setPlatforms] = useState([])
  useEffect(() => {
    let live = true
    loadPlatforms().then(d => { if (live) setPlatforms(d) })
    return () => { live = false }
  }, [])
  return platforms
}

