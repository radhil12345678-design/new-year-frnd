const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "claims.json");
const assignments = require("./assignments.json");

app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(__dirname, "public")));

function loadClaims() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return { byDevice: {}, byRoll: {} };
    throw error;
  }
}

let claims;
try {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  claims = loadClaims();
} catch (error) {
  console.error("Could not load saved claims:", error);
  process.exit(1);
}

function saveClaims() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempFile = DATA_FILE + ".tmp";
  fs.writeFileSync(tempFile, JSON.stringify(claims, null, 2));
  fs.renameSync(tempFile, DATA_FILE);
}

function cleanDeviceId(value) {
  return typeof value === "string" && /^[a-f0-9-]{20,80}$/i.test(value)
    ? value : null;
}

function cleanRoll(value) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 56 ? String(n) : null;
}

app.get("/api/session", (req, res) => {
  const deviceId = cleanDeviceId(req.query.deviceId);
  if (!deviceId) return res.json({ claimed: false });
  const claim = claims.byDevice[deviceId];
  if (!claim) return res.json({ claimed: false });
  return res.json({ claimed: true, rollNo: claim.rollNo, friendNo: claim.friendNo });
});

app.post("/api/reveal", (req, res) => {
  const deviceId = cleanDeviceId(req.body.deviceId);
  const rollNo = cleanRoll(req.body.rollNo);

  if (!deviceId) return res.status(400).json({ error: "Please refresh the page and try again." });
  if (!rollNo) return res.status(400).json({ error: "Enter a valid roll number from 1 to 56." });

  // A device can reveal only one roll number.
  const deviceClaim = claims.byDevice[deviceId];
  if (deviceClaim) {
    if (deviceClaim.rollNo !== rollNo) {
      return res.status(409).json({ error: "This device has already used its one attempt." });
    }
    return res.json({ rollNo, friendNo: deviceClaim.friendNo, alreadyRevealed: true });
  }

  // A roll number can be claimed only once.
  const rollClaim = claims.byRoll[rollNo];
  if (rollClaim) {
    return res.status(409).json({ error: "This roll number has already been used on another device. Please contact the organiser if this is a mistake." });
  }

  const friendNo = assignments[rollNo];
  const claim = { rollNo, friendNo, revealedAt: new Date().toISOString() };
  claims.byDevice[deviceId] = claim;
  claims.byRoll[rollNo] = { deviceId, friendNo, revealedAt: claim.revealedAt };

  try {
    saveClaims();
  } catch (error) {
    delete claims.byDevice[deviceId];
    delete claims.byRoll[rollNo];
    console.error("Could not save claim:", error);
    return res.status(500).json({ error: "Could not save your result. Please try again." });
  }

  return res.json({ rollNo, friendNo, alreadyRevealed: false });
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => console.log(`Secret Friend site running on port ${PORT}`));
