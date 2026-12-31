const form = document.getElementById("revealForm");
const rollInput = document.getElementById("rollNo");
const button = document.getElementById("revealButton");
const message = document.getElementById("message");
const result = document.getElementById("result");
const friendNo = document.getElementById("friendNo");

function getDeviceId() {
  const key = "secretFriendDeviceId";
  let id = localStorage.getItem(key);
  if (!id) {
    id = (crypto.randomUUID ? crypto.randomUUID() : (
      "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
        const r = Math.random() * 16 | 0;
        return (c === "x" ? r : (r & 3 | 8)).toString(16);
      })
    ));
    localStorage.setItem(key, id);
  }
  return id;
}

const deviceId = getDeviceId();

function showFriend(data) {
  rollInput.value = data.rollNo;
  rollInput.disabled = true;
  button.hidden = true;
  result.hidden = false;
  friendNo.textContent = data.friendNo;
  message.textContent = data.alreadyRevealed ? "Your saved result is back." : "Your friend has been revealed!";
  message.style.color = "#86efac";
}

async function restoreSession() {
  try {
    const response = await fetch(`/api/session?deviceId=${encodeURIComponent(deviceId)}`, { cache: "no-store" });
    const data = await response.json();
    if (data.claimed) showFriend({ ...data, alreadyRevealed: true });
  } catch {
    message.textContent = "Could not check your saved result. Check your internet and refresh.";
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "";
  const rollNo = Number(rollInput.value);
  if (!Number.isInteger(rollNo) || rollNo < 1 || rollNo > 56) {
    message.textContent = "Please enter a roll number from 1 to 56.";
    return;
  }

  button.disabled = true;
  button.textContent = "Revealing...";
  try {
    const response = await fetch("/api/reveal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rollNo, deviceId })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Something went wrong.");
    showFriend(data);
  } catch (error) {
    message.textContent = error.message || "Could not connect. Please try again.";
    button.disabled = false;
    button.textContent = "Reveal my friend";
  }
});

restoreSession();
