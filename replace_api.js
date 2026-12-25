const fs = require('fs');
const path = require('path');

const directory = 'src';
const target = 'http://localhost:3001';
const replacement = '`${API_URL}`';

function walk(dir) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            walk(fullPath);
        } else if (fullPath.endsWith('.tsx') || fullPath.endsWith('.ts')) {
            let content = fs.readFileSync(fullPath, 'utf8');
            if (content.includes(target)) {
                console.log('Replacing in:', fullPath);
                // Handle cases where it's already in a template literal or not
                // Simplest is to replace the string including quotes
                content = content.replace(new RegExp(`'${target}`, 'g'), '`${API_URL}');
                content = content.replace(new RegExp(`"${target}`, 'g'), '`${API_URL}');
                // Also handle cases without quotes if any (unlikely for URL)
                fs.writeFileSync(fullPath, content);
            }
        }
    }
}

walk(directory);
