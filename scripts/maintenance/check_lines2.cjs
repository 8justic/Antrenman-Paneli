const fs = require('fs');
const content = fs.readFileSync('src/components/Dashboard.jsx', 'utf8');
const lines = content.split('\n');
for (let i = 615; i <= 630; i++) {
  console.log((i+1) + ': ' + JSON.stringify(lines[i]));
}