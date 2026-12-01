// 데이터 암호화: 임의의 "데이터 키"로 월별 데이터를 암호화하고,
// 데이터 키는 비밀번호로 한 번 더 감싸서(auth 행) 저장합니다.
// → 비밀번호를 바꿔도 월별 데이터를 다시 암호화할 필요가 없습니다.
const enc = new TextEncoder(), dec = new TextDecoder();
const toB64 = (buf) => {
  const b = new Uint8Array(buf); let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const newSalt = () => toB64(crypto.getRandomValues(new Uint8Array(16)));

async function deriveKey(password, saltB64) {
  const base = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: fromB64(saltB64), iterations: 200000, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export const newDataKey = () => crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);

// 데이터 키를 비밀번호로 감싸서 auth 행에 저장할 문자열로 만듭니다
export async function wrapDataKey(dk, password, salt) {
  const raw = await crypto.subtle.exportKey("raw", dk);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await deriveKey(password, salt), raw);
  return JSON.stringify({ v: 2, salt, iv: toB64(iv), data: toB64(ct) });
}

// 비밀번호가 틀리면 예외가 발생합니다
export async function unwrapDataKey(authRaw, password) {
  const e = JSON.parse(authRaw);
  const raw = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(e.iv) }, await deriveKey(password, e.salt), fromB64(e.data));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", true, ["encrypt", "decrypt"]);
}

export async function encryptJson(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(obj)));
  return JSON.stringify({ v: 2, iv: toB64(iv), data: toB64(ct) });
}

export async function decryptJson(key, raw) {
  const e = JSON.parse(raw);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(e.iv) }, key, fromB64(e.data));
  return JSON.parse(dec.decode(pt));
}
