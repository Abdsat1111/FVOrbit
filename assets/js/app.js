const CONFIG_URL = "data/config.json";
const MANIFEST_URL = "data/manifest.enc";
const PBKDF2_ITERATIONS = 600000;

const loginView = document.getElementById("login-view");
const libraryView = document.getElementById("library-view");
const loginForm = document.getElementById("login-form");
const passwordInput = document.getElementById("password");
const loginError = document.getElementById("login-error");
const fileGrid = document.getElementById("file-grid");
const emptyState = document.getElementById("empty-state");
const searchInput = document.getElementById("search");
const fileCount = document.getElementById("file-count");
const libraryMessage = document.getElementById("library-message");
let unlockedFiles = [];
let cryptoKey = null;

function bytesToBase64(bytes) {
  let binary = "";
  bytes.forEach(b => binary += String.fromCharCode(b));
  return btoa(binary);
}
function base64ToBytes(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
async function deriveKey(password, salt, iterations = PBKDF2_ITERATIONS) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2", salt, iterations, hash:"SHA-256"}, material, {name:"AES-GCM", length:256}, false, ["decrypt"]);
}
async function decryptBytes(buffer, key) {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 29) throw new Error("Encrypted data is incomplete.");
  const iv = bytes.slice(0, 12);
  const ciphertext = bytes.slice(12);
  return new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM", iv}, key, ciphertext));
}
function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB","MB","GB","TB"];
  let n = bytes / 1024, i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(n >= 10 ? 0 : 1)} ${units[i]}`;
}
function iconFor(name) {
  const ext = (name.split(".").pop() || "").toLowerCase();
  if (["png","jpg","jpeg","gif","webp","svg"].includes(ext)) return "▧";
  if (["mp4","mov","mkv","webm"].includes(ext)) return "▶";
  if (["mp3","wav","flac","m4a"].includes(ext)) return "♫";
  if (["zip","rar","7z","tar"].includes(ext)) return "▤";
  if (["pdf"].includes(ext)) return "PDF";
  if (["exe","msi","apk"].includes(ext)) return "◇";
  return "▧";
}
function showLibrary(files) {
  unlockedFiles = files;
  loginView.classList.add("hidden");
  libraryView.classList.remove("hidden");
  searchInput.value = "";
  renderFiles(files);
}
function renderFiles(files) {
  fileGrid.innerHTML = "";
  fileCount.textContent = `${files.length} ${files.length === 1 ? "FILE" : "FILES"}`;
  emptyState.classList.toggle("hidden", files.length !== 0);
  files.forEach(file => {
    const card = document.createElement("article");
    card.className = "file-card";
    const top = document.createElement("div"); top.className = "file-top";
    const icon = document.createElement("div"); icon.className = "file-icon"; icon.textContent = iconFor(file.name);
    const type = document.createElement("span"); type.className = "file-type"; type.textContent = (file.name.split(".").pop() || "FILE").toUpperCase();
    top.append(icon, type);
    const name = document.createElement("h3"); name.className = "file-name"; name.textContent = file.name;
    const meta = document.createElement("div"); meta.className = "file-meta"; meta.textContent = formatBytes(file.size);
    const button = document.createElement("button"); button.className = "download-button"; button.textContent = "↓  Download file";
    button.addEventListener("click", () => downloadFile(file, button));
    card.append(top, name, meta, button); fileGrid.append(card);
  });
}
async function downloadFile(file, button) {
  button.disabled = true; button.textContent = "Decrypting...";
  try {
    const response = await fetch(`data/files/${encodeURIComponent(file.id)}.bin`, {cache:"no-store"});
    if (!response.ok) throw new Error(`Could not retrieve file (${response.status}).`);
    const decrypted = await decryptBytes(await response.arrayBuffer(), cryptoKey);
    const blob = new Blob([decrypted], {type:file.type || "application/octet-stream"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    button.textContent = "Downloaded ✓";
    setTimeout(() => { button.textContent = "↓  Download file"; button.disabled = false; }, 1800);
  } catch (error) {
    button.textContent = "Download failed"; button.disabled = false;
    libraryMessage.textContent = error.message;
  }
}
loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  loginError.textContent = "";
  const password = passwordInput.value;
  if (!password) return;
  const submit = loginForm.querySelector("button");
  submit.disabled = true; submit.querySelector("span").textContent = "Unlocking...";
  try {
    const configResponse = await fetch(CONFIG_URL, {cache:"no-store"});
    if (!configResponse.ok) throw new Error("The library has not been published yet. Add your encrypted files first.");
    const config = await configResponse.json();
    if (!config.salt || !Number.isInteger(config.iterations)) throw new Error("Library configuration is invalid.");
    const key = await deriveKey(password, base64ToBytes(config.salt), config.iterations);
    const manifestResponse = await fetch(MANIFEST_URL, {cache:"no-store"});
    if (!manifestResponse.ok) throw new Error("Encrypted file list not found.");
    const plaintext = await decryptBytes(await manifestResponse.arrayBuffer(), key);
    const manifest = JSON.parse(new TextDecoder().decode(plaintext));
    if (!Array.isArray(manifest.files)) throw new Error("File list format is invalid.");
    cryptoKey = key;
    passwordInput.value = "";
    showLibrary(manifest.files);
  } catch (error) {
    cryptoKey = null;
    loginError.textContent = error.name === "OperationError" ? "Incorrect password." : error.message;
  } finally {
    submit.disabled = false; submit.querySelector("span").textContent = "Unlock library";
  }
});
searchInput.addEventListener("input", () => {
  const q = searchInput.value.trim().toLowerCase();
  renderFiles(unlockedFiles.filter(f => f.name.toLowerCase().includes(q)));
});
document.getElementById("logout-button").addEventListener("click", () => {
  cryptoKey = null; unlockedFiles = [];
  fileGrid.innerHTML = ""; libraryMessage.textContent = "";
  libraryView.classList.add("hidden"); loginView.classList.remove("hidden");
  loginError.textContent = ""; passwordInput.focus();
});
