import axios from 'axios'
import { validateProductionApiUrl } from './productionConfig'

const apiBaseUrl = import.meta.env.PROD
  ? validateProductionApiUrl(import.meta.env.VITE_API_URL)
  : import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

const api = axios.create({
  baseURL: apiBaseUrl,
  timeout: 15000,
})

export const API_ORIGIN = new URL(apiBaseUrl).origin

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('nammacity_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export const getErrorMessage = (error) =>
  error.response?.data?.message || error.message || 'Something went wrong. Please try again.'

export default api
