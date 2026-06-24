const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const keyDir = path.join(__dirname, 'keys');

if (!fs.existsSync(keyDir)) {
    fs.mkdirSync(keyDir);
}

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

fs.writeFileSync(path.join(keyDir, 'private.pem'), privateKey);
fs.writeFileSync(path.join(keyDir, 'public.pem'), publicKey);

console.log('RSA Keys generated in /keys folder.');