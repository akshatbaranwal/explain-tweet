(function () {
  const DEFAULT_PROMPT = "Explain this tweet briefly.";

  async function run() {
    console.log("[Explain Tweet] content-claude.js running");

    // Check if there's a screenshot waiting
    const data = await browser.storage.local.get(["tweetScreenshot"]);
    if (!data.tweetScreenshot) {
      console.log("[Explain Tweet] no screenshot in storage, aborting");
      return;
    }

    // Clear immediately so this doesn't re-trigger
    await browser.storage.local.remove(["tweetScreenshot"]);
    console.log("[Explain Tweet] screenshot found, processing");

    const dataUrl = data.tweetScreenshot;

    // Convert data URL to a File object
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const file = new File([blob], "tweet.png", { type: "image/png" });
    console.log("[Explain Tweet] file created, size:", blob.size);

    // Wait for claude.ai's chat UI to hydrate
    const editor = await waitFor(
      () =>
        document.querySelector(
          'div[data-testid="chat-input"][contenteditable="true"]'
        ) || document.querySelector('div[contenteditable="true"].ProseMirror'),
      15000
    );
    if (!editor) {
      console.error("[Explain Tweet] chat input not found");
      return;
    }
    console.log("[Explain Tweet] editor found");

    // --- 1. Upload the screenshot ---
    const uploaded = await uploadImage(file);
    console.log("[Explain Tweet] upload result:", uploaded);

    // Wait for the upload to be processed
    await sleep(1500);

    // --- 2. Type the prompt ---
    const { prompt: userPrompt } = await browser.storage.local.get(["prompt"]);
    const promptText = userPrompt || DEFAULT_PROMPT;

    editor.focus();
    // Try execCommand
    const typed = document.execCommand("insertText", false, promptText);
    console.log("[Explain Tweet] execCommand insertText:", typed);

    if (!typed) {
      // Fallback: set textContent directly
      const p = editor.querySelector("p");
      if (p) {
        p.textContent = promptText;
      } else {
        editor.textContent = promptText;
      }
      editor.dispatchEvent(new Event("input", { bubbles: true }));
    }

    await sleep(500);

    // --- 3. Submit ---
    await submit();
    console.log("[Explain Tweet] done");
  }

  async function uploadImage(file) {
    // Method 1: hidden file input
    const fileInput =
      document.querySelector('input[data-testid="file-upload"]') ||
      document.querySelector('input[type="file"]');

    if (fileInput) {
      console.log("[Explain Tweet] found file input:", fileInput.id || fileInput.dataset.testid);
      const dt = new DataTransfer();
      dt.items.add(file);
      fileInput.files = dt.files;
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
      return "file-input";
    }

    // Method 2: paste event on editor
    console.warn("[Explain Tweet] no file input found, trying paste event");
    const editor =
      document.querySelector('div[data-testid="chat-input"][contenteditable="true"]') ||
      document.querySelector('div[contenteditable="true"].ProseMirror');

    if (editor) {
      editor.focus();
      const dt = new DataTransfer();
      dt.items.add(file);
      editor.dispatchEvent(
        new ClipboardEvent("paste", {
          bubbles: true,
          cancelable: true,
          clipboardData: dt,
        })
      );
      return "paste-event";
    }

    return "failed";
  }

  async function submit() {
    // Wait for the send button to become enabled
    const btn = await waitFor(() => {
      const el = document.querySelector('button[aria-label="Send message"]');
      if (el && !el.disabled) return el;
      // Broader fallback
      const btns = document.querySelectorAll("button");
      for (const b of btns) {
        if (
          b.getAttribute("aria-label")?.toLowerCase().includes("send") &&
          !b.disabled
        ) {
          return b;
        }
      }
      return null;
    }, 5000);

    if (btn) {
      console.log("[Explain Tweet] clicking send button");
      btn.click();
      return;
    }

    // Fallback: Enter key
    console.warn("[Explain Tweet] send button not found, trying Enter");
    const editor =
      document.querySelector('div[data-testid="chat-input"][contenteditable="true"]') ||
      document.querySelector('div[contenteditable="true"].ProseMirror');
    if (editor) {
      editor.focus();
      editor.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          code: "Enter",
          bubbles: true,
          cancelable: true,
        })
      );
    }
  }

  // --- Helpers ---

  function waitFor(fn, timeout = 5000) {
    return new Promise((resolve) => {
      const result = fn();
      if (result) return resolve(result);

      const observer = new MutationObserver(() => {
        const result = fn();
        if (result) {
          observer.disconnect();
          resolve(result);
        }
      });

      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
      });

      setTimeout(() => {
        observer.disconnect();
        resolve(null);
      }, timeout);
    });
  }

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  // Run immediately (injected by background.js at the right time)
  run();
})();
