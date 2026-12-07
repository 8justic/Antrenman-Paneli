const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'src/design-system/tokens.ts');
const content = fs.readFileSync(filePath, 'utf8');

// Add semicolons after closing braces of forEach blocks
const fixedContent = content
  // Add semicolon after }); on line 422
  .replace(/(\s*\}\);\s*\n\s*for)/g, '$1;\n')
  // Add semicolons after other forEach blocks
  .replace(/(\s*\}\);\s*\n\s*for)/g, '$1;\n')
  // Add semicolons after for loops that are followed by for loops
  .replace(/(\s*\}\s*\n\s*for)/g, '$1;\n')
  // Fix any missing semicolons before for loops
  .replace(/(\s*\}\s*)\n\s*for/g, '$1;\n  for');

fs.writeFileSync(path.join(__dirname, 'src/design-system/tokens.ts'), fixedContent);
console.log('Fixed tokens.ts semicolons');