import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const apiOrigin = 'http://127.0.0.1:5000'
let api
let vite
let stopping = false
let apiFailure

async function apiIsListening() {
  let response
  try {
    response = await fetch(`${apiOrigin}/health/live`, { signal: AbortSignal.timeout(750) })
  } catch {
    return false
  }
  const data = await response.json().catch(() => null)
  if (response.ok && data?.status === 'alive') return true
  throw new Error('Port 5000 is answering, but it does not appear to be the Campus Matrix API.')
}

async function printDatabaseStatus() {
  try {
    const response = await fetch(`${apiOrigin}/health/ready`, { signal: AbortSignal.timeout(12000) })
    const data = await response.json()
    if (response.ok && data.database === 'connected') {
      console.log(`Campus Matrix API connected at ${apiOrigin}. PostgreSQL is ready.`)
      return
    }
  } catch {
    // The API can start in development while its database is unavailable.
  }
  if (!stopping) console.warn(`Campus Matrix API is listening at ${apiOrigin}, but PostgreSQL is unavailable. Check Server/.env and the API logs.`)
}

function stop(exitCode) {
  if (stopping) return
  stopping = true
  process.exitCode = exitCode
  vite?.kill()
  api?.kill()
}

function fail(error) {
  if (stopping) return
  console.error(error.message)
  stop(1)
}

process.once('SIGINT', () => stop(0))
process.once('SIGTERM', () => stop(0))

try {
  if (!(await apiIsListening())) {
    api = spawn(process.execPath, ['src/server.js'], {
      cwd: new URL('../../Server/', import.meta.url),
      env: { ...process.env, HOST: '127.0.0.1', PORT: '5000' },
      stdio: 'inherit',
    })
    const onApiFailure = (error) => {
      apiFailure = error
      if (vite) fail(error)
    }
    api.once('error', onApiFailure)
    api.once('exit', (code) => onApiFailure(new Error(`The Campus Matrix API exited with code ${code ?? 'unknown'}.`)))
    const deadline = Date.now() + 20000
    while (!stopping && !(await apiIsListening())) {
      if (apiFailure) throw apiFailure
      if (Date.now() >= deadline) throw new Error('The Campus Matrix API did not start within 20 seconds.')
      await delay(250)
    }
  }
  if (!stopping) await printDatabaseStatus()
  if (apiFailure) throw apiFailure
  if (!stopping) {
    const viteEntry = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url))
    vite = spawn(process.execPath, [viteEntry, ...process.argv.slice(2)], { stdio: 'inherit' })
    vite.once('error', fail)
    vite.once('exit', (code) => stop(code ?? 0))
  }
} catch (error) {
  fail(error)
}
