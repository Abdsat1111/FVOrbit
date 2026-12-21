const ITERATIONS = 600000;
const picker = document.getElementById("file-picker");
const passwordInput = document.getElementById("access-password");
const statusLine = document.getElementById("status");
const downloads = document.getElementById("downloads");
const encryptButton = document.getElementById("encrypt-button");

function toBase64(bytes) {
  let binary = "";
  bytes.forEach(b => binary += String.fromCharCode(b));
  return btoa(binary);
}
function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
async function makeKey(password, salt) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:ITERATIONS,hash:"SHA-256"},material,{name:"AES-GCM",length:256},false,["encrypt"]);
}
async function encryptBuffer(buffer, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,buffer));
  const combined = new Uint8Array(iv.length + encrypted.length);
  combined.set(iv,0); combined.set(encrypted,iv.length);
  return combined;
}
function safeId() {
  return crypto.randomUUID().replaceAll("-","");
}
encryptButton.addEventListener("click", async () => {
  downloads.innerHTML = "";
  const files = [...picker.files];
  const password = passwordInput.value;
  if (!password || password.length < 12) { statusLine.textContent = "Use a shared password of at least 12 characters."; return; }
  if (!files.length) { statusLine.textContent = "Choose at least one file."; return; }
  const tooLarge = files.find(f => f.size > 90 * 1024 * 1024);
  if (tooLarge) { statusLine.textContent = `${tooLarge.name} is over 90 MB. GitHub's ordinary file limit makes this setup unsuitable for that file.`; return; }
  encryptButton.disabled = true;
  try {
    statusLine.textContent = "Deriving encryption key...";
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await makeKey(password,salt);
    const manifest = {version:1,algorithm:"AES-256-GCM",files:[]};
    const outputs = [];
    for (let i=0;i<files.length;i++) {
      const file = files[i];
      statusLine.textContent = `Encrypting ${i+1} of ${files.length}: ${file.name}`;
      const id = safeId();
      const encrypted = await encryptBuffer(await file.arrayBuffer(),key);
      outputs.push({name:`${id}.bin`,blob:new Blob([encrypted],{type:"application/octet-stream"})});
      manifest.files.push({id,name:file.name,size:file.size,type:file.type || "application/octet-stream"});
    }
    statusLine.textContent = "Encrypting private file list...";
    const manifestBytes = new TextEncoder().encode(JSON.stringify(manifest));
    const encryptedManifest = await encryptBuffer(manifestBytes,key);
    const config = {version:1,algorithm:"AES-256-GCM",kdf:"PBKDF2-SHA-256",iterations:ITERATIONS,salt:toBase64(salt)};
    outputs.unshift({name:"manifest.enc",blob:new Blob([encryptedManifest],{type:"application/octet-stream"})});
    outputs.unshift({name:"config.json",blob:new Blob([JSON.stringify(config,null,2)],{type:"application/json"})});
    statusLine.textContent = "Encryption complete. Download each item below.";
    outputs.forEach(item => {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(item.blob); link.download = item.name; link.textContent = `Download ${item.name}`;
      link.addEventListener("click",()=>setTimeout(()=>URL.revokeObjectURL(link.href),60000),{once:true});
      downloads.append(link);
    });
    const note = document.createElement("p");
    note.textContent = "Save config.json and manifest.enc in data/. Save all randomly named .bin files in data/files/. Keep the password safe: if you lose it, the files cannot be recovered.";
    downloads.append(note);
  } catch (error) {
    statusLine.textContent = `Encryption failed: ${error.message}`;
  } finally {
    encryptButton.disabled = false;
  }
});
