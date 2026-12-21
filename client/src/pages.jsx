import { lazy, Suspense, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, BadgeCheck, Bell, Check, ChevronRight,
  CircleAlert, ClipboardList, Clock3, FilePlus2, Filter, MapPin, Search, ShieldCheck,
  ThumbsUp, Users, Wrench
} from 'lucide-react'
import { useAuth } from './auth/useAuth'
import api, { API_ORIGIN, getErrorMessage } from './services/api'
import { EmptyState, FieldError, PageHeading } from './components/Shared'
const LocationPicker = lazy(() => import('./components/LocationMap').then((module) => ({ default: module.LocationPicker })))
const ComplaintMap = lazy(() => import('./components/LocationMap').then((module) => ({ default: module.ComplaintMap })))

const roleHome = (role) => role === 'admin' ? '/admin' : role === 'official' ? '/official' : '/dashboard-citizen'
const formatDate = (date) => date ? new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Recently'
const statusClass = (status = '') => status.toLowerCase().replaceAll(' ', '-')

function StatusPill({ status }) {
  return <span className={`status-pill status-${statusClass(status)}`}><span />{status || 'Submitted'}</span>
}

function StatTile({ label, value, icon: Icon, tone = 'green' }) {
  return <div className={`stat-tile tone-${tone}`}><div className="stat-top"><span>{label}</span><Icon size={18} /></div><strong>{value ?? '—'}</strong></div>
}

function ComplaintCard({ complaint, showSupport = false, onUpvote }) {
  const upvotes = complaint.upvotes ?? complaint.upvotedBy?.length ?? 0
  return (
    <article className="complaint-card">
      <div className="complaint-card-top"><span className="category-label">{complaint.category || 'Civic issue'}</span><StatusPill status={complaint.status} /></div>
      <Link to={`/complaints/${complaint._id || complaint.reference}`} className="complaint-title">{complaint.title}</Link>
      <p className="complaint-summary">{complaint.description}</p>
      <div className="complaint-meta"><span><MapPin size={14} />{complaint.location?.address || 'Bengaluru'}</span><span><Clock3 size={14} />{formatDate(complaint.createdAt)}</span></div>
      <div className="complaint-card-bottom"><span className="reference-code">{complaint.reference || 'Report'}</span>
        {showSupport ? <button className="support-button" onClick={() => onUpvote(complaint)}><ThumbsUp size={15} />{upvotes} support</button> : <Link className="text-link" to={`/complaints/${complaint._id || complaint.reference}`}>View report <ArrowRight size={14} /></Link>}
      </div>
    </article>
  )
}

