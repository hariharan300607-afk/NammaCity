import { useState } from 'react'
import { Link, NavLink, Navigate, Outlet } from 'react-router-dom'
import { ArrowRight, Building2, CircleUserRound, Menu, X } from 'lucide-react'
import { useAuth } from '../auth/useAuth'

const currentYear = new Date().getFullYear()
export function Header() {
  const { user, signOut } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const dashboardPath = user?.role === 'admin' ? '/admin' : user?.role === 'official' ? '/official' : '/dashboard-citizen'
  const handleSignOut = async () => {
    setLogoutError('')
    try {
      await signOut()
    } catch {
      setLogoutError('You are signed out on this device, but the server could not confirm token revocation.')
    } finally {
      setMenuOpen(false)
    }
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" to="/" aria-label="NammaCity home">
          <span className="brand-mark"><Building2 size={20} strokeWidth={2.2} /></span>
          <span>NammaCity<small>REPORT. TRACK. RESOLVE.</small></span>
        </Link>
        <button className="menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-label="Toggle navigation">
          {menuOpen ? <X /> : <Menu />}
        </button>
        <nav className={`main-nav ${menuOpen ? 'is-open' : ''}`}>
          <NavLink to="/complaints" onClick={() => setMenuOpen(false)}>Explore reports</NavLink>
          <NavLink to="/about" onClick={() => setMenuOpen(false)}>How it works</NavLink>
          {user ? (
            <>
              {user.role === 'citizen' && <>
                <NavLink to="/my-complaints" onClick={() => setMenuOpen(false)}>My reports</NavLink>
                <NavLink to="/profile" onClick={() => setMenuOpen(false)}>Profile</NavLink>
              </>}
              <NavLink className="nav-dashboard" to={dashboardPath} onClick={() => setMenuOpen(false)}>My workspace</NavLink>
              <button className="nav-signout" onClick={handleSignOut}>Sign out</button>
            </>
          ) : (
            <>
              <NavLink to="/login" onClick={() => setMenuOpen(false)}>Log in</NavLink>
              <Link className="button button-dark button-small" to="/register" onClick={() => setMenuOpen(false)}>Create account <ArrowRight size={15} /></Link>
            </>
          )}
        </nav>
        {logoutError && <div className="inline-notice" role="alert">{logoutError}</div>}
      </div>
    </header>
  )
}

export function SiteLayout() {
  return <><Header /><main className="site-main"><Outlet /></main><footer className="site-footer"><span>© {currentYear} NammaCity</span><span>Built for a better Bengaluru, together.</span><Link to="/about">About the platform</Link></footer></>
}

export function RequireAuth({ roles }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="page-loading"><span className="spinner" />Checking your session…</div>
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />
  return <Outlet />
}

export function PageHeading({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{description && <p className="page-description">{description}</p>}</div>{action}</div>
}

export function FieldError({ children }) {
  return children ? <span className="field-error">{children}</span> : null
}

export function EmptyState({ title, children, action }) {
  return <div className="empty-state"><span className="empty-icon"><CircleUserRound size={22} /></span><h3>{title}</h3><p>{children}</p>{action}</div>
}
