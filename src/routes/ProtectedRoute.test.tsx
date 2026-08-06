import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { ProtectedRoute } from '@/routes/ProtectedRoute'
import { useAuth } from '@/context/AuthContext'

vi.mock('@/context/AuthContext', () => ({
  useAuth: vi.fn(),
}))

describe('ProtectedRoute', () => {
  it('redirects unauthenticated users to auth', () => {
    vi.mocked(useAuth).mockReturnValue({
      firebaseUser: null,
      profile: null,
      loading: false,
    } as never)

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/auth" element={<div>Auth page</div>} />
          <Route path="/dashboard" element={<ProtectedRoute><div>Dashboard page</div></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByText('Auth page')).toBeTruthy()
  })

  it('renders protected content for active users', () => {
    vi.mocked(useAuth).mockReturnValue({
      firebaseUser: { uid: 'u1' },
      profile: { uid: 'u1', accountStatus: 'active' },
      loading: false,
    } as never)

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/dashboard" element={<ProtectedRoute><div>Dashboard page</div></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByText('Dashboard page')).toBeTruthy()
  })
})
