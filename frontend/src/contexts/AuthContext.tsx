import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../services/api'
import { User, UserRole } from '../types'

interface RegisterPayload {
  email: string
  full_name: string
  password: string
  role: UserRole
  department?: string
  roll_number?: string
  semester?: number
  employee_id?: string
  designation?: string
}

interface AuthContextValue {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<User>
  register: (payload: RegisterPayload) => Promise<User>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('evalmind_token')
    if (!token) {
      setLoading(false)
      return
    }
    api
      .get<User>('/api/auth/me')
      .then((res) => setUser(res.data))
      .catch(() => {
        localStorage.removeItem('evalmind_token')
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const res = await api.post<{ access_token: string; user: User }>('/api/auth/login', { email, password })
    localStorage.setItem('evalmind_token', res.data.access_token)
    setUser(res.data.user)
    return res.data.user
  }, [])

  const register = useCallback(async (payload: RegisterPayload): Promise<User> => {
    const res = await api.post<{ access_token: string; user: User }>('/api/auth/register', payload)
    localStorage.setItem('evalmind_token', res.data.access_token)
    setUser(res.data.user)
    return res.data.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout')
    } catch {
      // Ignore network errors on client logout
    } finally {
      localStorage.removeItem('evalmind_token')
      setUser(null)
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
