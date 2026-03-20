const DEFAULT_PROMPT = "Explain this tweet briefly.";

const promptEl = document.getElementById("prompt");
const statusEl = document.getElementById("status");

// Load saved prompt
browser.storage.local.get(["prompt"]).then((data) => {
  promptEl.value = data.prompt || DEFAULT_PROMPT;
});

document.getElementById("save").addEventListener("click", () => {
  browser.storage.local.set({ prompt: promptEl.value.trim() || DEFAULT_PROMPT });
  statusEl.classList.add("show");
  setTimeout(() => statusEl.classList.remove("show"), 1500);
});
