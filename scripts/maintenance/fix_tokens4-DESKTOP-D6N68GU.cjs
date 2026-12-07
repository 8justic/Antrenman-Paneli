const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'src/design-system/tokens.ts');
const content = fs.readFileSync(filePath, 'utf8');

// Replace all remaining forEach patterns with for...of
const fixedContent = content
  // Spacing
  .replace(
    /Object\.entries\(theme\.spacing\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--space-\${key}:\s*\${value};`\);\s*\}/g,
    'for (const [key, value] of Object.entries(theme.spacing)) {\n    lines.push(`  --space-${key}: ${value};`);\n  }'
  )
  // Typography fontSizes
  .replace(
    /Object\.entries\(theme\.typography\.fontSizes\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--font-size-\${key}:\s*\${value};`\);\s*\}/g,
    'for (const [key, value] of Object.entries(theme.typography.fontSizes)) {\n    lines.push(`  --font-size-${key}: ${value};`);\n  }'
  )
  // Typography fontWeights
  .replace(
    /Object\.entries\(theme\.typography\.fontWeights\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--font-weight-\${key}:\s*\${value};`\);\s*\}/g,
    'for (const [key, value] of Object.entries(theme.typography.fontWeights)) {\n    lines.push(`  --font-weight-${key}: ${value};`);\n  }'
  )
  // Border radius
  .replace(
    /Object\.entries\(theme\.borderRadius\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--radius-\${key}:\s*\${value};`\);\s*\}/g,
    'for (const [key, value] of Object.entries(theme.borderRadius)) {\n    lines.push(`  --radius-${key}: ${value};`);\n  }'
  )
  // Shadows
  .replace(
    /Object\.entries\(theme\.shadows\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--shadow-\${key}:\s*\${value};`\);\s*\}/g,
    'for (const [key, value] of Object.entries(theme.shadows)) {\n    lines.push(`  --shadow-${key}: ${value};`);\n  }'
  )
  // Transitions
  .replace(
    /Object\.entries\(theme\.transitions\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--transition-\${key}:\s*\${value};`\);\s*\}/g,
    'for (const [key, value] of Object.entries(theme.transitions)) {\n    lines.push(`  --transition-${key}: ${value};`);\n  }'
  )
  // Z-index
  .replace(
    /Object\.entries\(theme\.zIndex\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--z-\${key}:\s*\${value};`\);\s*\}/g,
    'for (const [key, value] of Object.entries(theme.zIndex)) {\n    lines.push(`  --z-${key}: ${value};`);\n  }'
  )
  // Spacing (from generateCSSVariables)
  .replace(
    /Object\.entries\(theme\.spacing\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--space-\${key}:\s*\${value};`\);\s*\}/g,
    'for (const [key, value] of Object.entries(theme.spacing)) {\n    lines.push(`  --space-${key}: ${value};`);\n  }'
  )
  // Typography fontSizes (generateCSSVariables)
  .replace(
    /Object\.entries\(theme\.typography\.fontSizes\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--font-size-\${key}:\s*\${value};`\);\s*\}/g,
    'for (const [key, value] of Object.entries(theme.typography.fontSizes)) {\n    lines.push(`  --font-size-${key}: ${value};`);\n  }'
  )
  // Typography fontWeights (generateCSSVariables)
  .replace(
    /Object\.entries\(theme\.typography\.fontWeights\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--font-weight-\${key}:\s*\${value};`\);\s*\}/g,
    'for (const [key, value] of Object.entries(theme.typography.fontWeights)) {\n    lines.push(`  --font-weight-${key}: ${value};`);\n  }'
  )
  // Border radius (generateCSSVariables)
  .replace(
    /Object\.entries\(theme\.borderRadius\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--radius-\${key}:\s*\${value};`\);\s*\}/g,
    'for (const [key, value] of Object.entries(theme.borderRadius)) {\n    lines.push(`  --radius-${key}: ${value};`);\n  }'
  )
  // Shadows (generateCSSVariables)
  .replace(
    /Object\.entries\(theme\.shadows\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--shadow-\${key}:\s*\${value};`\);\s*\}/g,
    'for (const [key, value] of Object.entries(theme.shadows)) {\n    lines.push(`  --shadow-${key}: ${value};`);\n  }'
  )
  // Transitions (generateCSSVariables)
  .replace(
    /Object\.entries\(theme\.transitions\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--transition-\${key}:\s*\${value};`\);\s*\}/g,
    'for (const [key, value] of Object.entries(theme.transitions)) {\n    lines.push(`  --transition-${key}: ${value};`);\n  }'
  )
  // Z-index (generateCSSVariables)
  .replace(
    /Object\.entries\(theme\.zIndex\)\.forEach\(\(\s*\[\s*key\s*,\s*value\s*\]\s*\)\s*=>\s*\{\s*lines\.push\(`\s*--z-\${key}:\s*\${value};`\);\s*\}/g,
    'for (const [key, value] of Object.entries(theme.zIndex)) {\n    lines.push(`  --z-${key}: ${value};`);\n  }'
  );

fs.writeFileSync(filePath, fixedContent);
console.log('Fixed tokens.ts');