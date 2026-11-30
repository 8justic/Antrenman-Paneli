/* Temporary helper: list CSS custom properties used and defined across src CSS files */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'src');
const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) walk(full);
    else if (entry.endsWith('.css')) files.push(full);
  }
})(root);

const used = new Map();
const defined = new Map();

for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  const rel = path.relative(path.join(__dirname, '..'), file);
  for (const match of text.matchAll(/var\(\s*(--[a-zA-Z0-9.-]+)/g)) {
    if (!used.has(match[1])) used.set(match[1], new Set());
    used.get(match[1]).add(rel);
  }
  for (const match of text.matchAll(/(^|[\s;{])(--[a-zA-Z0-9.-]+)\s*:/g)) {
    if (!defined.has(match[2])) defined.set(match[2], new Set());
    defined.get(match[2]).add(rel);
  }
}

const missing = [...used.keys()].filter((name) => !defined.has(name)).sort();
console.log('USED:', used.size, 'DEFINED:', defined.size, 'UNDEFINED:', missing.length);
console.log('\n--- UNDEFINED ---');
for (const name of missing) {
  console.log(name, '<-', [...used.get(name)].join(', '));
}
console.log('\n--- ALL USED ---');
console.log([...used.keys()].sort().join('\n'));
