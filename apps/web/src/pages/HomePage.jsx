import '../App.css'
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Carousel from '../components/Carousel'
import SalaryTrendsSlide from '../components/SalaryTrendsSlide'
import GitHubTrendsSlide from '../components/GitHubTrendsSlide'
import GisAiMapSlide from '../components/GisAiMapSlide'
import SoSurveySlide from '../components/SoSurveySlide'
import OrgArchetypeSlide from '../components/OrgArchetypeSlide'
import OssLandscapeSlide from '../components/OssLandscapeSlide'
import NewsIntelligenceSlide from '../components/NewsIntelligenceSlide'
import AIAgentPipelineSlide from '../components/AIAgentPipelineSlide'
import PlatformsMenu from '../components/PlatformsMenu'
import CaseStudiesShowcase from '../components/CaseStudiesShowcase'
import AdrExplorer from '../components/AdrExplorer'
import SiteExtras, { HeroStats } from '../components/SiteExtras'
import PipelineHeartbeat from '../components/PipelineHeartbeat'
import ThemePicker from '../components/ThemePicker'
import PipelineLab from '../components/PipelineLab'
import { CheckCircle2, XCircle, Clock, BarChart3, Sparkles, Newspaper, DollarSign, Globe2, Bot, MessageCircle, FileSearch, Wrench, Github, History, Users, Package, Loader2, Moon, Sun, Linkedin, Mail, Search } from 'lucide-react'

