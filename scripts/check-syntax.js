const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const roots = ['server.js', 'src', 'public', 'scripts', 'tests'];
const files = [];

function collect(target) {
  const absolute = path.resolve(target);
  if (fs.statSync(absolute).isFile()) {
    if (absolute.endsWith('.js')) files.push(absolute);
    return;
  }

  for (const entry of fs.readdirSync(absolute, { withFileTypes: true })) {
    const child = path.join(absolute, entry.name);
    if (entry.isDirectory()) collect(child);
    else if (entry.isFile() && child.endsWith('.js')) files.push(child);
  }
}

for (const root of roots) collect(root);
for (const file of files) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}
process.stdout.write(`Syntax check passed for ${files.length} JavaScript files.\n`);