export function LandingPage() {
  const [complaints, setComplaints] = useState([])
  const [announcements, setAnnouncements] = useState([])
  const [error, setError] = useState('')
  useEffect(() => {
    Promise.all([api.get('/complaints?limit=3'), api.get('/announcements')])
      .then(([reports, notices]) => { setComplaints(reports.data.complaints); setAnnouncements(notices.data.announcements.slice(0, 2)) })
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  return (
    <>
      <section className="hero-section">
        <div className="hero-copy">
          <p className="eyebrow"><span className="live-dot" />A civic platform for Bengaluru</p>
          <h1>Small reports.<br /><em>Better streets.</em></h1>
          <p className="hero-description">Make local issues visible, follow every update, and help your neighbourhood get the attention it deserves.</p>
          <div className="hero-actions"><Link className="button button-green" to="/complaints/new">Report an issue <ArrowRight size={17} /></Link><Link className="button button-light" to="/complaints">Track a report <ArrowDownRight size={17} /></Link></div>
          <div className="hero-note"><ShieldCheck size={16} />Transparent updates from report to resolution</div>
        </div>
        <div className="hero-art" aria-label="Illustration of Bengaluru neighbourhood">
          <div className="art-sun" /><div className="art-cloud cloud-one" /><div className="art-cloud cloud-two" />
          <div className="art-city"><div className="tower"><i /><i /><i /><i /></div><div className="building"><i /><i /><i /><i /><i /><i /></div><div className="house"><span /></div></div>
          <div className="art-road"><span className="road-line" /><span className="road-pin"><MapPin size={21} /></span></div>
          <div className="art-label"><span className="live-dot" />Your ward, in view</div>
          <span className="art-stamp">ಬೆಂಗಳೂರು<br />Namma ooru</span>
        </div>
      </section>

      <section className="how-strip" aria-label="How NammaCity works">
        <div><span className="step-number">01</span><strong>Notice something?</strong><small>Share the issue and where it is.</small></div>
        <ChevronRight className="step-chevron" size={18} />
        <div><span className="step-number">02</span><strong>Follow the progress</strong><small>Get updates as it moves along.</small></div>
        <ChevronRight className="step-chevron" size={18} />
        <div><span className="step-number">03</span><strong>See the difference</strong><small>Track it through to resolution.</small></div>
      </section>

      <section className="content-section">
        <div className="section-heading"><div><p className="eyebrow">From across the city</p><h2>Reports in the open.</h2><p>Public reports help neighbours see what is happening nearby.</p></div><Link className="text-link" to="/complaints">Explore all reports <ArrowRight size={15} /></Link></div>
        {error ? <div className="inline-notice"><CircleAlert size={18} />{error}</div> : complaints.length ? <div className="complaint-grid">{complaints.map((item) => <ComplaintCard key={item._id} complaint={item} />)}</div> : <EmptyState title="No public reports yet">When a report is submitted, it will appear here.</EmptyState>}
      </section>

      <section className="notice-section">
        <div className="notice-intro"><span className="notice-icon"><Bell size={20} /></span><div><p className="eyebrow">City notices</p><h2>Updates that matter.</h2><p>Announcements published by the NammaCity administration.</p></div><Link className="text-link" to="/announcements">All announcements <ArrowRight size={15} /></Link></div>
        <div className="notice-list">{announcements.length ? announcements.map((item) => <article className="notice-row" key={item._id}><time>{formatDate(item.createdAt)}</time><div><h3>{item.title}</h3><p>{item.content}</p></div><ArrowUpRight size={17} /></article>) : <div className="notice-empty">No announcements have been published yet.</div>}</div>
      </section>

      <section className="closing-cta"><div><p className="eyebrow">Your neighbourhood, your voice</p><h2>Better city services start with being heard.</h2></div><Link className="button button-dark" to="/complaints/new">Make your first report <ArrowRight size={16} /></Link></section>
    </>
  )
}

export function AboutPage() {
  return <section className="standard-page narrow-page"><p className="eyebrow">About NammaCity</p><h1>A clearer line between a civic issue and its resolution.</h1><p className="lead">NammaCity is a shared place for Bengaluru residents and civic teams to report local problems, coordinate action, and make progress easier to follow.</p><div className="about-steps">{[['01','Report with context','Add a description, category, location and optional photographs so the right team has what it needs.'],['02','A team takes a look','Reports are reviewed and assigned to an appropriate civic department.'],['03','Progress stays visible','Follow status changes and notes until the issue is marked resolved.']].map(([no,title,text]) => <article key={no}><span>{no}</span><div><h2>{title}</h2><p>{text}</p></div></article>)}</div><div className="inline-notice"><ShieldCheck size={19} />Public reports show civic issue details—not your account email or private profile data.</div></section>
}

export function LoginPage() {
  const { signIn, user } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { register: field, handleSubmit, formState: { errors } } = useForm()
  if (user) return <Navigate to={roleHome(user.role)} replace />
  const submit = async (values) => {
    setBusy(true); setError('')
    try { const account = await signIn(values); navigate(roleHome(account.role), { replace: true }) }
    catch (err) { setError(getErrorMessage(err)) }
    finally { setBusy(false) }
  }
  return <AuthPanel eyebrow="Welcome back" title="Good to see you." subtitle="Sign in to follow your reports and stay in the loop.">
    <form className="form-stack" onSubmit={handleSubmit(submit)} noValidate>
      <label>Email address<input type="email" autoComplete="email" placeholder="you@example.com" {...field('email', { required: 'Enter your email.' })} /><FieldError>{errors.email?.message}</FieldError></label>
      <label>Password<input type="password" autoComplete="current-password" placeholder="Your password" {...field('password', { required: 'Enter your password.' })} /><FieldError>{errors.password?.message}</FieldError></label>
      {error && <div className="form-alert"><CircleAlert size={17} />{error}</div>}
      <button className="button button-green button-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={16} /></button>
    </form>
    <p className="auth-switch">New to NammaCity? <Link to="/register">Create a citizen account</Link></p>
  </AuthPanel>
}

export function RegisterPage() {
  const { register: createAccount, user } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { register: field, handleSubmit, formState: { errors } } = useForm()
  if (user) return <Navigate to={roleHome(user.role)} replace />
  const submit = async (values) => {
    setBusy(true); setError('')
    try { await createAccount(values); navigate('/dashboard', { replace: true }) }
    catch (err) { setError(getErrorMessage(err)) }
    finally { setBusy(false) }
  }
  return <AuthPanel eyebrow="Join the neighbourhood" title="Let’s make it better." subtitle="Create a citizen account to report issues and follow what happens next.">
    <form className="form-stack" onSubmit={handleSubmit(submit)} noValidate>
      <label>Your name<input autoComplete="name" placeholder="Name as you’d like it shown" {...field('name', { required: 'Enter your name.' })} /><FieldError>{errors.name?.message}</FieldError></label>
      <label>Email address<input type="email" autoComplete="email" placeholder="you@example.com" {...field('email', { required: 'Enter your email.' })} /><FieldError>{errors.email?.message}</FieldError></label>
      <label>Phone <span className="optional-label">optional</span><input type="tel" autoComplete="tel" placeholder="+91" {...field('phone')} /></label>
      <label>Password<input type="password" autoComplete="new-password" placeholder="At least 8 characters" {...field('password', { required: 'Create a password.', minLength: { value: 8, message: 'Use at least 8 characters.' } })} /><FieldError>{errors.password?.message}</FieldError></label>
      {error && <div className="form-alert"><CircleAlert size={17} />{error}</div>}
      <button className="button button-green button-full" disabled={busy}>{busy ? 'Creating account…' : 'Create citizen account'} <ArrowRight size={16} /></button>
    </form>
    <p className="auth-switch">Already registered? <Link to="/login">Sign in</Link></p>
  </AuthPanel>
}

function AuthPanel({ eyebrow, title, subtitle, children }) {
  return <section className="auth-page"><div className="auth-aside"><p className="eyebrow">NAMMACITY / BENGALURU</p><h2>Your city.<br /><em>Your say.</em></h2><p>A civic platform to report local issues, track action and make neighbourhood progress visible.</p><span className="aside-line" /></div><div className="auth-form-panel"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="auth-subtitle">{subtitle}</p>{children}</div></section>
}

export function DashboardRedirect() {
  const { user } = useAuth()
  return <Navigate to={roleHome(user?.role)} replace />
}

export function CitizenDashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [complaints, setComplaints] = useState([])
  const [error, setError] = useState('')
  useEffect(() => {
    Promise.all([api.get('/complaints/my/stats'), api.get('/complaints/my?limit=4')])
      .then(([summary, recent]) => { setStats(summary.data.stats); setComplaints(recent.data.complaints) })
      .catch((err) => setError(getErrorMessage(err)))
  }, [])
  return <section className="dashboard-page">
    <PageHeading eyebrow="Citizen workspace" title={`Good day, ${user?.name?.split(' ')[0] || 'neighbour'}.`} description="Here’s what’s happening with your reports." action={<Link className="button button-green" to="/complaints/new"><FilePlus2 size={17} />New report</Link>} />
    {error && <div className="form-alert"><CircleAlert size={17} />{error}</div>}
    <div className="stat-grid"><StatTile label="All reports" value={stats?.total} icon={ClipboardList} /><StatTile label="Needs attention" value={stats?.active} icon={Clock3} tone="orange" /><StatTile label="Resolved" value={stats?.resolved} icon={BadgeCheck} tone="blue" /></div>
    <div className="dashboard-columns"><section className="panel"><div className="panel-heading"><div><p className="eyebrow">Your activity</p><h2>Recent reports</h2></div><Link className="text-link" to="/my-complaints">View history <ArrowRight size={14} /></Link></div>
      {complaints.length ? <div className="compact-list">{complaints.map((item) => <CompactComplaint key={item._id} complaint={item} />)}</div> : <EmptyState title="Nothing to track just yet">Your submitted reports and their progress will show up here.</EmptyState>}
    </section><section className="panel panel-warm"><div className="panel-heading"><div><p className="eyebrow">Good to know</p><h2>Every detail helps.</h2></div><MapPin size={19} /></div><p className="panel-copy">A clear location and a short description help the right civic team understand what needs attention.</p><Link className="button button-dark" to="/complaints/new">Report an issue <ArrowRight size={15} /></Link><div className="panel-note"><ShieldCheck size={15} />Your contact details stay private.</div></section></div>
  </section>
}

function CompactComplaint({ complaint }) {
  return <Link className="compact-complaint" to={`/complaints/${complaint._id}`}><span className="compact-icon"><ClipboardList size={17} /></span><span className="compact-main"><strong>{complaint.title}</strong><small>{complaint.reference} · {formatDate(complaint.updatedAt || complaint.createdAt)}</small></span><StatusPill status={complaint.status} /><ChevronRight size={16} /></Link>
}

export function ComplaintsPage({ mine = false }) {
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [submittedSearch, setSubmittedSearch] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    let active = true
    const params = new URLSearchParams({ limit: '30' })
    if (submittedSearch) params.set('search', submittedSearch)
    if (status) params.set('status', status)
    api.get(`${mine ? '/complaints/my' : '/complaints'}?${params}`)
      .then(({ data }) => { if (active) setItems(data.complaints) })
      .catch((err) => { if (active) setError(getErrorMessage(err)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [mine, status, submittedSearch, refresh])
  const support = async (item) => {
    try { await api.post(`/complaints/${item._id}/upvote`); setNotice('Your support has been recorded.'); setRefresh((value) => value + 1) }
    catch (err) { setNotice(getErrorMessage(err)) }
  }
  return <section className="standard-page">
    <PageHeading eyebrow={mine ? 'Your account' : 'Open civic reports'} title={mine ? 'Your report history.' : 'See what needs attention.'} description={mine ? 'Follow every report you’ve submitted, from review to resolution.' : 'Browse public reports across Bengaluru and follow the progress.'} action={user?.role === 'citizen' && <Link className="button button-green" to="/complaints/new"><FilePlus2 size={16} />Report an issue</Link>} />
    <div className="filter-bar"><form className="search-field" onSubmit={(event) => { event.preventDefault(); setError(''); setLoading(true); setSubmittedSearch(search.trim()) }}><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search reports or reference numbers" /><button aria-label="Search"><ArrowRight size={16} /></button></form><label className="select-field"><Filter size={16} /><select value={status} onChange={(event) => { setError(''); setLoading(true); setStatus(event.target.value) }}><option value="">All statuses</option>{['Submitted','Under Review','Assigned','In Progress','Resolved','Rejected'].map((value) => <option key={value}>{value}</option>)}</select></label></div>
    {notice && <div className="inline-notice"><Check size={17} />{notice}<button className="notice-dismiss" onClick={() => setNotice('')}>Dismiss</button></div>}
    {error && <div className="form-alert"><CircleAlert size={17} />{error}</div>}
    {loading ? <div className="page-loading"><span className="spinner" />Loading reports…</div> : items.length ? <div className="complaint-grid">{items.map((item) => <ComplaintCard key={item._id} complaint={item} showSupport={!mine && user?.role === 'citizen'} onUpvote={support} />)}</div> : <EmptyState title={mine ? 'No reports to show' : 'No reports match that search'}>{mine ? 'Start by reporting something that needs attention in your neighbourhood.' : 'Try a different search or status filter.'}{mine && <span className="empty-action"><Link className="button button-green" to="/complaints/new">Create a report</Link></span>}</EmptyState>}
  </section>
}

export function NewComplaintPage() {
  const navigate = useNavigate()
  const [pin, setPin] = useState(null)
  const [previews, setPreviews] = useState([])
  const [departments, setDepartments] = useState([])
  const [categories, setCategories] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { register: field, handleSubmit, setValue, formState: { errors } } = useForm()
  const imageRegistration = field('images', {
    validate: (files) => !files?.length ||
      (files.length <= 5 && [...files].every((file) =>
        ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= 5 * 1024 * 1024
      )) || 'Choose up to 5 JPEG, PNG, or WebP images under 5 MB each.'
  })
  useEffect(() => () => previews.forEach((preview) => URL.revokeObjectURL(preview.url)), [previews])
  useEffect(() => {
    Promise.all([api.get('/departments'), api.get('/categories')])
      .then(([deptResponse, categoryResponse]) => {
        setDepartments(deptResponse.data.departments)
        setCategories(categoryResponse.data.categories)
      })
      .catch((err) => setError(getErrorMessage(err)))
  }, [])
  const submit = async ({ title, description, category, department, location, visibility, images }) => {
    setBusy(true); setError('')
    const form = new FormData()
    form.append('title', title); form.append('description', description); form.append('category', category)
    form.append('location', location); form.append('visibility', visibility || 'public')
    if (department) form.append('department', department)
    if (pin) {
      form.append('latitude', String(pin.latitude))
      form.append('longitude', String(pin.longitude))
    }
    for (const file of images || []) form.append('images', file)
    try {
      const { data } = await api.post('/complaints', form)
      navigate(`/complaints/${data.complaint._id}`, { state: { created: true } })
    } catch (err) { setError(getErrorMessage(err)) }
    finally { setBusy(false) }
  }
  return <section className="standard-page form-page"><PageHeading eyebrow="New civic report" title="What needs attention?" description="Share a few details so your report can reach the right team." />
    <form className="submission-form" onSubmit={handleSubmit(submit)} noValidate>
      <div className="form-section"><span className="form-section-number">01</span><div><h2>Describe the issue</h2><p>Be clear and specific. Avoid including private information.</p></div></div>
      <label>Report title<input placeholder="e.g. Broken footpath near Indiranagar Metro" {...field('title', { required: 'Add a short title.', maxLength: { value: 120, message: 'Keep the title under 120 characters.' } })} /><FieldError>{errors.title?.message}</FieldError></label>
      <div className="form-two"><label>Issue category<select defaultValue="" {...field('category', { required: 'Choose a category.' })}><option value="" disabled>Select a category</option>{categories.map((item) => <option key={item._id}>{item.name}</option>)}</select><FieldError>{errors.category?.message}</FieldError></label>
        <label>Department <span className="optional-label">optional</span><select defaultValue="" {...field('department')}><option value="">Let the team review</option>{departments.map((dept) => <option key={dept._id} value={dept._id}>{dept.name}</option>)}</select></label></div>
      <label>What’s happening?<textarea rows="5" placeholder="Tell us what you noticed, when it started, and how it affects the area." {...field('description', { required: 'Add a description.', minLength: { value: 12, message: 'Please add a little more detail.' }, maxLength: { value: 5000, message: 'Keep the description under 5,000 characters.' } })} /><FieldError>{errors.description?.message}</FieldError></label>
      <label>Report visibility<select defaultValue="public" {...field('visibility')}><option value="public">Public — visible in the report explorer</option><option value="private">Private — visible to you and authorized city staff</option></select><small className="field-hint">Private reports are limited to you, administrators, and officials assigned to the report or its department.</small></label>
      <div className="form-section"><span className="form-section-number">02</span><div><h2>Where is it?</h2><p>Enter a nearby landmark or street address in Bengaluru.</p></div></div>
      <label>Location<input placeholder="e.g. 12th Main Road, Indiranagar" {...field('location', { required: 'Enter a location.' })} /><FieldError>{errors.location?.message}</FieldError></label>
      <Suspense fallback={<div className="map-unavailable">Loading map…</div>}>
        <LocationPicker value={pin} onChange={(coordinates) => {
          setPin(coordinates)
          setValue('latitude', coordinates.latitude)
          setValue('longitude', coordinates.longitude)
        }} />
      </Suspense>
      <label>Photographs <span className="optional-label">optional · up to 5 images, 5 MB each</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple {...imageRegistration} onChange={(event) => {
        imageRegistration.onChange(event)
        const selected = [...event.target.files].slice(0, 5).map((file) => ({ name: file.name, url: URL.createObjectURL(file) }))
        setPreviews(selected)
      }} /><FieldError>{errors.images?.message}</FieldError></label>
      {previews.length > 0 && <div className="upload-previews" aria-label="Selected image previews">{previews.map((preview) => <figure key={preview.url}><img src={preview.url} alt={`Preview: ${preview.name}`} /><figcaption>{preview.name}</figcaption></figure>)}</div>}
      {error && <div className="form-alert"><CircleAlert size={17} />{error}</div>}
      <div className="form-submit-row"><p><ShieldCheck size={16} />Your account details won’t appear in the public report.</p><button className="button button-green" disabled={busy}>{busy ? 'Sending report…' : 'Submit report'} <ArrowRight size={16} /></button></div>
    </form>
  </section>
}

export function ComplaintDetailPage() {
  const { id } = useParams()
  const [complaint, setComplaint] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const { user } = useAuth()
  useEffect(() => { api.get(`/complaints/${id}`).then(({ data }) => setComplaint(data.complaint)).catch((err) => setError(getErrorMessage(err))) }, [id])
  const upvote = async () => {
    try { const { data } = await api.post(`/complaints/${complaint._id}/upvote`); setNotice(data.message); setComplaint((current) => ({ ...current, upvotes: data.upvotes })) }
    catch (err) { setNotice(getErrorMessage(err)) }
  }
  if (error) return <section className="standard-page"><div className="form-alert"><CircleAlert size={18} />{error}</div><Link className="text-link" to="/complaints">Back to reports</Link></section>
  if (!complaint) return <div className="page-loading"><span className="spinner" />Loading report…</div>
  return <section className="standard-page detail-page">
    <Link className="back-link" to={user?.role === 'citizen' ? '/my-complaints' : '/complaints'}>← Back to reports</Link>
    <div className="detail-layout"><article className="detail-main">
      <div className="detail-kicker"><span className="reference-code">{complaint.reference}</span><StatusPill status={complaint.status} /></div>
      <h1>{complaint.title}</h1><p className="detail-description">{complaint.description}</p>
      <div className="detail-facts"><span><MapPin size={16} />{complaint.location?.address}</span><span><Clock3 size={16} />Reported {formatDate(complaint.createdAt)}</span><span>{complaint.category}</span></div>
      <Suspense fallback={<div className="map-unavailable">Loading map…</div>}>
        <ComplaintMap latitude={complaint.location?.latitude} longitude={complaint.location?.longitude} />
      </Suspense>
      {complaint.images?.length > 0 && <div className="image-gallery">{complaint.images.map((image) => <img key={image} src={image.startsWith('/uploads') ? `${API_ORIGIN}${image}` : image} alt="Civic issue submitted with this report" loading="lazy" />)}</div>}
      <section className="timeline-section"><p className="eyebrow">Follow the work</p><h2>Progress timeline</h2>{complaint.updates?.length ? <ol className="timeline">{[...complaint.updates].reverse().map((update) => <li key={update._id}><span className="timeline-dot" /><div><div className="timeline-top"><strong>{update.status || 'Update'}</strong><time>{formatDate(update.createdAt)}</time></div><p>{update.note}</p><small>{update.author?.name || 'NammaCity team'}</small></div></li>)}</ol> : <p className="muted-copy">Updates will appear here as the report moves forward.</p>}</section>
    </article><aside className="detail-aside"><div className="panel"><p className="eyebrow">Community support</p><strong className="support-count">{complaint.upvotes ?? complaint.upvotedBy?.length ?? 0}</strong><p>people support this report</p>{user?.role === 'citizen' && <button className="button button-dark button-full" onClick={upvote}><ThumbsUp size={16} />Support this report</button>}{notice && <p className="aside-notice">{notice}</p>}</div><div className="panel panel-muted"><ShieldCheck size={20} /><h3>Your information stays yours.</h3><p>Public report details do not include your email or private account data.</p></div></aside></div>
  </section>
}

export function ProfilePage() {
  const { user, setUser } = useAuth()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { register: field, handleSubmit, formState: { errors } } = useForm({ defaultValues: { name: user?.name || '', phone: user?.phone || '' } })
  const submit = async (values) => {
    setBusy(true); setError(''); setMessage('')
    try { const { data } = await api.put('/users/profile', values); setUser(data.user); setMessage('Your profile has been updated.') }
    catch (err) { setError(getErrorMessage(err)) }
    finally { setBusy(false) }
  }
  return <section className="standard-page narrow-page"><PageHeading eyebrow="Account settings" title="Your profile." description="Manage the details connected to your citizen account." />
    <form className="submission-form" onSubmit={handleSubmit(submit)}><label>Name<input {...field('name', { required: 'Name is required.' })} /><FieldError>{errors.name?.message}</FieldError></label><label>Email address<input value={user?.email || ''} disabled /><small className="field-hint">Email changes are not available here.</small></label><label>Phone number<input type="tel" {...field('phone')} /></label><div className="profile-role">Account type <strong>{user?.role}</strong></div>{message && <div className="success-alert"><Check size={17} />{message}</div>}{error && <div className="form-alert"><CircleAlert size={17} />{error}</div>}<button className="button button-green" disabled={busy}>{busy ? 'Saving…' : 'Save changes'} <ArrowRight size={16} /></button></form>
  </section>
}

export function AnnouncementsPage() {
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  useEffect(() => { api.get('/announcements').then(({ data }) => setItems(data.announcements)).catch((err) => setError(getErrorMessage(err))) }, [])
  return <section className="standard-page narrow-page"><PageHeading eyebrow="From the city desk" title="Announcements." description="Service updates and notices published by NammaCity administrators." />{error && <div className="form-alert"><CircleAlert size={17} />{error}</div>}{items.length ? <div className="announcement-list">{items.map((item) => <article key={item._id}><time>{formatDate(item.createdAt)}{item.department?.name ? ` · ${item.department.name}` : ''}</time><h2>{item.title}</h2><p>{item.content}</p></article>)}</div> : <EmptyState title="No announcements yet">Published notices will appear here.</EmptyState>}</section>
}

export function OfficialDashboard() {
  const [stats, setStats] = useState(null)
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('')
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    Promise.all([api.get('/official/stats'), api.get(`/official/complaints?limit=30${filter ? `&status=${encodeURIComponent(filter)}` : ''}`)])
      .then(([summary, queue]) => { setStats(summary.data.stats); setItems(queue.data.complaints) })
      .catch((err) => setError(getErrorMessage(err)))
  }, [filter, refresh])
  const update = async (item, status, note) => {
    try { await api.patch(`/official/complaints/${item._id}/status`, { status, note }); setRefresh((value) => value + 1) }
    catch (err) { setError(getErrorMessage(err)) }
  }
  const resolve = async (item, notes, files) => {
    try {
      const form = new FormData()
      form.append('notes', notes)
      for (const file of files || []) form.append('images', file)
      await api.post(`/official/complaints/${item._id}/resolve`, form)
      setRefresh((value) => value + 1)
    }
    catch (err) { setError(getErrorMessage(err)) }
  }
  return <section className="dashboard-page"><PageHeading eyebrow="Department operations" title="Assigned work." description="Review reports within your department and keep residents informed." action={<div className="select-field"><Filter size={16} /><select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="">All statuses</option>{['Submitted','Under Review','Assigned','In Progress','Resolved'].map((status) => <option key={status}>{status}</option>)}</select></div>} />
    {error && <div className="form-alert"><CircleAlert size={17} />{error}</div>}
    <div className="stat-grid stat-grid-five"><StatTile label="Assigned" value={stats?.total} icon={ClipboardList} /><StatTile label="Needs review" value={stats?.submitted} icon={CircleAlert} tone="orange" /><StatTile label="Urgent open" value={stats?.urgent} icon={CircleAlert} tone="orange" /><StatTile label="In progress" value={stats?.inProgress} icon={Wrench} tone="blue" /><StatTile label="Resolved" value={stats?.resolved} icon={BadgeCheck} /></div>
    <div className="panel queue-panel"><div className="panel-heading"><div><p className="eyebrow">Work queue</p><h2>Reports to follow up</h2></div><span className="queue-count">{items.length} shown</span></div>
      {items.length ? <div className="official-queue">{items.map((item) => <OfficialComplaint key={item._id} complaint={item} onUpdate={update} onResolve={resolve} />)}</div> : <EmptyState title="No assigned reports">Reports assigned to your department will appear here.</EmptyState>}
    </div>
  </section>
}

function OfficialComplaint({ complaint, onUpdate, onResolve }) {
  const [note, setNote] = useState('')
  const [resolution, setResolution] = useState('')
  const [evidence, setEvidence] = useState([])
  const [busy, setBusy] = useState(false)
  const closed = ['Resolved','Rejected'].includes(complaint.status)
  const canReview = ['Submitted','Assigned'].includes(complaint.status)
  const canStart = ['Under Review','Assigned'].includes(complaint.status)
  return <article className="official-row"><div className="official-row-main"><div className="complaint-card-top"><span className="category-label">{complaint.reference} · {complaint.category}</span><StatusPill status={complaint.status} /></div><Link className="complaint-title" to={`/complaints/${complaint._id}`}>{complaint.title}</Link><p className="complaint-summary">{complaint.description}</p><div className="complaint-meta"><span><MapPin size={14} />{complaint.location?.address}</span><span>Reported by {complaint.citizen?.name || 'resident'}</span></div></div>
    {!closed && <div className="official-actions"><textarea rows="2" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Optional progress note" /><div className="action-line"><button className="button button-light button-small" disabled={busy || !canReview} onClick={async () => { setBusy(true); await onUpdate(complaint, 'Under Review', note); setBusy(false) }}>Review</button><button className="button button-light button-small" disabled={busy || !canStart} onClick={async () => { setBusy(true); await onUpdate(complaint, 'In Progress', note); setBusy(false) }}>Start work</button></div><input value={resolution} onChange={(event) => setResolution(event.target.value)} placeholder="Resolution note to close report" /><input type="file" accept="image/jpeg,image/png,image/webp" multiple aria-label="Resolution evidence photos" onChange={(event) => setEvidence([...event.target.files].slice(0, 5))} /><button className="button button-green button-small" disabled={busy || resolution.trim().length < 5} onClick={async () => { setBusy(true); await onResolve(complaint, resolution, evidence); setBusy(false) }}>Mark resolved <Check size={14} /></button></div>}
  </article>
}

export function AdminDashboard() {
  const [stats, setStats] = useState(null)
  const [complaints, setComplaints] = useState([])
  const [departments, setDepartments] = useState([])
  const [officials, setOfficials] = useState([])
  const [announcements, setAnnouncements] = useState([])
  const [categories, setCategories] = useState([])
  const [users, setUsers] = useState([])
  const [tab, setTab] = useState('overview')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [refresh, setRefresh] = useState(0)
  const { register: field, handleSubmit, reset, formState: { isSubmitting } } = useForm({ shouldUnregister: true })
  const load = () => Promise.all([
    api.get('/admin/stats'), api.get('/admin/complaints?limit=30'),
    api.get('/admin/departments'), api.get('/admin/users?role=official&status=active&limit=50'),
    api.get('/announcements?all=true', { headers: { Authorization: `Bearer ${localStorage.getItem('nammacity_token')}` } }),
    api.get('/admin/users?limit=30'), api.get('/admin/categories')
  ]).then(([summary, reports, depts, people, notices, allUsers, categoryResponse]) => {
    setStats(summary.data.stats); setComplaints(reports.data.complaints); setDepartments(depts.data.departments)
    setOfficials(people.data.users); setAnnouncements(notices.data.announcements); setUsers(allUsers.data.users)
    setCategories(categoryResponse.data.categories)
  }).catch((err) => setError(getErrorMessage(err)))
  useEffect(() => { load() }, [refresh])
  const assign = async (complaintId, officialId) => {
    setError(''); setMessage('')
    try { await api.patch(`/admin/complaints/${complaintId}/assign`, { officialId: officialId || null }); setMessage('Assignment saved.'); setRefresh((value) => value + 1) }
    catch (err) { setError(getErrorMessage(err)) }
  }
  const createOfficial = async (values) => {
    setError(''); setMessage('')
    try { await api.post('/admin/officials', values); setMessage('Official account created.'); reset(); setRefresh((value) => value + 1) }
    catch (err) { setError(getErrorMessage(err)) }
  }
  const createDepartment = async (values) => {
    setError(''); setMessage('')
    try { await api.post('/admin/departments', values); setMessage('Department created.'); reset(); setRefresh((value) => value + 1) }
    catch (err) { setError(getErrorMessage(err)) }
  }
  const createCategory = async (values) => {
    setError(''); setMessage('')
    try {
      await api.post('/categories', { name: values.categoryName, description: values.categoryDescription, department: values.categoryDepartment || null })
      setMessage('Category created.'); reset(); setRefresh((value) => value + 1)
    } catch (err) { setError(getErrorMessage(err)) }
  }
  const toggleDepartment = async (department) => {
    try {
      await api.put(`/admin/departments/${department._id}`, { active: !department.active })
      setRefresh((value) => value + 1)
    } catch (err) { setError(getErrorMessage(err)) }
  }
  const toggleCategory = async (category) => {
    try {
      await api.patch(`/categories/${category._id}`, { active: !category.active })
      setRefresh((value) => value + 1)
    } catch (err) { setError(getErrorMessage(err)) }
  }
  const createAnnouncement = async (values) => {
    setError(''); setMessage('')
    try { await api.post('/announcements', { ...values, published: true }); setMessage('Announcement published.'); reset(); setRefresh((value) => value + 1) }
    catch (err) { setError(getErrorMessage(err)) }
  }
  const removeAnnouncement = async (item) => {
    try {
      await api.delete(`/announcements/${item._id}`)
      setMessage('Announcement deleted.')
      setRefresh((value) => value + 1)
    } catch (err) { setError(getErrorMessage(err)) }
  }
  const setUserStatus = async (person) => {
    const status = person.status === 'active' ? 'suspended' : 'active'
    try { await api.patch(`/admin/users/${person._id}/status`, { status }); setMessage(`Account ${status}.`); setRefresh((value) => value + 1) }
    catch (err) { setError(getErrorMessage(err)) }
  }
  return <section className="dashboard-page">
    <PageHeading eyebrow="Platform administration" title="City control room." description="A live overview of reports, departments, and the people coordinating action." />
    {error && <div className="form-alert"><CircleAlert size={17} />{error}</div>}{message && <div className="success-alert"><Check size={17} />{message}<button className="notice-dismiss" onClick={() => setMessage('')}>Dismiss</button></div>}
    <div className="admin-tabs" role="tablist">{[['overview','Overview'],['assign','Assignments'],['people','People'],['departments','Departments'],['categories','Categories'],['notices','Announcements']].map(([key,label]) => <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)} role="tab" aria-selected={tab === key}>{label}</button>)}</div>
    {tab === 'overview' && <><div className="stat-grid stat-grid-four"><StatTile label="All reports" value={stats?.total} icon={ClipboardList} /><StatTile label="Awaiting action" value={(stats?.submitted || 0) + (stats?.underReview || 0) + (stats?.assigned || 0)} icon={Clock3} tone="orange" /><StatTile label="Resolved" value={stats?.resolved} icon={BadgeCheck} tone="blue" /><StatTile label="Resolution rate" value={stats ? `${stats.resolutionRate}%` : '—'} icon={ArrowUpRight} /></div>
      <div className="dashboard-columns"><section className="panel"><div className="panel-heading"><div><p className="eyebrow">Department view</p><h2>Reports by team</h2></div></div>{stats?.byDepartment?.length ? <div className="department-bars">{stats.byDepartment.map((dept) => <div className="bar-row" key={dept._id || 'unassigned'}><span>{dept.name}</span><div className="bar-track"><i style={{ width: `${stats.total ? Math.max(4, dept.total / stats.total * 100) : 0}%` }} /></div><strong>{dept.total}</strong><small>{dept.resolved} resolved</small></div>)}</div> : <p className="muted-copy">No complaint data is available yet.</p>}</section><section className="panel panel-warm"><div className="panel-heading"><div><p className="eyebrow">Recently reported</p><h2>Latest activity</h2></div><ClipboardList size={19} /></div>{stats?.recent?.length ? stats.recent.slice(0,5).map((item) => <Link className="recent-row" key={item._id} to={`/complaints/${item._id}`}><span><strong>{item.title}</strong><small>{item.reference} · {formatDate(item.createdAt)}</small></span><StatusPill status={item.status} /></Link>) : <p className="muted-copy">New public reports will appear here.</p>}</section></div></>}
    {tab === 'assign' && <section className="panel"><div className="panel-heading"><div><p className="eyebrow">Triage desk</p><h2>Assign reports to a team member</h2></div></div>{complaints.length ? <div className="assignment-list">{complaints.map((item) => <div className="assignment-row" key={item._id}><div><strong>{item.title}</strong><small>{item.reference} · {item.department?.name || 'Department not selected'}</small></div><StatusPill status={item.status} /><select aria-label={`Assign ${item.reference}`} value={item.assignedOfficial?._id || ''} onChange={(event) => assign(item._id, event.target.value)}><option value="">Unassigned</option>{officials.filter((person) => !item.department || person.department?._id === item.department?._id).map((person) => <option key={person._id} value={person._id}>{person.name} · {person.department?.name}</option>)}</select></div>)}</div> : <EmptyState title="No reports to assign">New reports will appear in this queue.</EmptyState>}</section>}
    {tab === 'people' && <div className="dashboard-columns"><section className="panel"><div className="panel-heading"><div><p className="eyebrow">Official accounts</p><h2>Create a team account</h2></div><Users size={19} /></div><form className="form-stack compact-form" onSubmit={handleSubmit(createOfficial)}><label>Full name<input {...field('name', { required: true })} required /></label><label>Email<input type="email" {...field('email', { required: true })} required /></label><label>Temporary password<input type="password" minLength="8" {...field('password', { required: true })} required /></label><label>Department<select {...field('department', { required: true })} required><option value="">Choose a department</option>{departments.map((dept) => <option key={dept._id} value={dept._id}>{dept.name}</option>)}</select></label><button className="button button-green" disabled={isSubmitting}>Create official <ArrowRight size={15} /></button></form></section><section className="panel"><div className="panel-heading"><div><p className="eyebrow">Account directory</p><h2>Citizens and officials</h2></div></div><div className="user-list">{users.map((person) => <div key={person._id} className="user-row"><span><strong>{person.name}</strong><small>{person.email} · {person.role}</small></span><button className={`small-status ${person.status}`} disabled={person.role === 'admin'} onClick={() => setUserStatus(person)}>{person.status}</button></div>)}</div></section></div>}
    {tab === 'departments' && <div className="dashboard-columns"><section className="panel"><div className="panel-heading"><div><p className="eyebrow">Service teams</p><h2>Departments</h2></div></div><div className="department-list">{departments.map((dept) => <div className="department-item" key={dept._id}><span className="department-symbol"><Wrench size={17} /></span><span><strong>{dept.name}</strong><small>{dept.code} · {dept.active ? 'Active' : 'Paused'}</small></span><button className="small-status" onClick={() => toggleDepartment(dept)}>{dept.active ? 'Pause' : 'Activate'}</button></div>)}</div></section><section className="panel"><div className="panel-heading"><div><p className="eyebrow">Expand the directory</p><h2>Add a department</h2></div></div><form className="form-stack compact-form" onSubmit={handleSubmit(createDepartment)}><label>Department name<input {...field('name', { required: true })} required placeholder="e.g. Public transport" /></label><label>Short code<input {...field('code', { required: true })} required placeholder="TRANSIT" /></label><label>Description<textarea rows="3" {...field('description')} /></label><button className="button button-green" disabled={isSubmitting}>Add department <ArrowRight size={15} /></button></form></section></div>}
    {tab === 'categories' && <div className="dashboard-columns"><section className="panel"><div className="panel-heading"><div><p className="eyebrow">Report classification</p><h2>Issue categories</h2></div></div><div className="department-list">{categories.map((category) => <div className="department-item" key={category._id}><span className="department-symbol"><Filter size={17} /></span><span><strong>{category.name}</strong><small>{category.department?.name || 'No department'} · {category.active ? 'Active' : 'Paused'}</small></span><button className="small-status" onClick={() => toggleCategory(category)}>{category.active ? 'Pause' : 'Activate'}</button></div>)}</div></section><section className="panel"><div className="panel-heading"><div><p className="eyebrow">Keep the list relevant</p><h2>Add a category</h2></div></div><form className="form-stack compact-form" onSubmit={handleSubmit(createCategory)}><label>Category name<input {...field('categoryName', { required: true })} required /></label><label>Description<textarea rows="3" {...field('categoryDescription')} /></label><label>Suggested department<select {...field('categoryDepartment')}><option value="">Choose later</option>{departments.filter((dept) => dept.active).map((dept) => <option key={dept._id} value={dept._id}>{dept.name}</option>)}</select></label><button className="button button-green" disabled={isSubmitting}>Add category <ArrowRight size={15} /></button></form></section></div>}
    {tab === 'notices' && <div className="dashboard-columns"><section className="panel"><div className="panel-heading"><div><p className="eyebrow">Publish an update</p><h2>New announcement</h2></div><Bell size={19} /></div><form className="form-stack compact-form" onSubmit={handleSubmit(createAnnouncement)}><label>Title<input {...field('title', { required: true })} required /></label><label>Message<textarea rows="5" {...field('content', { required: true })} required /></label><label>Department<select {...field('department')}><option value="">City-wide</option>{departments.map((dept) => <option key={dept._id} value={dept._id}>{dept.name}</option>)}</select></label><button className="button button-green" disabled={isSubmitting}>Publish announcement <ArrowRight size={15} /></button></form></section><section className="panel"><div className="panel-heading"><div><p className="eyebrow">Noticeboard</p><h2>Published updates</h2></div></div>{announcements.map((item) => <article className="notice-admin-row" key={item._id}><time>{formatDate(item.createdAt)}</time><strong>{item.title}</strong><p>{item.content}</p><button className="notice-remove" onClick={() => removeAnnouncement(item)}>Remove</button></article>)}</section></div>}
  </section>
}

export function NotFoundPage() {
  return <section className="standard-page not-found"><p className="eyebrow">404 / Not found</p><h1>This page has moved on.</h1><p>Let’s get you back to the city view.</p><Link className="button button-green" to="/">Return home <ArrowRight size={16} /></Link></section>
}
