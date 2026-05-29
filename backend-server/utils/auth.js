const crypto = require('crypto');

const LEGACY_HASH_ALGORITHM = 'sha256';
const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_SALT_BYTES = 16;

const hashLegacyPassword = (password) =>
    crypto.createHash(LEGACY_HASH_ALGORITHM).update(String(password)).digest('hex');

const hashPassword = (password) => {
    const salt = crypto.randomBytes(SCRYPT_SALT_BYTES).toString('hex');
    const derivedKey = crypto
        .scryptSync(String(password), salt, SCRYPT_KEY_LENGTH)
        .toString('hex');

    return `scrypt$${salt}$${derivedKey}`;
};

const compareScryptPassword = (plainPassword, storedPassword) => {
    const [scheme, salt, expectedHash] = String(storedPassword).split('$');
    if (scheme !== 'scrypt' || !salt || !expectedHash) {
        return false;
    }

    const derivedKey = crypto.scryptSync(String(plainPassword), salt, expectedHash.length / 2);
    const expectedBuffer = Buffer.from(expectedHash, 'hex');

    if (derivedKey.length !== expectedBuffer.length) {
        return false;
    }

    return crypto.timingSafeEqual(derivedKey, expectedBuffer);
};

const comparePassword = (plainPassword, storedPassword) => {
    const normalizedStoredPassword = String(storedPassword || '');

    if (normalizedStoredPassword.startsWith('scrypt$')) {
        return compareScryptPassword(plainPassword, normalizedStoredPassword);
    }

    const legacyHash = hashLegacyPassword(plainPassword);
    return normalizedStoredPassword === legacyHash || normalizedStoredPassword === String(plainPassword);
};

const createSessionToken = () => crypto.randomBytes(24).toString('hex');
const hashToken = (token) =>
    crypto.createHash('sha256').update(String(token)).digest('hex');

module.exports = {
    hashPassword,
    comparePassword,
    createSessionToken,
    hashToken
};
