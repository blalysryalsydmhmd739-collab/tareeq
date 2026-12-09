#!/usr/bin/env node
const fs = require('fs');
const https = require('https');

const SUPABASE_URL = 'https://kmnbdcdkbxmtveugajbz.supabase.co';
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImttbmJkY2RrYnhtdHZldWdhamJ6Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTczMjU1MzUwNSwiZXhwIjoyMDQ4MTI5NTA1fQ.dLi50LNEUOyADlLJFiJUGRcw7tZvjDKvVlZShKUPiTQ';

const migrationSQL = fs.readFileSync('supabase/migrations/026_seed_alexandria_tier2_tier3_stops.sql', 'utf8');

console.log('🚀 Deploying migration 026_seed_alexandria_tier2_tier3_stops.sql to production...\n');

const postData = JSON.stringify({ query: migrationSQL });

const options = {
  hostname: 'kmnbdcdkbxmtveugajbz.supabase.co',
  port: 443,
  path: '/rest/v1/rpc/exec_sql',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'apikey': SERVICE_ROLE_KEY,
    'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
    'Content-Length': Buffer.byteLength(postData)
  }
};

const req = https.request(options, (res) => {
  let data = '';
  
  console.log(`Status: ${res.statusCode}`);
  
  res.on('data', (chunk) => {
    data += chunk;
  });
  
  res.on('end', () => {
    if (res.statusCode === 200 || res.statusCode === 201) {
      console.log('✅ Migration deployed successfully!');
      console.log('\nResponse:', data);
    } else {
      console.error('❌ Migration failed!');
      console.error('Response:', data);
    }
  });
});

req.on('error', (error) => {
  console.error('❌ Request error:', error);
});

req.write(postData);
req.end();
