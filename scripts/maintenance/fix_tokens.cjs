const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'src/design-system/tokens.ts');
const content = fs.readFileSync(filePath, 'utf8');

// Replace forEach with for...of loops
const fixedContent = content
  .replace(
    /Object\.entries\(theme\.typography\.fontSizes\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--font-size-\${key}:\s*\${value};`\);\s*\}\)/g,
    'for (const [key, value] of Object.entries(theme.typography.fontSizes)) {\n    lines.push(`  --font-size-${key}: ${value};`);\n  }'
  )
  .replace(
    /Object\.entries\(theme\.typography\.fontWeights\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--font-weight-\${key}:\s*\${value};`\);\s*\}\)/g,
    'for (const [key, value] of Object.entries(theme.typography.fontWeights)) {\n    lines.push(`  --font-weight-${key}: ${value};`);\n  }'
  )
  .replace(
    /Object\.entries\(theme\.borderRadius\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--radius-\${key}:\s*\${value};`\);\s*\}/g,
    'for (const [key, value] of Object.entries(theme.borderRadius)) {\n    lines.push(`  --radius-${key}: ${value};`);\n  }'
  )
  .replace(
    /Object\.entries\(theme\.shadows\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--shadow-\${key}:\s*\${value};`\);\s*\}/g,
    'for (const [key, value] of Object.entries(theme.shadows)) {\n    lines.push(`  --shadow-${key}: ${value};`);\n  }'
  )
  .replace(
    /Object\.entries\(theme\.transitions\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--transition-\${key}:\s*\${value};`\);\s*\}/g,
    'for (const [key, value] of Object.entries(theme.transitions)) {\n    lines.push(`  --transition-${key}: ${value};`);\n  }'
  )
  .replace(
    /Object\.entries\(theme\.zIndex\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--z-\${key}:\s*\${value};`\);\s*\}/g,
    'for (const [key, value] of Object.entries(theme.zIndex)) {\n    lines.push(`  --z-${key}: ${value};`);\n  }'
  );

fs.writeFileSync(filePath, fixedContent);
console.log('Fixed tokens.ts');