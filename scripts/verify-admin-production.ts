/**
 * Quick production verification script for /admin page.
 * Run with: npx tsx scripts/verify-admin-production.ts
 */

import { chromium } from '@playwright/test';

async function verifyAdminProduction() {
  console.log('🔍 Verifying production /admin page...\n');
  
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  const errors: string[] = [];
  const pageErrors: Error[] = [];
  
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });
  
  page.on('pageerror', (error) => {
    pageErrors.push(error);
  });
  
  try {
    await page.goto('https://tareeq-rouge.vercel.app/admin');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    
    const criticalErrors = errors.filter(err => 
      !err.includes('Failed to load resource') &&
      !err.includes('net::ERR_') &&
      !err.includes('favicon')
    );
    
    console.log('📊 Results:');
    console.log(`   Page Errors: ${pageErrors.length}`);
    console.log(`   Console Errors (critical): ${criticalErrors.length}`);
    
    if (pageErrors.length > 0) {
      console.log('\n❌ Page Errors:');
      pageErrors.forEach(err => {
        console.log(`   ${err.message}`);
        console.log(`   ${err.stack?.split('\n')[1]}`);
      });
    }
    
    if (criticalErrors.length > 0) {
      console.log('\n❌ Console Errors:');
      criticalErrors.forEach(err => console.log(`   ${err}`));
    }
    
    if (pageErrors.length === 0 && criticalErrors.length === 0) {
      console.log('\n✅ Production /admin is clean - zero runtime errors!');
      await browser.close();
      process.exit(0);
    } else {
      console.log('\n❌ Production /admin still has errors - waiting for deployment or needs investigation');
      await browser.close();
      process.exit(1);
    }
  } catch (error) {
    console.error('❌ Verification failed:', error);
    await browser.close();
    process.exit(1);
  }
}

verifyAdminProduction();
