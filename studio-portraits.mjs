const directory = 'assets/enemy-portraits/';
const maxBytes = 1024 * 1024;
const pathPattern = /^assets\/enemy-portraits\/[a-f0-9]{64}\.webp$/;
const base64Pattern = /^[A-Za-z0-9+/]+={0,2}$/;

async function portraitPath(bytes) {
  const digest = await crypto.subtle.digest('SHA-256',bytes);
  const hex = Array.from(new Uint8Array(digest),byte => byte.toString(16).padStart(2,'0')).join('');
  return directory + hex + '.webp';
}

export function isPortraitUpload(path, content) {
  if (!pathPattern.test(path) || typeof content !== 'string' ||
      content.length > 4 * Math.ceil(maxBytes / 3) || content.length % 4 || !base64Pattern.test(content)) return false;
  const header = atob(content.slice(0,16));
  const size = content.length / 4 * 3 - (content.endsWith('==') ? 2 : content.endsWith('=') ? 1 : 0);
  return size >= 12 && size <= maxBytes && header.startsWith('RIFF') && header.slice(8) === 'WEBP' &&
    new DataView(Uint8Array.from(header,character => character.charCodeAt(0)).buffer).getUint32(4,true) === size - 8;
}

export const decodeBase64 = content => Uint8Array.from(atob(content),character => character.charCodeAt(0));

export async function verifyPortraitUpload(path, content) {
  const bytes = decodeBase64(content);
  if (await portraitPath(bytes) !== path) throw new Error('Portrait file does not match its draft path: ' + path);
  return bytes;
}

export const sameBytes = (left, right) =>
  left?.length === right.length && right.every((byte,index) => byte === left[index]);

export function studioPortraitSource(snapshot, path) {
  const content = snapshot.portraitImages?.[path];
  return content ? 'data:image/webp;base64,' + content : './' + path;
}

export async function preparePortraitUpload(file) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    try { await image.decode(); } catch { throw new Error('This file could not be opened as an image. Choose a different image.'); }
    const scale = Math.min(1,1024 / Math.max(image.naturalWidth,image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1,Math.round(image.naturalHeight * scale));
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    const prefix = 'data:image/webp;base64,';
    let encoded = canvas.toDataURL('image/webp',0.85);
    if (encoded.length > prefix.length + 4 * Math.ceil(maxBytes / 3)) encoded = canvas.toDataURL('image/webp',0.65);
    if (!encoded.startsWith(prefix)) throw new Error('This browser could not prepare the image for upload.');
    const content = encoded.slice(prefix.length);
    const path = await portraitPath(decodeBase64(content));
    if (!isPortraitUpload(path,content)) throw new Error('This browser could not prepare the image for upload.');
    return {path,content};
  } finally {
    URL.revokeObjectURL(url);
  }
}
