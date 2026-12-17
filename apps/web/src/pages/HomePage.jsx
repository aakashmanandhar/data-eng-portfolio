import '../App.css'
import { useState, useEffect, lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import Carousel from '../components/Carousel'
import SiteNav from '../components/SiteNav'
import CaseStudiesShowcase from '../components/CaseStudiesShowcase'
import AdrExplorer from '../components/AdrExplorer'
import SiteExtras, { HeroStats, SlideSkeleton } from '../components/SiteExtras'
import PipelineHeartbeat from '../components/PipelineHeartbeat'
import HeroFlow from '../components/HeroFlow'
import PipelineLab from '../components/PipelineLab'
import { ArrowRight as HxArrow, ChevronDown as HxChevron } from 'lucide-react'
import { BarChart3, Sparkles, Newspaper, DollarSign, Globe2, Bot, MessageCircle, FileSearch, Wrench, Github, History, Users, Package, Loader2, Linkedin, Mail } from 'lucide-react'


const API_BASE = import.meta.env.VITE_API_BASE_URL || ''

// The carousel shows one slide at a time, so each slide (and its chart library) loads only when it is first shown.
const SalaryTrendsSlide = lazy(() => import('../components/SalaryTrendsSlide'))
const GitHubTrendsSlide = lazy(() => import('../components/GitHubTrendsSlide'))
const GisAiMapSlide = lazy(() => import('../components/GisAiMapSlide'))
const SoSurveySlide = lazy(() => import('../components/SoSurveySlide'))
const OrgArchetypeSlide = lazy(() => import('../components/OrgArchetypeSlide'))
const OssLandscapeSlide = lazy(() => import('../components/OssLandscapeSlide'))
const NewsIntelligenceSlide = lazy(() => import('../components/NewsIntelligenceSlide'))
const AIAgentPipelineSlide = lazy(() => import('../components/AIAgentPipelineSlide'))
const slideFallback = <SlideSkeleton label="Loading view…" />

function HomePage() {
  const [status, setStatus] = useState('active')
  const [heroOpen, setHeroOpen] = useState(false)
  const [nowBuilding, setNowBuilding] = useState('')
  const [caseStudies, setCaseStudies] = useState([])
  const [adrs, setAdrs] = useState([])
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' })
  const [contactStatus, setContactStatus] = useState(null)
  const [sending, setSending] = useState(false)
  const [aboutText, setAboutText] = useState('')
  const [profilePhoto, setProfilePhoto] = useState(null)
  const [headlineMain, setHeadlineMain] = useState('Architecting the data infrastructure behind reliable pipelines.')
  const [subtext, setSubtext] = useState('I build production-grade ETL/ELT pipelines, and I run a live end-to-end pipeline.')
  const [activeSlide, setActiveSlide] = useState(0)
  // slides (and their chart libraries) start loading once the carousel is near the screen, not during the first paint
  const [slidesNear, setSlidesNear] = useState(() => !('IntersectionObserver' in window))
  useEffect(() => {
    const el = document.querySelector('.carousel')
    if (!el || !('IntersectionObserver' in window)) return undefined
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSlidesNear(true); io.disconnect() } }, { rootMargin: '800px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const [pipelineRuns, setPipelineRuns] = useState([])
  const [githubPipelineRuns, setGithubPipelineRuns] = useState([])
  const [salaryPipelineRuns, setSalaryPipelineRuns] = useState([])
  const [aiAgentPipelineRuns, setAiAgentPipelineRuns] = useState([])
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
  useEffect(() => {
    fetch(`${API_BASE}/api/pipeline-runs/?pipeline=github_trends`)
      .then((res) => res.json())
      .then(setGithubPipelineRuns)
      .catch(() => {})
  }, [])
  useEffect(() => {
    fetch(`${API_BASE}/api/pipeline-runs/?pipeline=salary_pipeline`)
      .then((res) => res.json())
      .then(setSalaryPipelineRuns)
      .catch(() => {})
  }, [])
  useEffect(() => {
    fetch(`${API_BASE}/api/pipeline-runs/?pipeline=ai_dataeng_trends`)
      .then((res) => res.json())
      .then(setAiAgentPipelineRuns)
      .catch(() => {})
  }, [])
  useEffect(() => {
    fetch(`${API_BASE}/api/pipeline-runs/?pipeline=job_market`)
      .then((res) => res.json())
      .then(setPipelineRuns)
      .catch(() => {})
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
    } catch {
      setContactStatus('error')
    } finally {
      setSending(false)
      setTimeout(() => setContactStatus(null), 4000)
    }
  }

  return (
    <>
      <SiteExtras />
      <SiteNav />

      <header className="hx" id="main-content" tabIndex={-1}>
        <div className="hx-bg" aria-hidden="true" />
        <div className="hx-inner">
          <div className="hx-copy">
            <span className="hx-badge"><i aria-hidden="true" /> Data Engineer · AI Data Engineer (WIP)</span>
            {(() => {
              const words = headlineMain.trim().split(' ')
              const highlighted = words.slice(-2).join(' ')
              const rest = words.slice(0, -2).join(' ')
              return <h1 className="hx-title">{rest} <span className="grad">{highlighted}</span></h1>
            })()}
            {(() => {
              const text = (subtext || '').trim()
              const m = text.length > 170 ? text.match(/^(.+?[.!?])\s+([\s\S]+)$/) : null
              const lede = m ? m[1] : text
              const more = m ? m[2] : ''
              return (
                <div className="hx-intro">
                  <p className="hx-lede">{lede}</p>
                  {more && (
                    <>
                      <p id="hx-more" className={`hx-more${heroOpen ? ' open' : ''}`}>{more}</p>
                      <button type="button" className="hx-toggle" aria-expanded={heroOpen} aria-controls="hx-more" onClick={() => setHeroOpen(!heroOpen)}>
                        {heroOpen ? 'Show less' : 'Read more'} <HxChevron size={14} />
                      </button>
                    </>
                  )}
                </div>
              )
            })()}
            <div className="hx-cta">
              <button type="button" className="hx-btn primary" onClick={() => window.dispatchEvent(new Event('open-chat-widget'))}><MessageCircle size={16} /> Talk to Assistant</button>
              <a href="#explorer" className="hx-btn" onClick={(e) => { e.preventDefault(); window.dispatchEvent(new CustomEvent('carousel-jump', { detail: { index: 2 } })) }}><BarChart3 size={16} /> Explore Data</a>
            </div>
            <div className="hx-quick" aria-label="Jump to">
              <a href="#explorer" onClick={(e) => { e.preventDefault(); window.dispatchEvent(new CustomEvent('carousel-jump', { detail: { index: 6 } })) }}><Newspaper size={14} /> DE &amp; AI News <HxArrow size={13} /></a>
              <a href="#explorer" onClick={(e) => { e.preventDefault(); window.dispatchEvent(new CustomEvent('carousel-jump', { detail: { index: 7 } })) }}><FileSearch size={14} /> AI &amp; DE Research <HxArrow size={13} /></a>
            </div>
            <HeroStats />
          </div>

          <aside className="hx-side" aria-label="Profile">
            <div className="hx-card">
              <div className="hx-ava">
                {profilePhoto ? (
                  <img src={profilePhoto} alt="Aakash Manandhar" className="hx-photo" width="124" height="124" decoding="async" fetchPriority="high" />
                ) : (
                  <div className="hx-photo hx-initials">AM</div>
                )}
              </div>
              <h2 className="hx-name">Aakash Manandhar</h2>
              <p className="hx-role">Data Engineer</p>
              <span className={`hx-status is-${status}`}><i aria-hidden="true" />{status === 'active' ? 'Active' : status === 'offline' ? 'Offline' : 'Do Not Disturb'}</span>
              <div className="hx-tech" role="list" aria-label="Core tools">
                {[
                  ['/icons/python.svg', 'Python'], ['/icons/sql.svg', 'PostgreSQL'], ['/icons/azure.svg', 'Microsoft Azure'],
                  ['/icons/fabric.svg', 'Microsoft Fabric'], ['/icons/dbt.webp', 'dbt'], ['/icons/databricks.svg', 'Databricks'],
                  ['/icons/gcp.svg', 'Google Cloud'], ['/icons/terraform.svg', 'Terraform'], ['/icons/docker-logo.svg', 'Docker'],
                  ['/icons/airflow.svg', 'Apache Airflow'], ['/icons/snowflake.svg', 'Snowflake'], ['/icons/apachespark.svg', 'PySpark (Apache Spark)'],
                ].map(([src, name]) => (
                  <span key={name} className="hx-chip" role="listitem" title={name} data-initial={name.slice(0, 2)}><img src={src} alt={name} width="22" height="22" loading="lazy" decoding="async" onError={(e) => e.currentTarget.parentElement.classList.add('is-broken')} /></span>
                ))}
              </div>
              <div className="hx-links">
                <a href="https://github.com/aakashmanandhar" target="_blank" rel="noopener noreferrer"><Github size={15} /> GitHub</a>
                <a href="https://www.linkedin.com/in/aakashmanandhar/" target="_blank" rel="noopener noreferrer"><Linkedin size={15} /> LinkedIn</a>
                <a href="#contact"><Mail size={15} /> Message</a>
              </div>
            </div>
            {nowBuilding && (
              <div className="hx-now">
                <span className="hx-now-ic"><Wrench size={18} /></span>
                <div>
                  <span className="hx-now-label"><Sparkles size={11} /> Now building <i aria-hidden="true" /></span>
                  <p>{nowBuilding}</p>
                </div>
              </div>
            )}
          </aside>
        </div>
        <HeroFlow />
      </header>

      <section className="lx" aria-labelledby="lx-h">
        <div className="lx-head">
          <div className="lx-title">
            <span className="analytics-kicker"><Sparkles size={11} /> LIVE ANALYTICS</span>
            <h2 id="lx-h">Data engineering, tracked in real time</h2>
            <p>Eight views into how DE careers and tooling are actually evolving, refreshed automatically by live ELT and ML pipelines.</p>
          </div>
          {(activeSlide === 3 || activeSlide === 4) && (
            <p className="lx-snapshot" aria-live="polite">
              <BarChart3 size={14} /> {activeSlide === 3 ? '2016–2025' : '2026'} survey data: a fixed snapshot, not refreshed by a live pipeline.
            </p>
          )}
        </div>

        <PipelineHeartbeat items={[
          { name: 'Salary', runs: salaryPipelineRuns },
          { name: 'GitHub Trends', runs: githubPipelineRuns },
          { name: 'Job Market', runs: pipelineRuns },
          { name: 'AI Research', runs: aiAgentPipelineRuns },
        ]} />

        <div className="lx-tabs" role="group" aria-label="Choose an analytics view">
          {[
            { icon: <DollarSign size={16} />, label: 'Salary Intelligence', idx: 0 },
            { icon: <Github size={16} />, label: 'GitHub Trends', idx: 1 },
            { icon: <Globe2 size={16} />, label: 'AI Adoption', idx: 2 },
            { icon: <History size={16} />, label: 'Historical Survey', idx: 3 },
            { icon: <Users size={16} />, label: 'Community Survey', idx: 4 },
            { icon: <Package size={16} />, label: 'OSS Landscape', idx: 5 },
            { icon: <Newspaper size={16} />, label: 'News & Sentiment', idx: 6 },
            { icon: <Bot size={16} />, label: 'AI & DE Research', idx: 7 },
          ].map((item) => (
            <button
              key={item.idx}
              type="button"
              className={`lx-tab${activeSlide === item.idx ? ' on' : ''}`}
              aria-pressed={activeSlide === item.idx}
              onClick={() => window.dispatchEvent(new CustomEvent('carousel-jump', { detail: { index: item.idx } }))}
            >
              {item.icon}<span>{item.label}</span>
            </button>
          ))}
        </div>
      </section>
      <Carousel
        labels={['Salary Intelligence', 'GitHub Trends', 'AI Adoption', 'Historical Survey', 'Community Survey', 'OSS Landscape', 'News & Sentiment', 'AI & DE Research']}
        onSlideChange={setActiveSlide}
        slides={[
          
          slidesNear ? <Suspense key="salary-trends" fallback={slideFallback}><SalaryTrendsSlide /></Suspense> : <SlideSkeleton key="salary-trends" label="Loading view…" />,
          slidesNear ? <Suspense key="github-trends" fallback={slideFallback}><GitHubTrendsSlide /></Suspense> : <SlideSkeleton key="github-trends" label="Loading view…" />,
          slidesNear ? <Suspense key="gis-ai-map" fallback={slideFallback}><GisAiMapSlide /></Suspense> : <SlideSkeleton key="gis-ai-map" label="Loading view…" />,
          slidesNear ? <Suspense key="so-survey" fallback={slideFallback}><SoSurveySlide /></Suspense> : <SlideSkeleton key="so-survey" label="Loading view…" />,
          slidesNear ? <Suspense key="org-archetype" fallback={slideFallback}><OrgArchetypeSlide /></Suspense> : <SlideSkeleton key="org-archetype" label="Loading view…" />,
          slidesNear ? <Suspense key="oss-landscape" fallback={slideFallback}><OssLandscapeSlide /></Suspense> : <SlideSkeleton key="oss-landscape" label="Loading view…" />,
          slidesNear ? <Suspense key="news-intelligence" fallback={slideFallback}><NewsIntelligenceSlide /></Suspense> : <SlideSkeleton key="news-intelligence" label="Loading view…" />,
          slidesNear ? <Suspense key="ai-agent-pipeline" fallback={slideFallback}><AIAgentPipelineSlide /></Suspense> : <SlideSkeleton key="ai-agent-pipeline" label="Loading view…" />,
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
        <h2 className="section-title">About</h2>
        <div className="about-row">
          <p>{aboutText}</p>
        </div>
      </section>

      <section className="contact-section" id="contact">
        <h2 className="section-title">Contact</h2>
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
            <Link to="/analytics">Visitor analytics</Link>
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
