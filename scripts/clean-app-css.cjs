const fs = require('fs');
const file = 'src/App.css';
let text = fs.readFileSync(file, 'utf8');

function cut(startMarker, endMarker) {
  const start = text.indexOf(startMarker);
  const end = text.indexOf(endMarker);
  if (start === -1 || end === -1 || end <= start) {
    console.error('Marker not found or wrong order:', JSON.stringify(startMarker), start, end);
    process.exit(1);
  }
  text = text.slice(0, start) + text.slice(end);
}

const layoutHeader = `/* ==========================================================================
   Layout Components
   ========================================================================== */`;
const layoutIndex = text.indexOf(layoutHeader);
if (layoutIndex === -1) {
  console.error('Layout header not found');
  process.exit(1);
}
text = `/* ==========================================================================
   Fitness Dashboard — App Styles
   Sade, düz ve düşük gürültülü arayüz.
   ========================================================================== */

` + text.slice(layoutIndex);

// İlk (kullanılmayan) .tab ve .badge bloklarını kaldır; modallardan önce biter.
cut(
  `/* ==========================================================================
   Tabs
   ========================================================================== */

.tabs {
  display: flex;
  border-bottom: 1px solid var(--border-light);`,
  `/* ==========================================================================
   Modals & Dialogs
   ========================================================================== */`
);

fs.writeFileSync(file, text, 'utf8');
console.log('App.css updated, new length:', text.length);
