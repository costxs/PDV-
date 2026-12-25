const fs = require('fs');
const path = require('path');

const target = 'http://localhost:3000';
const replacement = 'http://localhost:3001';

const walkSync = (dir, filelist = []) => {
    fs.readdirSync(dir).forEach(file => {
        const dirFile = path.join(dir, file);
        if (fs.statSync(dirFile).isDirectory()) {
            filelist = walkSync(dirFile, filelist);
        } else {
            filelist.push(dirFile);
        }
    });
    return filelist;
};

const files = walkSync(path.join(__dirname, 'src')).filter(f => f.endsWith('.tsx') || f.endsWith('.ts'));

files.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    if (content.includes(target)) {
        content = content.replaceAll(target, replacement);
        fs.writeFileSync(file, content);
        console.log(`Updated ${file}`);
    }
});
