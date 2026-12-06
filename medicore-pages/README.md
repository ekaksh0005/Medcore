# MediCore demo on GitHub Pages, behind a username and password

GitHub Pages can only host plain files. It cannot run a login server, and a free GitHub Pages
site is public. So this project **encrypts** the whole demo with your username and password
before you push it. GitHub only ever holds scrambled data. The demo is decrypted in the browser
when you sign in.

```
medicore-pages/
  src/          the readable demo. Stays on your computer only (listed in .gitignore)
  build.js      encrypts src/ into docs/
  docs/         made by build.js: the sign-in page and the encrypted demo. This is what GitHub serves
  .gitignore    keeps src/ out of GitHub
```

## What you need

- **Node.js** (the LTS version, from nodejs.org)
- **Git** (from git-scm.com)
- **VS Code**
- A **GitHub account**

## First time setup

1. Unzip `medicore-pages.zip`. In VS Code, choose **File → Open Folder** and open `medicore-pages`.
2. Open a terminal with **Terminal → New Terminal** and run:

   ```bash
   node build.js
   ```

   Choose a username and a password. The password needs at least 14 characters; four or five
   random words work well, for example `mango-river-tiger-lamp-42`. It stays hidden while you type.
   This creates the `docs` folder.

3. On github.com, click **New repository**. Name it `medicore-demo`, choose **Public**, and do
   **not** add a README. Then click **Create repository**.

4. Back in the VS Code terminal (replace `YOUR-GITHUB-NAME`):

   ```bash
   git init
   git add .
   git status
   ```

   **Check the list `git status` prints.** You should see `build.js`, `README.md`, `.gitignore` and
   the `docs/` files. You must **not** see anything under `src/`. If you do, stop and do not push.

   ```bash
   git commit -m "MediCore encrypted demo"
   git branch -M main
   git remote add origin https://github.com/YOUR-GITHUB-NAME/medicore-demo.git
   git push -u origin main
   ```

5. On GitHub, open the repository's **Settings → Pages**. Under **Build and deployment**, set
   **Source** to **Deploy from a branch**, **Branch** to `main`, and the folder to **/docs**. Click **Save**.

6. Wait 1 to 2 minutes. Your site is at
   `https://YOUR-GITHUB-NAME.github.io/medicore-demo/`

## Using it

- **Sign in** with the username and password you chose in `build.js`.
- **Staying signed in:** you stay signed in while that browser tab is open, even if you refresh.
- **Signing out:** click **Lock and sign out** at the bottom of the left sidebar, or close the tab.

## Changing the demo or the password

Edit the files in `src/`, or just choose a new password, then run:

```bash
node build.js
git add .
git commit -m "Update demo"
git push
```

Every build uses the username and password you type that time. The site updates in a minute or two.

## How safe this is, honestly

- **What is protected:** what GitHub stores and serves is encrypted with AES-256-GCM. The key is
  made from your username and password with 600,000 rounds of PBKDF2-SHA256. Without both, the
  demo cannot be read, not even by looking at the page source.
- **Your password is the only lock.** Anyone can download the encrypted file and try passwords on
  their own computer, and there is no lockout after wrong attempts, because GitHub Pages can't count
  them. The 600,000 rounds make each guess slow, so a long random password stays safe. A short or
  common one does not.
- **Old versions stay readable with old passwords.** Git keeps every earlier version. After you change
  the password, an old version can still be opened with the old password by anyone who has it.
- **Never push `src/`.** It is the readable demo. `.gitignore` keeps it out, but always check
  `git status` before your first push. Keep a backup copy of `src/` somewhere safe.
- **Sample data only.** Never put real patient information in the demo.
