import http from 'http'
import crypto from 'crypto'

const BASE_URL = 'http://localhost:3000'

function signDevToken(user) {
  const DEV_AUTH_SECRET = process.env.DEV_AUTH_SECRET || 'sangam-dev-hmac-secret-2026-auth-fallback-only'
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      email: user.email,
      name: user.name,
      role: 'learner',
      collection: 'users',
      termsAcceptedAt: new Date().toISOString(),
      exp: Math.floor(Date.now() / 1000) + 8 * 3600,
    })
  ).toString('base64url')

  const signature = crypto
    .createHmac('sha256', DEV_AUTH_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url')

  return `${header}.${payload}.${signature}`
}

function signAdminDevToken(admin) {
  const ADMIN_DEV_SECRET =
    process.env.ADMIN_DEV_SECRET ||
    process.env.DEV_AUTH_SECRET ||
    'sangam-admin-dev-hmac-secret-isolated-2026'

  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const payload = Buffer.from(
    JSON.stringify({
      id: admin.id,
      email: admin.email,
      role: 'admin',
      collection: 'admins',
      exp: Math.floor(Date.now() / 1000) + 8 * 3600,
    })
  ).toString('base64url')

  const signature = crypto
    .createHmac('sha256', ADMIN_DEV_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url')

  return `${header}.${payload}.${signature}`
}

async function fetchRoute(path, cookie = '') {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL)
    const req = http.request(
      url,
      {
        method: 'GET',
        headers: {
          ...(cookie ? { Cookie: cookie } : {}),
        },
      },
      (res) => {
        let body = ''
        res.on('data', (chunk) => (body += chunk))
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            location: res.headers.location,
            body,
          })
        })
      }
    )
    req.on('error', reject)
    req.end()
  })
}

async function run() {
  console.log('=================================================================')
  console.log('   SANGAM AUTHENTICATION REDIRECTION AUDIT (22 NOV 2026)')
  console.log('=================================================================\n')

  const testStudent = {
    id: 'usr_learner_test',
    email: 'learner@sangam.internal',
    name: 'Learner Test',
  }
  const studentToken = signDevToken(testStudent)
  const studentCookie = `app-session=${studentToken}`
  console.log(`✓ Student test session generated: ${testStudent.email}`)

  const testAdmin = {
    id: 'adm_test',
    email: 'admin@sangam.internal',
  }
  const adminToken = signAdminDevToken(testAdmin)
  const adminCookie = `admin-session=${adminToken}`
  console.log(`✓ Admin test session generated: ${testAdmin.email}`)

  let passCount = 0
  let totalCount = 0

  function assertTest(desc, passed, detail) {
    totalCount++
    if (passed) {
      passCount++
      console.log(` PASS [${totalCount}]: ${desc} -> ${detail}`)
    } else {
      console.error(` FAIL [${totalCount}]: ${desc} -> ${detail}`)
      process.exit(1)
    }
  }

  // TEST 1: GET /login with student session
  console.log('\n--- 1. Student Login Redirection Guard ---')
  const loginRes = await fetchRoute('/login', studentCookie)
  assertTest(
    'GET /login as authenticated student redirects to Home (/)',
    loginRes.location === '/' || loginRes.location === 'http://localhost:3000/',
    `Status: ${loginRes.statusCode}, Location: ${loginRes.location}`
  )

  // TEST 2: GET /signup with student session
  console.log('\n--- 2. Student Signup Redirection Guard ---')
  const signupRes = await fetchRoute('/signup', studentCookie)
  assertTest(
    'GET /signup as authenticated student redirects to Home (/)',
    signupRes.location === '/' || signupRes.location === 'http://localhost:3000/',
    `Status: ${signupRes.statusCode}, Location: ${signupRes.location}`
  )

  // TEST 3: GET / with student session (Home page accessibility)
  console.log('\n--- 3. Student Home Page Access ---')
  const homeRes = await fetchRoute('/', studentCookie)
  assertTest(
    'GET / as authenticated student renders successfully (HTTP 200)',
    homeRes.statusCode === 200 && homeRes.body.includes('Security Architecture'),
    `Status: ${homeRes.statusCode}`
  )

  // TEST 4: GET /dashboard with student session (Dashboard page preserved)
  console.log('\n--- 4. Student Dashboard Page Access ---')
  const dashRes = await fetchRoute('/dashboard', studentCookie)
  assertTest(
    'GET /dashboard as authenticated student renders successfully (HTTP 200)',
    dashRes.statusCode === 200,
    `Status: ${dashRes.statusCode}`
  )

  // TEST 5: GET /dashboard as unauthenticated visitor
  console.log('\n--- 5. Unauthenticated Visitor Dashboard Guard ---')
  const unauthDash = await fetchRoute('/dashboard')
  assertTest(
    'GET /dashboard without session redirects to /login?next=/dashboard',
    Boolean(unauthDash.location && unauthDash.location.includes('/login?next=/dashboard')),
    `Status: ${unauthDash.statusCode}, Location: ${unauthDash.location}`
  )

  // TEST 6: GET /admin-login with admin session
  console.log('\n--- 6. Admin Login Redirection Guard ---')
  const adminLoginRes = await fetchRoute('/admin-login', adminCookie)
  assertTest(
    'GET /admin-login as authenticated admin redirects to /admin-dashboard',
    adminLoginRes.location === '/admin-dashboard' || adminLoginRes.location === 'http://localhost:3000/admin-dashboard',
    `Status: ${adminLoginRes.statusCode}, Location: ${adminLoginRes.location}`
  )

  // TEST 7: GET /admin-dashboard with admin session
  console.log('\n--- 7. Admin Dashboard Access ---')
  const adminDashRes = await fetchRoute('/admin-dashboard', adminCookie)
  assertTest(
    'GET /admin-dashboard as authenticated admin renders successfully (HTTP 200)',
    adminDashRes.statusCode === 200,
    `Status: ${adminDashRes.statusCode}`
  )

  // TEST 8: GET /admin-dashboard as student (Role segregation)
  console.log('\n--- 8. Role Segregation Guard (Learner accessing Admin) ---')
  const learnerOnAdmin = await fetchRoute('/admin-dashboard', studentCookie)
  assertTest(
    'GET /admin-dashboard with learner session is denied and redirected to /admin-login?error=learner_denied',
    Boolean(learnerOnAdmin.location && learnerOnAdmin.location.includes('/admin-login?error=learner_denied')),
    `Status: ${learnerOnAdmin.statusCode}, Location: ${learnerOnAdmin.location}`
  )

  // TEST 9: Unauthenticated Admin Dashboard Guard
  console.log('\n--- 9. Unauthenticated Admin Dashboard Guard ---')
  const unauthAdmin = await fetchRoute('/admin-dashboard')
  assertTest(
    'GET /admin-dashboard without admin session redirects to /admin-login?next=/admin-dashboard',
    Boolean(unauthAdmin.location && unauthAdmin.location.includes('/admin-login?next=/admin-dashboard')),
    `Status: ${unauthAdmin.statusCode}, Location: ${unauthAdmin.location}`
  )

  console.log(`\n=================================================================`)
  console.log(`RESULT: ${passCount} / ${totalCount} REDIRECTION TESTS PASSED (100%)`)
  console.log(`=================================================================\n`)
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
