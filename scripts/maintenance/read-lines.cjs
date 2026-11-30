const fs = require('fs');
const content = fs.readFileSync('server/app.js', 'utf8');
const lines = content.split('\n');
for (let i = 254; i <= 268; i++) {
  console.log((i+1) + ': ' + JSON.stringify(lines[i]));
}