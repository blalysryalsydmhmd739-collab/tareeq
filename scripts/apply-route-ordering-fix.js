/**
 * Apply route ordering fix migration to Supabase
 * Run with: node scripts/apply-route-ordering-fix.js
 * Requires .env.local with SUPABASE_SERVICE_ROLE_KEY
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://kmnbdcdkbxmtveugajbz.supabase.co',
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
);

const updates = [
  {route: 'ترام 1', waypoints: ['محطة الرمل','الأزاريطة','الشاطبي','الجامعة','سبورتنج','كليوباترا','سيدي جابر','مصطفى كامل','رشدي','بولكلي','فلمنج','باكوس','صفر','جناكليس','زيزينيا','سان ستيفانو','ثروت','لوران','السرايا','سيدي بشر','ميامي','فيكتوريا']},
  {route: 'ترام 2', waypoints: ['محطة الرمل','الأزاريطة','الشاطبي','كامب شيزار','الإبراهيمية','سبورتنج الصغرى','سيدي جابر الشيخ','مصطفى كامل','جليم','الفنون الجميلة','ثروت','زيزينيا','سان ستيفانو']},
  {route: 'أتوبيس 15', waypoints: ['رأس التين','الأنفوشي','بحري','المنشية','محطة الرمل','الشاطبي','ستانلي','جليم','زيزينيا','سان ستيفانو','ثروت','لوران','سيدي بشر','ميرامار','ميامي','المندرة','المنتزه','المعمورة الشاطئ']},
  {route: 'أتوبيس 21', waypoints: ['محطة مصر','سيدي جابر','مصطفى كامل','باكوس','فيكتوريا','العصافرة','المندرة','المنتزه','المعمورة الشاطئ','الطابية','أبو قير']},
  {route: 'ميني باص 12', waypoints: ['محطة مصر','محرم بك','الحضرة','سموحة','ميدان فيكتور عمانويل','جرين بلازا','كوبري النزهة','النزهة','السيوف','العوايد']},
  {route: 'ميني باص 7', waypoints: ['الموقف الجديد','محرم بك','سموحة','ونجت','سيدي جابر']},
  {route: 'مشروع شرق', waypoints: ['محطة الرمل','الأزاريطة','كامب شيزار','الإبراهيمية','سبورتنج','كليوباترا','سيدي جابر','مصطفى كامل','رشدي','كفر عبده','بولكلي','فلمنج','جليم','زيزينيا','سان ستيفانو','ثروت','لوران','السرايا','سيدي بشر','ميرامار','ميامي','العصافرة','فيكتوريا']},
  {route: 'مشروع غرب', waypoints: ['الهانوفيل','البيطاش','أبو يوسف','الدخيلة','المكس','الورديان','القباري','غيط العنب','راغب','كرموز','محطة مصر','الموقف الجديد']},
  {route: 'مشروع كورنيش', waypoints: ['بحري','رأس التين','الأنفوشي','المنشية','محطة الرمل','الشاطبي','ستانلي','جليم','زيزينيا','سان ستيفانو','ثروت','لوران','سيدي بشر','ميرامار','ميامي','المندرة','المنتزه','المعمورة الشاطئ','الطابية','أبو قير']},
  {route: 'ميكروباص 3', waypoints: ['محطة مصر','الإبراهيمية','سبورتنج','ستانلي','جليم','زيزينيا','سيدي بشر','ميامي','العصافرة']},
  {route: '701', waypoints: ['الأنفوشي','بحري','المنشية','محطة الرمل','الشاطبي','سبورتنج','سيدي جابر','ونجت','سموحة','النزهة','العوايد']},
  {route: '711', waypoints: ['ونجت','سموحة','جرين بلازا','النزهة','السيوف','العوايد']},
  {route: 'مطار برج العرب', waypoints: ['مطار برج العرب','برج العرب','الهانوفيل','البيطاش','الدخيلة','الورديان','المنشية','محطة مصر']},
  {route: 'المحمودية', waypoints: ['المحمودية','كينج مريوط','برج العرب','الهانوفيل','الدخيلة','الورديان','محطة مصر']}
];

(async () => {
  try {
    // Airport stop note
    const { data: existing, error: checkError } = await supabase
      .from('transit_stops')
      .select('id')
      .eq('name_ar', 'مطار برج العرب')
      .maybeSingle();
    
    if (!existing && !checkError) {
      console.log('Note: مطار برج العرب stop needs to be added manually via SQL editor');
      console.log('See: supabase/migrations/20250109_fix_route_stop_ordering.sql');
    } else {
      console.log('OK: مطار برج العرب stop already exists');
    }

    // Update each route
    let successCount = 0;
    let failCount = 0;
    for (const { route, waypoints } of updates) {
      const { error } = await supabase
        .from('transit_lines')
        .update({ waypoints_ar: waypoints })
        .eq('route_number', route);
      
      if (error) {
        console.error(`FAIL: ${route}: ${error.message}`);
        failCount++;
      } else {
        console.log(`OK: ${route} (${waypoints.length} stops)`);
        successCount++;
      }
    }
    console.log(`\nMigration complete: ${successCount} routes updated, ${failCount} failed`);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
})();
