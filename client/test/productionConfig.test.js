import test from 'node:test'
import assert from 'node:assert/strict'
import { validateProductionApiUrl } from '../src/services/productionConfig.js'

test('accepts a public HTTPS API base URL', () => {
  assert.equal(
    validateProductionApiUrl('https://api.nammacity.example/api/'),
    'https://api.nammacity.example/api',
  )
})

test('rejects missing, non-HTTPS, local, and malformed API URLs', () => {
  for (const value of [
    '',
    undefined,
    'http://api.nammacity.example/api',
    'https://localhost:5000/api',
    'https://127.0.0.1/api',
    'https://api.nammacity.example/v1',
  ]) {
    assert.throws(() => validateProductionApiUrl(value), { name: 'Error' })
  }
})
