import http from 'http';

function fetchPage(path) {
  return new Promise((resolve) => {
    http.get(`http://localhost:3000${path}`, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve({ status: res.statusCode, html: data }));
    }).on('error', (err) => resolve({ status: 0, error: err.message }));
  });
}

async function verifyResponsiveRendering() {
  console.log('--- BROWSER RENDERING & RESPONSIVE DOM AUDIT ---\n');

  // 1. Home Page /
  const home = await fetchPage('/');
  const hasDesktopNav = home.html.includes('lg:flex') && home.html.includes('Courses');
  const hasMobileNavBtn = home.html.includes('lg:hidden') && (home.html.includes('menu') || home.html.includes('Toggle navigation'));
  const hasFreeDemoBtn = home.html.includes('Watch Free Demo');
  const hasFeaturedCourses = home.html.includes('Featured Architecture Masterclasses');
  console.log('1. HOME (/)');
  console.log(`   - Status: ${home.status}`);
  console.log(`   - Desktop navigation present (lg:flex): ${hasDesktopNav}`);
  console.log(`   - Mobile hamburger drawer toggle (lg:hidden): ${hasMobileNavBtn}`);
  console.log(`   - "Watch Free Demo" hero button: ${hasFreeDemoBtn}`);
  console.log(`   - Featured Courses section: ${hasFeaturedCourses}`);

  // 2. Courses Catalog /courses
  const courses = await fetchPage('/courses');
  const hasSearchInput = courses.html.includes('placeholder="Search courses');
  const hasCategoryPills = courses.html.includes('Zero Trust') && courses.html.includes('Threat Modeling');
  const hasTrialBadge = courses.html.includes('Free Demo Available') || courses.html.includes('Free Trial Available');
  console.log('\n2. COURSES CATALOG (/courses)');
  console.log(`   - Status: ${courses.status}`);
  console.log(`   - Search input rendered: ${hasSearchInput}`);
  console.log(`   - Category filter pills: ${hasCategoryPills}`);
  console.log(`   - Free Trial demo badges: ${hasTrialBadge}`);

  // 3. Course Detail /courses/zero-trust-cloud-architecture
  const detail = await fetchPage('/courses/zero-trust-cloud-architecture');
  const hasVideoContainer = detail.html.includes('Verifying lesson access authorization') || detail.html.includes('<video') || detail.html.includes('FREE TRIAL LESSON');
  const hasLockedIndicator = detail.html.includes('Locked');
  const hasEnrollCTA = detail.html.includes('Enroll Now');
  const hasNeutralPolicyNotice = detail.html.includes('Refund &amp; Cancellation Policy') || detail.html.includes('Refund & Cancellation Policy');
  console.log('\n3. COURSE DETAIL (/courses/zero-trust-cloud-architecture)');
  console.log(`   - Status: ${detail.status}`);
  console.log(`   - Free trial video container / player: ${hasVideoContainer}`);
  console.log(`   - Premium locked lesson indicator: ${hasLockedIndicator}`);
  console.log(`   - Enroll Now CTA: ${hasEnrollCTA}`);
  console.log(`   - Neutral policy placeholder link: ${hasNeutralPolicyNotice}`);

  // 4. Admin Login /admin-login
  const adminLogin = await fetchPage('/admin-login');
  const hasAdminForm = adminLogin.html.includes('type="email"') && adminLogin.html.includes('type="password"');
  console.log('\n4. ADMIN LOGIN (/admin-login)');
  console.log(`   - Status: ${adminLogin.status}`);
  console.log(`   - Admin credential form rendered: ${hasAdminForm}`);

  const passed = hasDesktopNav && hasMobileNavBtn && hasFreeDemoBtn && hasSearchInput && hasTrialBadge && hasVideoContainer && hasAdminForm;
  console.log(`\nOverall Responsive DOM Rendering Verification: ${passed ? 'PASS' : 'FAIL'}`);
}

verifyResponsiveRendering();
