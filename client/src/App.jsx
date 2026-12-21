import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { RequireAuth, SiteLayout } from './components/Shared'
import {
  AboutPage, AdminDashboard, AnnouncementsPage, CitizenDashboard, ComplaintDetailPage,
  ComplaintsPage, DashboardRedirect, LandingPage, LoginPage, NewComplaintPage,
  NotFoundPage, OfficialDashboard, ProfilePage, RegisterPage
} from './pages'
import './App.css'

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<SiteLayout />}>
            <Route index element={<LandingPage />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="complaints" element={<ComplaintsPage />} />
            <Route path="complaints/:id" element={<ComplaintDetailPage />} />
            <Route path="announcements" element={<AnnouncementsPage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route element={<RequireAuth />}>
              <Route path="dashboard" element={<DashboardRedirect />} />
            </Route>
            <Route element={<RequireAuth roles={['citizen']} />}>
              <Route path="complaints/new" element={<NewComplaintPage />} />
              <Route path="my-complaints" element={<ComplaintsPage mine />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="dashboard-citizen" element={<CitizenDashboard />} />
            </Route>
            <Route element={<RequireAuth roles={['official']} />}>
              <Route path="official" element={<OfficialDashboard />} />
            </Route>
            <Route element={<RequireAuth roles={['admin']} />}>
              <Route path="admin" element={<AdminDashboard />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
