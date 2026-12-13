# Deploy Ultimate Chess (permanent public server)

You need a free **GitHub** account and a free **Render** account.

## 1. Put the files on GitHub

The easiest clean start:

1. On GitHub, **delete the old repository** (Settings → scroll to the bottom → Delete this repository), or empty it.
2. Create a new repository: **+ → New repository**, name it `ultimate-chess`, choose **Private**, click **Create repository**.
3. Unzip `ultimate-chess-deploy.zip`. You should see `package.json`, `client`, `server` … directly inside.
   **Do not upload any .zip file and do not upload `node_modules`.**
4. On the repo page click **"uploading an existing file"**.
5. Select **everything inside** the unzipped folder (Ctrl+A), drag it into the upload box, then **Commit changes**.
6. Check the repo page: `package.json` must be listed at the top level. If it is, you are good.

## 2. Deploy on Render

1. Go to **render.com**, sign up with GitHub.
2. **New + → Web Service** → pick the `ultimate-chess` repo.
3. Use:

   | Setting | Value |
   | --- | --- |
   | Name | `ultimate-chess` |
   | Language | Node |
   | Build Command | `npm install && npm run build` |
   | Start Command | `npm start` |

4. **Create Web Service** and wait. You get `https://ultimate-chess.onrender.com` (your name may differ).

## 3. Keep players between restarts (optional)

Free Render services wipe their disk. To keep accounts and ratings:

1. Service → **Disks → Add Disk**, mount path `/var/data` (paid plan).
2. Environment variable **`DATA_DIR`** = `/var/data`.

## 4. Play

- Anyone opens the URL in a browser (Chromebook is fine) - no download needed.
- One player: **Create room** → share the 6-letter code. The other: **Join room**.
- Or both use **Quick match**.

## Troubleshooting

- `npm error path .../package.json` → `package.json` is not at the top of the repo. Fix the repo layout (step 1).
- Free Render sleeps after ~15 idle minutes; the first visit takes ~30 s to wake.
