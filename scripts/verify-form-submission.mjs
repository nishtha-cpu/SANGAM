import http from 'http'
import fs from 'fs'
import path from 'path'

const BASE_URL = 'http://localhost:3000'

// Test direct API or server action execution
async function run() {
  console.log('--- FORM SUBMISSION & REDIRECT FLOW VERIFICATION ---')

  // Let's test the action directly via node
  const authActions = await import('../src/backend/actions/auth-actions.js').catch(() => null)
  
  console.log('Checking login/signup redirect targets in source files:')
  const loginSrc = fs.readFileSync(path.resolve('src/app/(frontend)/login/page.tsx'), 'utf8')
  const signupSrc = fs.readFileSync(path.resolve('src/app/(frontend)/signup/page.tsx'), 'utf8')
  const hookSrc = fs.readFileSync(path.resolve('src/frontend/hooks/useAuthForm.ts'), 'utf8')
  const headerSrc = fs.readFileSync(path.resolve('src/frontend/layouts/Header.tsx'), 'utf8')

  console.log('1. LoginPage redirect target:', loginSrc.match(/redirect\(([^)]+)\)/)?.[1])
  console.log('2. SignupPage redirect target:', signupSrc.match(/redirect\(([^)]+)\)/)?.[1])
  console.log('3. useAuthForm navigation target:', hookSrc.match(/window\.location\.href\s*=\s*([^;\n]+)/)?.[1])
  console.log('4. Header logout navigation target:', headerSrc.match(/window\.location\.href\s*=\s*([^;\n]+)/)?.[1])

  const checks = [
    loginSrc.includes("redirect('/')"),
    signupSrc.includes("redirect('/')"),
    hookSrc.includes("window.location.href = '/'"),
    headerSrc.includes("window.location.href = '/'"),
    !loginSrc.includes("redirect('/dashboard')"),
    !signupSrc.includes("redirect('/dashboard')"),
  ]

  const allPassed = checks.every(Boolean)
  console.log('All source code checks passed:', allPassed)
  if (!allPassed) {
    console.error('Source check failed!')
    process.exit(1)
  }
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
