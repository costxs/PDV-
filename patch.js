const fs = require('fs');
const file = 'node_modules/electron-pos-printer/dist/index.js';
let content = fs.readFileSync(file, 'utf8');
content = content.replace(
  'pageSize:{width:r,height:n}',
  "...(t.pageSize === '80mm' || t.pageSize === '76mm' ? {} : {pageSize:{width:r,height:n}})"
);
fs.writeFileSync(file, content, 'utf8');
console.log("Patched successfully!");
