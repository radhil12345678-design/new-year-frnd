# New Year Secret Friend

A mobile-friendly Secret Friend reveal website for roll numbers 1–56.

## Features
- Uses the supplied fixed assignment list.
- A device can submit only one roll number.
- A roll number can be claimed only once.
- The server saves claims in `claims.json`.
- A saved result is restored when the same browser/device reopens the website.
- No back-to-home button after revealing.

## Run locally
```bash
npm install
npm start
```
Open http://localhost:3000

## Deploy to Render
1. Push the contents of this folder to a GitHub repository.
2. In Render, create a new Blueprint and select that repository.
3. Render reads `render.yaml` and creates the web service plus a persistent disk.
4. Deploy and open the generated `onrender.com` address.

**Important:** The persistent disk is required. Do not remove the disk or change `DATA_DIR`,
otherwise saved claims may not survive a redeploy. Keep a single running service instance
because this simple JSON store is designed for one instance.

## Important limitation
The one-device restriction uses browser local storage to recognise the same device.
If someone clears site data, switches browser, or uses another device, the site cannot
prove they are the same person. For strict identity verification, add individual access
codes or organiser-managed authentication.
