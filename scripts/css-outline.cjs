const fs = require('fs');
const file = process.argv[2] || 'src/App.css';
const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
lines.forEach((line, index) => {
  if (/^\/\* =+/.test(line) || /^\.[A-Za-z0-9_-]+[\s,{:.#>]/.test(line) || /^@media/.test(line)) {
    console.log(`${index + 1}: ${line.trim()}`);
  }
});
