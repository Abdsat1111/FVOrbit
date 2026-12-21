# FVOrbit — ORBIT FILES

A static encrypted file library prototype for GitHub Pages.

## Recommended editor
Visual Studio Code is recommended. Visual Studio can edit the files too; Notepad works for simple edits but is less convenient.

## Run locally
From the FVOrbit folder, open a terminal and run:

```bash
py -m http.server 8000
```

Then open:
- Website: http://localhost:8000/
- Local encryption tool: http://localhost:8000/admin/

Do not test by double-clicking `index.html`; browsers need HTTP for `fetch()` and Web Crypto.

## Add files
1. Open `/admin/` on your local server.
2. Enter a strong shared password (at least 12 characters).
3. Select files and click **Encrypt selected files**.
4. Download `config.json`, `manifest.enc`, and each generated `.bin` file.
5. Replace `data/config.json` and `data/manifest.enc`.
6. Put each `.bin` file in `data/files/`.
7. Publish the root website files and encrypted `data/` folder to GitHub Pages.

Keep the `admin/` folder local. Do not publish it. The public website does not need it.

## Important security and hosting limitations
- This is client-side encryption, not server-side access control. Anyone can download the encrypted blobs and the public website code.
- The password protects confidentiality only while it remains strong and secret. A weak password can be guessed offline.
- The admin tool is a local file-preparation tool, not a secure online admin panel. It cannot securely authenticate administrators or upload to GitHub.
- Never put GitHub tokens, passwords, or unencrypted files in the public repository.
- Ordinary GitHub repository files have a 100 MB per-file limit. The tool currently limits original files to 90 MB to allow encryption overhead. GitHub Pages has separate site and bandwidth limits.
- The repository should contain only encrypted `.bin` files, encrypted `manifest.enc`, and the public salt/algorithm settings in `config.json`.
- Losing the shared password means losing access to the encrypted files. Keep a secure backup.
- This prototype does not provide a secure way to revoke access from someone who already knows the shared password or has downloaded the encrypted data.

## Deployment
Publish the website root files and `data/` folder to the `main` branch root. Do not publish `admin/`. Keep `README.md` if desired.
