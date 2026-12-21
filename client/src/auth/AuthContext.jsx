import { useEffect, useMemo, useState } from 'react'
import { AuthContext } from './context'
import api from '../services/api'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('nammacity_token')))

  useEffect(() => {
    let active = true
    const token = localStorage.getItem('nammacity_token')
    if (!token) return undefined

    api.get('/auth/me')
      .then(({ data }) => { if (active) setUser(data.user) })
      .catch(() => {
        localStorage.removeItem('nammacity_token')
        if (active) setUser(null)
      })
      .finally(() => { if (active) setLoading(false) })

    return () => { active = false }
  }, [])

  const signIn = async (credentials) => {
    const { data } = await api.post('/auth/login', credentials)
    localStorage.setItem('nammacity_token', data.token)
    setUser(data.user)
    return data.user
  }

  const register = async (details) => {
    const { data } = await api.post('/auth/register', details)
    localStorage.setItem('nammacity_token', data.token)
    setUser(data.user)
    return data.user
  }

  const signOut = async () => {
    try {
      await api.post('/auth/logout')
    } catch (error) {
      if (error.response?.status !== 401) throw error
    } finally {
      localStorage.removeItem('nammacity_token')
      setUser(null)
    }
  }

  const value = useMemo(() => ({ user, loading, signIn, register, signOut, setUser }), [user, loading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
