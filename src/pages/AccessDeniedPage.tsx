import { ShieldAlert } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'

export function AccessDeniedPage() {
  const navigate = useNavigate()

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-md rounded-[28px] border border-slate-200 bg-white p-8 text-center shadow-soft-xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="mt-5 text-2xl font-bold text-slate-900">Account access is restricted</h1>
        <p className="mt-3 text-sm leading-7 text-slate-600">This account cannot access the requested area right now. If you believe this is a mistake, please sign in with the correct account or contact an administrator.</p>
        <div className="mt-6">
          <Button onClick={() => navigate('/auth')}>Back to login</Button>
        </div>
      </div>
    </div>
  )
}
