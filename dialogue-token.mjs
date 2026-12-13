const encoder = new TextEncoder();
const decoder = new TextDecoder();
const scope = encoder.encode('Hell-Prom Dialogue Studio token v1');
const toBase64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const fromBase64 = value => Uint8Array.from(atob(value), character => character.charCodeAt(0));

async function deriveKey(passphrase, salt) {
  const password = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2', hash:'SHA-256', salt, iterations:600_000},
    password, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
}

export async function sealToken(token, passphrase) {
  if (passphrase.trim().length < 12) throw new Error('Choose a passphrase of at least 12 characters.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const encrypted = await crypto.subtle.encrypt({name:'AES-GCM', iv, additionalData:scope}, key, encoder.encode(token));
  return {version:1, salt:toBase64(salt), iv:toBase64(iv), encrypted:toBase64(encrypted)};
}

export async function unlockToken(vault, passphrase) {
  try {
    if (vault?.version !== 1 || typeof vault.encrypted !== 'string' || vault.encrypted.length > 4096) throw new Error();
    const salt = fromBase64(vault.salt);
    const iv = fromBase64(vault.iv);
    if (salt.length !== 16 || iv.length !== 12) throw new Error();
    const key = await deriveKey(passphrase, salt);
    const bytes = await crypto.subtle.decrypt({name:'AES-GCM', iv, additionalData:scope}, key, fromBase64(vault.encrypted));
    return decoder.decode(bytes);
  } catch {
    throw new Error('Could not unlock the saved token. Check your passphrase or reconnect with a new token.');
  }
}
