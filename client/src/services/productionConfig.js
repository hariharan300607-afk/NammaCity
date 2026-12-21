export function validateProductionApiUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error('VITE_API_URL must be set to the HTTPS production API base URL ending in /api.')
  }

  let url
  try {
    url = new URL(value)
  } catch {
    throw new Error('VITE_API_URL must be a valid HTTPS production API base URL ending in /api.')
  }

  const hostname = url.hostname.toLowerCase().replace(/\.$/, '')
  const isIpv4Address = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname.replace(/\/+$/, '') !== '/api' ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    isIpv4Address ||
    hostname.startsWith('[')
  ) {
    throw new Error('VITE_API_URL must be a public HTTPS API base URL ending in /api; local and IP-address URLs are not allowed.')
  }

  return `${url.origin}${url.pathname.replace(/\/+$/, '')}`
}
