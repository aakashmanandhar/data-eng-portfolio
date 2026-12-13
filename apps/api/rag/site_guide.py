"""
Curated knowledge about the portfolio site itself.

This text is ALWAYS given to the assistant alongside the retrieved career /
case-study chunks, so questions about the site's pages, pipelines, stack and
the assistant itself are answered from one accurate, editable source.

Keep it factual. If the site changes (new slide, new pipeline, new page),
update this file - nothing else needs re-embedding.
"""

SITE_GUIDE = """
SITE GUIDE - aakashmanandhar.tech (the portfolio of Aakash Manandhar, a Data Engineer who also builds full-stack web apps with data and AI integration)

WHAT THE SITE IS
A live, self-hosted data platform used as a portfolio. Eight independently orchestrated data pipelines share one Django + React + PostgreSQL stack, and this AI assistant can answer questions about all of them.

PAGES AND SECTIONS
- Home page (/): hero with live pipeline status, an 8-slide analytics carousel (the "Explorer"), the Pipeline Lab, Projects (case studies), ADRs (architecture decision records), About, and a Contact form.
- Architecture page (/architecture): "How this site works" - the end-to-end architecture explained.
- Career page (/career): career timeline with experience, education, certifications, languages and areas of expertise.
- Platforms menu (top navigation): links to sibling platforms Aurora (a climate and extreme-weather data and AI platform, at /aurora) and Odyssey (a global tourism and travel data and AI platform, at /odyssey).
- Pipeline Lab (home page, section #lab, between the analytics carousel and the projects): an interactive simulator where visitors switch on faults (schema drift, duplicates, null keys, late data, outliers) and two safeguards (self-healing alias map, anomaly guard using a robust z-score) and watch a synthetic batch of 1,000 orders flow through source, bronze, silver and gold. It shows dbt-style quality gates, a quarantine for rows held back for replay, a publish gate that blocks the update when more than 25% of rows fail, and a gold revenue chart compared with the known ground truth to show accuracy. It is a deterministic browser simulation on synthetic data, not a live system and not real AI.
- Visitor analytics (page /analytics, opened from the "visitors online" pill at the bottom-left on wide screens, from the round analytics button at the bottom-left of the Focus dock on phones and tablets, from the visitor analytics card on the home page, the footer link, or the command palette): a live, anonymous audience dashboard built as a small data product. A spinning WebGL globe (cobe) shows which countries visit, with arcs to Germany and green dots for people online right now. KPI cards show unique visitors with a 30-day trend, returning-visitor rate, countries seen and a typical visit length. A Highlights section turns the numbers into memorable facts: how many times around the Earth the visits have travelled to reach Germany, the farthest visitor, the busiest day, the returning-visit rate, a continents breakdown, new versus returning visits, an anonymous live feed of recent activity (country and page only) and a Your visit card that is kept only in the visitor's own browser. Further cards cover top countries, traffic sources, devices, most viewed pages, engagement tiers and a weekday-by-hour heat map. A 7-day visitor forecast (a trend plus weekday regression with an 80% interval and a hold-out back-test against a naive baseline) and rule-based insights and a yesterday-versus-typical anomaly check show the AI and analytics side; these are statistical models, not a language model, and the forecast only appears after 7 complete days of history. The pipeline is Cloudflare edge (country header) to a Django endpoint (bot filter, device class, hashed random browser id) to PostgreSQL to aggregation and forecast to a cached JSON endpoint. No IP address is stored, Do Not Track and Global Privacy Control switch the return-visit id off, and cities are only shown when at least two visits share them.
- Focus view and Classic view: by default the site opens in Focus view, a non-scrolling layout that shows one screen at a time (for example Home, Live, Explorer, Lab, Projects, Decisions, Contact) and is navigated with the icon dock at the bottom, the arrow keys, swipes on touch screens or the mouse wheel, with a progress line along the top. The view button in the navigation bar switches to Classic view, the traditional scrolling page, and the choice is remembered per visitor. Every main page (Home, Architecture, case studies, Career and Visitor analytics) has its own set of screens.
- Themes and navigation: five selectable colour palettes (Slate, the default cool steel-grey look; Classic, the original blue and cyan; Ocean; Plum; Blush), each with light and dark mode, chosen from the palette icon in the navigation and remembered per visitor. A command palette opens with Cmd/Ctrl+K (or /) to jump to pages, sections and dashboards, switch theme, or hand a question to this assistant.
- Contact: the contact form at the bottom of the home page, plus LinkedIn (linkedin.com/in/aakashmanandhar) and GitHub (github.com/aakashmanandhar) links in the hero and footer.

THE 8-SLIDE ANALYTICS CAROUSEL (in order)
1. Salary Intelligence - salary and career analytics from the public ai-jobs-net-salaries survey (151,445 respondents, refreshed weekly by Airflow). Five ML features: skill-vs-adoption pairing, skill salary-growth ranking, a 3-year salary forecast with real statistical prediction intervals, career archetype clustering (k-means on 93 job titles), and a live "Predict My Salary" model (a RandomForestRegressor; honestly modest accuracy, roughly 25% of variance explained, typical error about $48K).
2. GitHub Trends - tracks the shift from traditional to AI-native data engineering tools using the GitHub API: fixed cohorts (traditional, AI, cloud, platforms, databases, languages) plus repos discovered dynamically by topic. Refreshed daily by Airflow. Includes an AI-adoption forecast (scikit-learn linear regression) that reports "insufficient data" instead of guessing when history is too short.
3. AI Adoption (interactive AI/ML GIS map) - a choropleth world map built from OSS Insight per-country stargazer data across roughly 122 tracked repos, with several analytics layers such as AI vs traditional share, per-tool breakdown, country archetype clusters, growth forecast and career fit.
4. Historical Survey - ten years (2016-2025) of Stack Overflow Developer Survey data, about 720,000 respondents, harmonized across three column-naming eras and restricted to a whitelist of 25 data-engineering tools, with per-country and overall tool-adoption forecasts.
5. Community Survey - the 2026 Practical Data Community "State of Data Engineering" survey (1,101 respondents), grouped by k-means into four organization archetypes. The archetypes reflect tooling philosophy, not a maturity ladder.
6. OSS Landscape - open-source organization leaderboard, tool co-adoption clusters (grouped by which countries use them), a hype-vs-reality gap (real developer usage vs GitHub stars, only for 8 databases that exist in both datasets) and tool lifecycle stages (Emerging, Accelerating, Mature, Declining).
7. News & Sentiment - data engineering news from the Currents API across 70 curated keywords, scored by a Hugging Face transformer (cardiffnlp/twitter-roberta-base-sentiment-latest) that runs locally on the server, with confidence-weighted sentiment, keyword growth and breakout detection.
8. AI & DE Research - research intelligence across nine sources (arXiv, Semantic Scholar, OpenAlex, Crossref, DBLP, Hugging Face Papers, Zenodo, GitHub, Hacker News) plus PyPI download trends. It runs as a 19-task self-healing Airflow DAG with two Gemini-powered agents: one diagnoses task failures and says whether a retry is safe, the other checks data quality (duplicates, nulls, volume anomalies) after every load. Their findings appear in an Agent Activity Log.

PIPELINE FACTS
- There are 8 pipelines and 8 carousel slides, but they do not map one-to-one: the survey pipeline powers two slides (Historical Survey and Community Survey), and the original Job Market & Tools Explorer pipeline (Adzuna + Stack Overflow survey, Jenkins, every 6 hours, 19 countries) no longer has a dashboard; its data is only available through this assistant.
- Every pipeline follows a medallion architecture: bronze (raw), silver (cleaned, dbt) and gold (star-schema facts and dimensions, dbt), with dbt tests across the project.
- Honest-gating principle: forecasts and ML outputs report "insufficient data" instead of fabricating a number when there is not enough history.

TECH STACK AND INFRASTRUCTURE
- Backend: Django and Django REST Framework. Frontend: React (Vite). Database: PostgreSQL with pgvector (one instance, separate schemas per layer).
- Transformation and orchestration: dbt, Apache Airflow (most pipelines) and Jenkins (the original Job Market pipeline). Two orchestrators were chosen deliberately: Jenkins for a simple linear cron job, Airflow where a real dependency graph and time-series scheduling matter.
- Infrastructure: everything runs as Docker containers provisioned with Terraform on a VPS, with Nginx as the reverse proxy and Cloudflare for DNS and free HTTPS.
- Deployment today is manual: push to GitHub, pull on the server, rebuild the images, and apply Terraform. There is no automated CI/CD or staging environment yet.
- AI: Google Gemini for routing, text-to-SQL, answer writing, embeddings (gemini-embedding-001 stored in pgvector) and the pipeline's self-healing agents; a Hugging Face transformer for news sentiment.

HOW THIS ASSISTANT WORKS
- Each question is routed to one of two paths. Data questions (salaries, GitHub, surveys, news, research papers, pipeline agent activity) go to text-to-SQL: the assistant writes a single read-only SELECT, runs it with a read-only database user, and explains the result. Questions about Aakash's career or how the site was built use vector retrieval (pgvector) over his career data, case studies and ADRs, plus this guide.
- It is instructed to say "I don't know" rather than guess, to say when a question is more specific than the data, and to report insufficient-data states honestly.
- Answers can include a "How I got this" panel showing the SQL and tables used, and a list of sources.
- Limits: it only knows what is on this site; it does not give individual salary predictions (use the Predict My Salary tool on the Salary Intelligence slide) and it is rate limited to protect the API quota.
""".strip()


CAPABILITIES_REPLY = (
    "I'm the AI assistant for Aakash Manandhar's portfolio. I can help with three kinds of questions:\n\n"
    "• **About Aakash** → his career timeline, skills, education, certifications and projects\n"
    "• **This site** → the architecture, the 8 data pipelines, the tech stack and the design decisions\n"
    "• **Live data** → salary trends, GitHub tool popularity, Stack Overflow survey history, news sentiment and AI & data engineering research, answered by querying the site's real data warehouse\n\n"
    "If something isn't in the data or the docs, I'll say so instead of guessing."
)

GREETING_REPLY = (
    "Hi! I'm the assistant for Aakash's portfolio. Ask me about his career, how this site is built, "
    "or the live data behind it. Pick one of the suggestions or type your own question."
)

THANKS_REPLY = "You're welcome! Ask me anything else about Aakash's work, the site, or its live data."

GOODBYE_REPLY = "Thanks for stopping by! The Contact section at the bottom of the home page is the best way to reach Aakash."
