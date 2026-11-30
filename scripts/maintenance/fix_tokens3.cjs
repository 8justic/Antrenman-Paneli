const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'src/design-system/tokens.ts');
const content = fs.readFileSync(filePath, 'utf8');

// Fix the specific line with extra });
const fixedContent = content
  .replace(/(\s*\}\);\s*\n\s*(?=\/\/|\s*for|\s*lines\.push|\s*return))/g, '$1\n')
  .replace(/\);\s*\n\s*\/\//g, '\n  //');

fs.writeFileSync(filePath, fixedContent);
console.log('Fixed tokens.ts');