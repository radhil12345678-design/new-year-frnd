# New Year Friend

Node.js/Express website for 56 students. Assignments are read from the committed `assignments.json` file and are never generated at runtime. The server validates the complete one-to-one mapping at startup.

## Render deployment (no database required)

1. Upload the **contents** of this folder to the root of a GitHub repository. `package.json`, `server.js`, and `assignments.json` must be visible at the repository's top level.
2. In Render choose **New + → Web Service**, connect the repository, and select the **Node** runtime, not Docker.
3. Set Build Command to `npm install` and Start Command to `npm start`.
4. In the web service's **Environment** settings, add:
   - `ADMIN_PASSWORD`: your private admin password (at least 12 characters).
   - `SESSION_SECRET`: a unique random secret (at least 32 characters).
5. Deploy. No PostgreSQL database or persistent disk is needed.

Keep both secrets out of GitHub. Do not add `DATABASE_URL`.

## Assignment persistence

The assignment file is committed in Git and treated as read-only by the app. Restarts and redeployments do not change assignments. Keep `assignments.json` committed and do not replace it with a newly generated file.

## Admin

Open `/admin.html` and log in with `ADMIN_PASSWORD`. Admin API responses require a signed, HttpOnly, Secure-in-production, SameSite=Strict cookie that expires after two hours. The signed stateless cookie avoids a database-backed session store. The public reveal API returns only the requesting roll number's friend.

Note: roll numbers alone are not identity verification. The reveal endpoint is rate-limited, but students could try other roll numbers. Individual PINs would be needed for stronger student privacy.


## Updated assignment configuration
Three fixed assignments are preserved: roll 35 -> 55, roll 33 -> 39, and roll 31 -> 50. All other rolls were randomly assigned in a complete unique draw (no student receives themselves).

## One-attempt rule

Each browser stores a signed, HttpOnly attempt cookie after its first valid roll-number reveal. Further reveal requests from that browser are rejected, including if the page is refreshed. This is a practical browser-level restriction, not identity verification: a student could bypass it by switching browsers/devices or clearing browser data. For a strict one-attempt-per-student rule across all devices, use individual student PINs plus a persistent database.
