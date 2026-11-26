import { Routes, Route, Navigate } from 'react-router-dom'
import { Suspense, lazy } from 'react'
import PageSkeleton from './components/layout/PageSkeleton'
import ProtectedRoute from './components/layout/ProtectedRoute'
import ErrorBoundary from './components/layout/ErrorBoundary'
import SplashManager from './components/layout/SplashManager'
import { useAuth } from './context/AuthContext'

// Lazy-loaded pages
const Landing = lazy(() => import('./pages/Landing'))
const Events = lazy(() => import('./pages/Events'))
const EventDetail = lazy(() => import('./pages/EventDetail'))
const Clubs = lazy(() => import('./pages/Clubs'))
const Profile = lazy(() => import('./pages/Profile'))
const NotFound = lazy(() => import('./pages/NotFound'))

// Auth pages
const Login = lazy(() => import('./pages/auth/Login'))
const Signup = lazy(() => import('./pages/auth/Signup'))
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'))
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'))
const AuthCallback = lazy(() => import('./pages/auth/AuthCallback'))

// Student pages
const StudentDashboard = lazy(() => import('./pages/student/Dashboard'))
const StudentTickets = lazy(() => import('./pages/student/Tickets'))

// Organizer pages
const OrganizerDashboard = lazy(() => import('./pages/organizer/Dashboard'))
const CreateEvent = lazy(() => import('./pages/organizer/CreateEvent'))
const EditEvent = lazy(() => import('./pages/organizer/EditEvent'))
const AttendanceScanner = lazy(() => import('./pages/organizer/AttendanceScanner'))

// Admin pages
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'))
const AdminUsers = lazy(() => import('./pages/admin/Users'))
const AdminClubs = lazy(() => import('./pages/admin/Clubs'))
const UITest = lazy(() => import('./pages/UITest'))

export default function App() {
  const { loading, refreshProfile } = useAuth()

  return (
    <ErrorBoundary>
      <SplashManager loading={loading} onRetry={refreshProfile}>
        <Suspense fallback={<PageSkeleton />}>
          <Routes>
        {/* Public */}
        <Route path="/" element={<Landing />} />
        <Route path="/events" element={<Events />} />
        <Route path="/events/:id" element={<EventDetail />} />
        <Route path="/clubs" element={<Clubs />} />
        <Route path="/ui-test" element={<UITest />} />

        {/* Auth */}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/auth/reset-password" element={<ResetPassword />} />
        <Route path="/auth/callback" element={<AuthCallback />} />

        {/* Student */}
        <Route path="/dashboard" element={
          <ProtectedRoute roles={['student']}>
            <StudentDashboard />
          </ProtectedRoute>
        } />
        <Route path="/dashboard/tickets" element={
          <ProtectedRoute roles={['student', 'organizer', 'admin']}>
            <StudentTickets />
          </ProtectedRoute>
        } />

        {/* Organizer */}
        <Route path="/organizer" element={
          <ProtectedRoute roles={['organizer', 'admin']}>
            <OrganizerDashboard />
          </ProtectedRoute>
        } />
        <Route path="/organizer/events/new" element={
          <ProtectedRoute roles={['organizer', 'admin']}>
            <CreateEvent />
          </ProtectedRoute>
        } />
        <Route path="/organizer/events/:id/edit" element={
          <ProtectedRoute roles={['organizer', 'admin']}>
            <EditEvent />
          </ProtectedRoute>
        } />
        <Route path="/organizer/events/:id/scanner" element={
          <ProtectedRoute roles={['organizer', 'admin']}>
            <AttendanceScanner />
          </ProtectedRoute>
        } />

        {/* Admin */}
        <Route path="/admin" element={
          <ProtectedRoute roles={['admin']}>
            <AdminDashboard />
          </ProtectedRoute>
        } />
        <Route path="/admin/users" element={
          <ProtectedRoute roles={['admin']}>
            <AdminUsers />
          </ProtectedRoute>
        } />
        <Route path="/admin/clubs" element={
          <ProtectedRoute roles={['admin']}>
            <AdminClubs />
          </ProtectedRoute>
        } />
        <Route path="/admin/events/new" element={
          <ProtectedRoute roles={['admin']}>
            <CreateEvent />
          </ProtectedRoute>
        } />

        {/* Profile (Shared across student, organizer, admin) */}
        <Route path="/profile" element={
          <ProtectedRoute roles={['student', 'organizer', 'admin']}>
            <Profile />
          </ProtectedRoute>
        } />

        {/* 404 Catch-all */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
    </SplashManager>
  </ErrorBoundary>
  )
}
