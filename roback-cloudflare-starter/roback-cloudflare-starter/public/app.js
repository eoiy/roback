const button = document.getElementById("connect");
const statusEl = document.getElementById("status");
const resultEl = document.getElementById("result");
const profileEl = document.getElementById("profile");

button.addEventListener("click", async () => {
  const apiBase = window.ROBACK_API_BASE;
  if (!apiBase || apiBase.includes("REPLACE-WITH")) {
    statusEl.textContent = "Setup required: configure the Worker URL in config.js first.";
    return;
  }
  button.disabled = true;
  statusEl.textContent = "Preparing secure Roblox authorization…";
  try {
    const response = await fetch(`${apiBase}/auth/start`, { method: "POST" });
    if (!response.ok) throw new Error("Could not start authorization.");
    const data = await response.json();
    if (!data.authorization_url) throw new Error("Authorization URL was not returned.");
    window.location.assign(data.authorization_url);
  } catch (error) {
    statusEl.textContent = `${error.message} Please try again later.`;
    button.disabled = false;
  }
});

const params = new URLSearchParams(window.location.search);
if (params.get("linked") === "1") {
  resultEl.classList.remove("hidden");
  profileEl.textContent = `Username: ${params.get("username") || "Linked"} · Roblox User ID: ${params.get("user_id") || "Unavailable"}`;
  statusEl.textContent = "Roblox account authorization completed.";
} else if (params.get("error")) {
  statusEl.textContent = `Authorization was not completed: ${params.get("error")}`;
}