function relativeTime(dateStr) {
  const diffMs = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || ''

function HomePage() {
  const [status, setStatus] = useState('active')
  const [nowBuilding, setNowBuilding] = useState('')
  const [country, setCountry] = useState('Australia')
  const [caseStudies, setCaseStudies] = useState([])
  const [adrs, setAdrs] = useState([])
  const [jobMarketData, setJobMarketData] = useState({})
  const [jobCountsByCountry, setJobCountsByCountry] = useState({})
  const [toolUsageData, setToolUsageData] = useState({})
  const [toolRespondentCounts, setToolRespondentCounts] = useState({})
  const [preferredGlobal, setPreferredGlobal] = useState([])
  const [lastRefreshed, setLastRefreshed] = useState(null)
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' })
  const [contactStatus, setContactStatus] = useState(null)
  const [sending, setSending] = useState(false)
  const [aboutText, setAboutText] = useState('')
  const [profilePhoto, setProfilePhoto] = useState(null)
  const [headlineMain, setHeadlineMain] = useState('Architecting the data infrastructure behind reliable pipelines.')
  const [subtext, setSubtext] = useState('I build production-grade ETL/ELT pipelines, and I run a live end-to-end pipeline.')
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))
  const [pipelineRuns, setPipelineRuns] = useState([])
  const [activeSlide, setActiveSlide] = useState(0)
  const [githubPipelineRuns, setGithubPipelineRuns] = useState([])
  // arriving from another page: honour #section links, otherwise start at the top
  useEffect(() => {
    const hash = window.location.hash
    if (!hash || hash.startsWith('#slide=')) { window.scrollTo(0, 0); return undefined }
    const t = setTimeout(() => {
      try {
        const el = hash === '#explorer' ? document.querySelector('.carousel') : document.querySelector(hash)
        if (el) el.scrollIntoView()
      } catch { /* invalid selector */ }
    }, 150)
    return () => clearTimeout(t)
  }, [])
  const [salaryPipelineRuns, setSalaryPipelineRuns] = useState([])
  const [aiAgentPipelineRuns, setAiAgentPipelineRuns] = useState([])
  useEffect(() => {
    fetch(`${API_BASE}/api/pipeline-runs/?pipeline=github_trends`)
      .then((res) => res.json())
      .then(setGithubPipelineRuns)
      .catch((err) => console.error('Failed to load pipeline runs:', err))
  }, [])
  useEffect(() => {
    fetch(`${API_BASE}/api/pipeline-runs/?pipeline=salary_pipeline`)
      .then((res) => res.json())
      .then(setSalaryPipelineRuns)
      .catch((err) => console.error('Failed to load salary pipeline runs:', err))
  }, [])
  useEffect(() => {
    fetch(`${API_BASE}/api/pipeline-runs/?pipeline=ai_dataeng_trends`)
      .then((res) => res.json())
      .then(setAiAgentPipelineRuns)
      .catch((err) => console.error('Failed to load AI agent pipeline runs:', err))
  }, [])

  useEffect(() => {
    fetch(`${API_BASE}/api/pipeline-runs/?pipeline=job_market`)
      .then((res) => res.json())
      .then((data) => setPipelineRuns(data))
      .catch((err) => console.error('Failed to load pipeline runs:', err))
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('theme', theme)
  }, [theme])

  const toggleTheme = () => setTheme(theme === 'light' ? 'dark' : 'light')

  // the command palette can switch the theme too
  useEffect(() => {
    const sync = () => { const t = localStorage.getItem('theme'); if (t === 'light' || t === 'dark') setTheme(t) }
    window.addEventListener('theme-sync', sync)
    return () => window.removeEventListener('theme-sync', sync)
  }, [])

  useEffect(() => {
    fetch(`${API_BASE}/api/case-studies/`)
      .then((res) => res.json())
      .then((data) => setCaseStudies(data))
      .catch((err) => console.error('Failed to load case studies:', err))
  }, [])

  useEffect(() => {
    fetch(`${API_BASE}/api/adrs/`)
      .then((res) => res.json())
      .then((data) => setAdrs(data))
      .catch((err) => console.error('Failed to load ADRs:', err))
  }, [])

  useEffect(() => {
    fetch(`${API_BASE}/api/job-market/`)
      .then((res) => res.json())
      .then((rows) => {
        const grouped = {}
        const totals = {}
        rows.forEach((row) => {
          if (!grouped[row.country_name]) grouped[row.country_name] = {}
          grouped[row.country_name][row.seniority_level] = row.adzuna_salary_usd
          totals[row.country_name] = (totals[row.country_name] || 0) + (row.job_count || 0)
        })
        setJobMarketData(grouped)
        setJobCountsByCountry(totals)
      })
      .catch((err) => console.error('Failed to load job market data:', err))

    fetch(`${API_BASE}/api/tool-usage/`)
      .then((res) => res.json())
      .then((rows) => {
        const grouped = {}
        const respondentCounts = {}
        rows.forEach((row) => {
          if (!grouped[row.country]) grouped[row.country] = []
          if (grouped[row.country].length < 5) {
            grouped[row.country].push([row.tool_name, row.usage_count])
          }
          respondentCounts[row.country] = row.respondent_count
        })
        setToolUsageData(grouped)
        setToolRespondentCounts(respondentCounts)
      })
      .catch((err) => console.error('Failed to load tool usage data:', err))
  }, [])

  useEffect(() => {
    fetch(`${API_BASE}/api/tool-preference-global/`)
      .then((res) => res.json())
      .then((rows) => setPreferredGlobal(rows.slice(0, 10)))
      .catch((err) => console.error('Failed to load global tool preferences:', err))
  }, [])

  useEffect(() => {
    fetch(`${API_BASE}/api/last-refreshed/`)
      .then((res) => res.json())
      .then((data) => setLastRefreshed(data.last_refreshed))
      .catch((err) => console.error('Failed to load last refreshed time:', err))
  }, [])

  useEffect(() => {
    fetch(`${API_BASE}/api/profile-status/`)
      .then((res) => res.json())
      .then((data) => {
        setStatus(data.status)
        setNowBuilding(data.now_building)
        setAboutText(data.about_text)
        setProfilePhoto(data.profile_photo)
        if (data.headline_main) setHeadlineMain(data.headline_main)
        if (data.subtext) setSubtext(data.subtext)
      })
      .catch((err) => console.error('Failed to load profile status:', err))
  }, [])

  const handleContactSubmit = async (e) => {
    e.preventDefault()
    if (sending) return
    setSending(true)
    setContactStatus(null)
    try {
      const res = await fetch(`${API_BASE}/api/contact/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contactForm),
      })
      if (res.ok) {
        setContactStatus('success')
        setContactForm({ name: '', email: '', message: '' })
      } else {
        setContactStatus('error')
      }
    } catch (err) {
      setContactStatus('error')
    } finally {
      setSending(false)
      setTimeout(() => setContactStatus(null), 4000)
    }
  }

  return (
    <>
      <SiteExtras />
      <nav className="nav">
        <Link to="/" className="nav-logo" aria-label="Aakash Manandhar, home" title="Aakash Manandhar" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <img src="/favicon.svg" alt="" width="36" height="36" />
        </Link>
        <div className="nav-links">
          <a href="#projects">Projects</a>
          <a href="#explorer" onClick={(e) => { e.preventDefault(); window.dispatchEvent(new CustomEvent('carousel-jump', { detail: { index: 2 } })) }}>Explorer</a>
          <Link to="/architecture">Architecture</Link>
          <PlatformsMenu />
          <Link to="/career" className="nav-link-highlight">Career</Link>
          <a href="#adrs">ADRs</a>
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
          <button className="nav-search" onClick={() => window.dispatchEvent(new Event('open-palette'))} aria-label="Search the site (Command K)" title="Search · Ctrl/⌘ K"><Search size={14} /><span className="ns-text">Search</span><kbd>⌘K</kbd></button>
          <ThemePicker />
          <button className="theme-toggle" onClick={toggleTheme} aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} title={theme === 'light' ? 'Dark mode' : 'Light mode'}>{theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}</button>
        </div>
      </nav>

      <div className="hero">
        <div className="hero-left">
          <div className="hero-intro">
          <div className="badge">◆ Data Engineer · AI Data Engineer (WIP)</div>
          {(() => {
            const words = headlineMain.trim().split(' ')
            const highlighted = words.slice(-2).join(' ')
            const rest = words.slice(0, -2).join(' ')
            return (
              <h1>
                {rest} <span className="grad">{highlighted}</span>
              </h1>
            )
          })()}
          <p className="hero-sub">{subtext}</p>
          </div>
          <HeroStats />
          <div className="hero-btns">
            <button className="btn-primary" onClick={() => window.dispatchEvent(new Event('open-chat-widget'))}><MessageCircle size={13} /> Talk to Assistant</button>
            <a href="#explorer" className="btn-secondary" onClick={(e)=> { e.preventDefault(); window.dispatchEvent(new CustomEvent('carousel-jump', { detail: { index: 2 } })) }}><BarChart3 size={13} /> Explore Data</a>
            <a href="#explorer" className="btn-ghost" onClick={(e) => { e.preventDefault(); window.dispatchEvent(new CustomEvent('carousel-jump', { detail: { index: 6 } })) }}><Newspaper size={13} /> DE & AI News</a>
            <a href="#explorer" className="btn-ghost" onClick={(e) => { e.preventDefault(); window.dispatchEvent(new CustomEvent('carousel-jump', { detail: { index: 7 } })) }}><FileSearch size={13} /> AI & DE Research</a>
          </div>
        </div>

        <div className="hero-right">
          <div className="profile-card">
            <div className="avatar-wrap">
              {profilePhoto ? (
                <img src={profilePhoto} alt="Aakash Manandhar" className="avatar-circle avatar-photo" />
              ) : (
                <div className="avatar-circle">AM</div>
              )}
              <div className={"status-dot status-" + status}></div>
            </div>
            <div className="profile-name">Aakash Manandhar</div>
            <div className="profile-role">Data Engineer</div>
            <div className={"status-label status-text-" + status}>
              <span className="txt-dot"></span>
              {status === 'active' ? 'Active' : status === 'offline' ? 'Offline' : 'Do Not Disturb'}
            </div>
            <div className="mini-skills">
              <img src="/icons/python.svg" alt="Python" title="Python" />
              <img src="/icons/sql.svg" alt="PostgreSQL" title="PostgreSQL" />
              <img src="/icons/azure.svg" alt="Azure" title="Microsoft Azure" />
              <img src="/icons/fabric.svg" alt="Fabric" title="Microsoft Fabric" />
              <img src="/icons/dbt.png" alt="dbt" title="dbt" />
              <img src="https://cdn.simpleicons.org/databricks/FF3621" alt="Databricks" title="Databricks" />
              <img src="/icons/gcp.svg" alt="GCP" title="GCP" />
              <img src="https://cdn.simpleicons.org/terraform/844FBA" alt="Terraform" title="Terraform" />
              <img src="https://cdn.simpleicons.org/docker/2496ED" alt="Docker" title="Docker" />
              <img src="/icons/airflow.svg" alt="Airflow" title="Apache Airflow" />
              <img src="https://cdn.simpleicons.org/snowflake/29B5E8" alt="Snowflake" title="Snowflake" />
              <img src="https://cdn.simpleicons.org/apachespark/E25A1C" alt="PySpark" title="PySpark (Apache Spark)" />
            </div>
            <div className="quick-links">
              <a href="https://github.com/aakashmanandhar" target="_blank" rel="noopener noreferrer"><Github size={13} /> GitHub</a>
              <a href="https://www.linkedin.com/in/aakashmanandhar/" target="_blank" rel="noopener noreferrer"><Linkedin size={13} /> LinkedIn</a>
              <a href="#contact"><Mail size={13} /> Message</a>
            </div>
          </div>
          <div className="now-card">
            <div className="now-icon-badge">
              <Wrench size={34} color="white" strokeWidth={2} />
            </div>
            <div className="now-content">
              <span className="now-label"><Sparkles size={11} /> Now Building <span className="now-live-dot"></span></span>
              <span className="now-text">{nowBuilding}</span>
            </div>
          </div>
        </div>
      </div>
      

      <PipelineHeartbeat items={[
        { name: 'Salary', runs: salaryPipelineRuns },
        { name: 'GitHub Trends', runs: githubPipelineRuns },
        { name: 'Job Market', runs: pipelineRuns },
        { name: 'AI Research', runs: aiAgentPipelineRuns },
      ]} />

      <div className="analytics-header">
          <div className="analytics-header-text">
            <span className="analytics-kicker"><Sparkles size={11} /> LIVE ANALYTICS</span>
            <h2>Data engineering, tracked in real time</h2>
            <p className="analytics-subtext">Eight views into how DE careers and tooling are actually evolving — refreshed automatically by live ELT and ML pipelines.</p>
            <div className="analytics-chip-grid">
              {[
                { icon: <DollarSign size={13} />, label: 'Salary Intelligence', idx: 0 },
                { icon: <Github size={13} />, label: 'GitHub Trends', idx: 1 },
                { icon: <Globe2 size={13} />, label: 'AI Adoption', idx: 2 },
                { icon: <History size={13} />, label: 'Historical Survey', idx: 3 },
                { icon: <Users size={13} />, label: 'Community Survey', idx: 4 },
                { icon: <Package size={13} />, label: 'OSS Landscape', idx: 5 },
                { icon: <Newspaper size={13} />, label: 'News & Sentiment', idx: 6 },
                { icon: <Bot size={13} />, label: 'AI & DE Research', idx: 7 },
              ].map((item, i) => (
                <button
                  key={i}
                  className={`analytics-chip${activeSlide === item.idx ? ' on' : ''}`}
                  onClick={() => window.dispatchEvent(new CustomEvent('carousel-jump', { detail: { index: item.idx } }))}
                >
                  {item.icon} {item.label}
                </button>
              ))}
            </div>
          </div>
          {(() => {
            const slideConfig = [
              { kind: 'airflow', runs: salaryPipelineRuns, title: 'Salary Pipeline' },
              { kind: 'airflow', runs: githubPipelineRuns, title: 'GitHub Trends Pipeline' },
              { kind: 'airflow', runs: githubPipelineRuns, title: 'AI Adoption Pipeline' },
              { kind: 'static', icon: '📊', title: 'Historical Survey Data', time: '2016–2025, static snapshot' },
              { kind: 'static', icon: '📊', title: 'Community Survey Data', time: '2026, static snapshot' },
              { kind: 'airflow', runs: githubPipelineRuns, title: 'OSS Landscape Pipeline' },
              { kind: 'airflow', runs: githubPipelineRuns, title: 'News Intelligence Pipeline' },
              { kind: 'airflow', runs: aiAgentPipelineRuns, title: 'AI & DE Research Pipeline' },
            ]
            const cfg = slideConfig[activeSlide] || slideConfig[1]
            if (cfg.kind === 'static') {
              return (
                <div className="pipeline-status-widget status-static">
                  <div className="pipeline-status-top">
                    <span className="pipeline-status-icon-badge">
                      <BarChart3 size={18} />
                    </span>
                    <span className="pipeline-status-pill">Static Snapshot</span>
                  </div>
                  <span className="pipeline-status-title">{cfg.title}</span>
                  <span className="pipeline-status-time">{cfg.time}</span>
                  <span className="pipeline-status-desc">A fixed historical dataset — not refreshed by a live pipeline.</span>
                </div>
              )
            }
            const runs = cfg.runs
            const status = runs.length === 0 ? 'unknown' : runs[0].status
            const StatusIcon = runs.length === 0 ? Clock : status === 'success' ? CheckCircle2 : XCircle
            return (
              <div className={`pipeline-status-widget status-${status}`}>
                <div className="pipeline-status-top">
                  <span className="pipeline-status-icon-badge">
                    <StatusIcon size={18} />
                    {status === 'success' && <span className="pipeline-status-live-dot"></span>}
                  </span>
                  <span className="pipeline-status-pill">
                    {runs.length === 0 ? 'No Runs Yet' : status === 'success' ? 'Live' : 'Failed'}
                  </span>
                </div>
                <span className="pipeline-status-title">{cfg.title}</span>
                {runs.length > 0 && (
                  <span className="pipeline-status-time">Updated {relativeTime(runs[0].finished_at)}</span>
                )}
                <span className="pipeline-status-desc">Refreshed automatically by a self-healing Airflow DAG.</span>
              </div>
            )
          })()}
        </div>
      <Carousel
        labels={['Salary Intelligence', 'GitHub Trends', 'AI Adoption', 'Historical Survey', 'Community Survey', 'OSS Landscape', 'News & Sentiment', 'AI & DE Research']}
        onSlideChange={setActiveSlide}
        slides={[
          
          <SalaryTrendsSlide key="salary-trends" />,
          <GitHubTrendsSlide key="github-trends" />,
          <GisAiMapSlide key="gis-ai-map" />,
          <SoSurveySlide key="so-survey" />,
          <OrgArchetypeSlide key="org-archetype" />,
          <OssLandscapeSlide key="oss-landscape" />,
          <NewsIntelligenceSlide key="news-intelligence" />,
          <AIAgentPipelineSlide key="ai-agent-pipeline" />,
        ]}
      />

      <PipelineLab />

      <section className="case-studies-section" id="projects">
        <CaseStudiesShowcase caseStudies={caseStudies} />
      </section>

      <section className="adr-section" id="adrs">
        <AdrExplorer adrs={adrs} />
      </section>

      <div className="about-contact">
      <section className="about-section" id="about">
        <div className="eyebrow">About</div>
        <div className="about-row">
          <p>{aboutText}</p>
        </div>
      </section>

      <section className="contact-section" id="contact">
        <div className="eyebrow">Contact</div>
        <form className="contact-form" onSubmit={handleContactSubmit}>
          <input
            type="text"
            placeholder="Name"
            value={contactForm.name}
            onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
            required
          />
          <input
            type="email"
            placeholder="Email"
            value={contactForm.email}
            onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
            required
          />
          <textarea
            rows="4"
            placeholder="Message"
            value={contactForm.message}
            onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
            required
          ></textarea>
          <button type="submit" disabled={sending} className="contact-submit-btn">
            {sending ? (
              <>
                <Loader2 size={15} className="contact-submit-spinner" />
                Sending Message...
              </>
            ) : (
              'Send Message'
            )}
          </button>
          {contactStatus === 'success' && (
            <div className="form-status success" role="status">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              <span>Message sent — thank you! I'll get back to you soon.</span>
            </div>
          )}
          {contactStatus === 'error' && (
            <div className="form-status error" role="alert">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 8v4m0 4h.01M12 2a10 10 0 100 20 10 10 0 000-20z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              <span>Something went wrong — please try again.</span>
            </div>
          )}
        </form>
      </section>
      </div>

      <footer className="site-footer">
        <div className="foot-main">
          <div className="foot-brand"><strong>Aakash Manandhar</strong><span>Data Engineer</span></div>
          <nav className="foot-links" aria-label="Footer">
            <a href="https://github.com/aakashmanandhar" target="_blank" rel="noopener noreferrer">GitHub</a>
            <a href="https://www.linkedin.com/in/aakashmanandhar/" target="_blank" rel="noopener noreferrer">LinkedIn</a>
            <Link to="/career">Career</Link>
            <Link to="/architecture">Architecture</Link>
            <a href="#lab">Pipeline Lab</a>
            <a href="#contact">Contact</a>
          </nav>
        </div>
        <div className="foot-note">Built with Django, React, PostgreSQL, Airflow, dbt and Terraform. Every chart on this page runs on a live pipeline.</div>
      </footer>
    </>
  )
}

export default HomePage
