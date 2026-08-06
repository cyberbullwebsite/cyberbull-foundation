import { Navigate, Route, Routes } from 'react-router-dom'
import { useEffect } from 'react'
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { SettingsProvider } from '@/context/SettingsContext'
import { LanguageProvider } from '@/context/LanguageContext'
import { ToastProvider } from '@/context/ToastContext'
import { ToastViewport } from '@/components/feedback/ToastViewport'
import { OfflineBanner } from '@/components/feedback/OfflineBanner'
import { AuthPage } from '@/pages/AuthPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { ProfilePage } from '@/pages/ProfilePage'
import { SettingsPage } from '@/pages/SettingsPage'
import { AdminPage } from '@/pages/AdminPage'
import { AccessDeniedPage } from '@/pages/AccessDeniedPage'
import { CommunitiesPage } from '@/pages/CommunitiesPage'
import { CommunityPage } from '@/pages/CommunityPage'
import { SchoolRegistrationPage } from '@/pages/SchoolRegistrationPage'
import { SchoolReviewPage } from '@/pages/SchoolReviewPage'
import { CommunitySettingsPage } from '@/pages/CommunitySettingsPage'
import { CommunityModerationPage } from '@/pages/CommunityModerationPage'
import { CommunityMembersPage } from '@/pages/CommunityMembersPage'
import { CreateCommunityPage } from '@/pages/CreateCommunityPage'
import { CyberFeedPage } from '@/pages/CyberFeedPage'
import ContactsPage from '@/pages/ContactsPage'
import MessagesPage from '@/pages/MessagesPage'
import { StudentSearchPage } from '@/pages/StudentSearchPage'
import { NotificationsPage } from '@/pages/NotificationsPage'
import { GlobalSearchPage } from '@/pages/GlobalSearchPage'
import { ProtectedRoute } from '@/routes/ProtectedRoute'
import { AdminRoute } from '@/routes/AdminRoute'

export default function App() {
  return (
    <SettingsProvider>
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <OfflineBanner />
            <ToastViewport />
            <AppRoutes />
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </SettingsProvider>
  )
}

function AppRoutes() {
  const { authReady, error, firebaseUser, profile, loading } = useAuth()

  useEffect(() => {
    const storedTheme = localStorage.getItem('cyberbull-theme-preference')
    if (storedTheme === 'dark' || storedTheme === 'light') {
      document.documentElement.dataset.theme = storedTheme
      return
    }
    if (storedTheme === 'system') {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
      document.documentElement.dataset.theme = prefersDark ? 'dark' : 'light'
      return
    }

    if (profile?.theme) {
      document.documentElement.dataset.theme = profile.theme
    }
  }, [profile?.theme])

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-4 text-sm text-slate-600 shadow-soft-lg">
          Booting CyberBull...
        </div>
      </div>
    )
  }

  if (error && !firebaseUser && !loading) {
    return <AuthPage />
  }

  return (
    <Routes>
      <Route path="/" element={<AuthPage />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/students"
        element={
          <ProtectedRoute>
            <StudentSearchPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/students/:uid"
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/feed"
        element={
          <ProtectedRoute>
            <CyberFeedPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/contacts"
        element={
          <ProtectedRoute>
            <ContactsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/messages"
        element={
          <ProtectedRoute>
            <MessagesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/notifications"
        element={
          <ProtectedRoute>
            <NotificationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/search"
        element={
          <ProtectedRoute>
            <GlobalSearchPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/communities"
        element={
          <ProtectedRoute>
            <CommunitiesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/school-registration"
        element={
          <ProtectedRoute>
            <SchoolRegistrationPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/communities/new"
        element={
          <ProtectedRoute>
            <CreateCommunityPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/school-review"
        element={
          <AdminRoute>
            <SchoolReviewPage />
          </AdminRoute>
        }
      />
      <Route
        path="/communities/:id"
        element={
          <ProtectedRoute>
            <CommunityPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/communities/:id/settings"
        element={
          <ProtectedRoute>
            <CommunitySettingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/communities/:id/moderation"
        element={
          <ProtectedRoute>
            <CommunityModerationPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/communities/:id/members"
        element={
          <ProtectedRoute>
            <CommunityMembersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <AdminRoute>
            <AdminPage />
          </AdminRoute>
        }
      />
      <Route path="/access-denied" element={<AccessDeniedPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
