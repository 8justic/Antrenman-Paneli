const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'src/design-system/tokens.ts');
const content = fs.readFileSync(filePath, 'utf8');

// Fix the semicolons after for loops
const fixedContent = content
  .replace(/(\s*\}\s*);\s*\n\s*(?=\/\/|\s*for|\s*lines\.push|\s*return)/g, '$1\n')
  .replace(/(\s*\}\s*);\s*\n\s*$/gm, '$1\n')
  // Fix any double semicolons
  .replace(/;;/g, ';')
  // Fix the specific pattern
  .replace(/(\s*\}\s*);\s*(?=\n\s*(?:\/\/|\s*for|\s*lines\.push|\s*return|\s*lines\.push\('}\)))/g, '$1\n');

fs.writeFileSync(filePath, fixedContent);
console.log('Fixed tokens.ts');