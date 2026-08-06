import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AdminRoute } from '@/routes/AdminRoute'
import { useAuth } from '@/context/AuthContext'

vi.mock('@/context/AuthContext', () => ({
  useAuth: vi.fn(),
}))

describe('AdminRoute', () => {
  it('blocks non-admin users', () => {
    vi.mocked(useAuth).mockReturnValue({
      firebaseUser: { uid: 'u1' },
      profile: { uid: 'u1', role: 'student' },
      canAccessAdmin: false,
      loading: false,
    } as never)

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/access-denied" element={<div>Denied</div>} />
          <Route path="/auth" element={<div>Auth</div>} />
          <Route path="/admin" element={<AdminRoute><div>Admin page</div></AdminRoute>} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByText('Denied')).toBeTruthy()
  })

  it('allows admin users', () => {
    vi.mocked(useAuth).mockReturnValue({
      firebaseUser: { uid: 'u2' },
      profile: { uid: 'u2', role: 'admin' },
      canAccessAdmin: true,
      loading: false,
    } as never)

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<AdminRoute><div>Admin page</div></AdminRoute>} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByText('Admin page')).toBeTruthy()
  })
})
