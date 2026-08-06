import { Loader2 } from 'lucide-react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { firebaseUser, loading, profile } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-4 text-sm text-slate-600 shadow-soft-lg">
          <Loader2 className="h-4 w-4 animate-spin text-cyberblue" />
          Preparing your campus experience...
        </div>
      </div>
    )
  }

  if (!firebaseUser || !profile) {
    return <Navigate to="/auth" replace state={{ from: location }} />
  }

  if (profile.accountStatus !== 'active') {
    return <Navigate to="/access-denied" replace />
  }

  return <>{children}</>
}
