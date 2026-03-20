async function explainTweet() {
  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });

    if (!tab?.url?.match(/https?:\/\/(x\.com|twitter\.com)\//)) {
      console.warn("Explain Tweet: not on a Twitter/X page");
      return;
    }

    // Ask content script for the tweet's bounding rect
    let rect;
    try {
      rect = await browser.tabs.sendMessage(tab.id, { action: "getTweetRect" });
    } catch (e) {
      console.error("Explain Tweet: content script not reachable — refresh the page.", e);
      return;
    }

    if (rect.error) {
      console.error("Explain Tweet:", rect.error);
      return;
    }

    // Capture the visible tab as a PNG data-URL
    const screenshot = await browser.tabs.captureVisibleTab(null, { format: "png" });

    // Crop to just the tweet
    const croppedBlob = await cropScreenshot(screenshot, rect);

    // Store screenshot for the claude.ai content script to pick up
    const reader = new FileReader();
    const dataUrl = await new Promise((resolve) => {
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(croppedBlob);
    });
    await browser.storage.local.set({ tweetScreenshot: dataUrl });

    // Also copy to clipboard as a fallback
    try {
      const arrayBuffer = await croppedBlob.arrayBuffer();
      await browser.clipboard.setImageData(arrayBuffer, "png");
    } catch (e) {
      console.warn("Explain Tweet: clipboard copy failed", e);
    }

    // Open Claude in a new tab and inject the content script after it loads
    const claudeTab = await browser.tabs.create({ url: "https://claude.ai/new?incognito" });

    // Wait for the tab to finish loading, then inject content-claude.js
    browser.tabs.onUpdated.addListener(function listener(tabId, changeInfo) {
      if (tabId === claudeTab.id && changeInfo.status === "complete") {
        browser.tabs.onUpdated.removeListener(listener);
        // Give React a moment to hydrate before injecting
        setTimeout(() => {
          browser.tabs.executeScript(claudeTab.id, { file: "content-claude.js" });
        }, 1000);
      }
    });
  } catch (err) {
    console.error("Explain Tweet error:", err);
  }
}

// Trigger via keyboard shortcut
browser.commands.onCommand.addListener((command) => {
  if (command === "explain-tweet") explainTweet();
});

// Trigger via toolbar button
browser.browserAction.onClicked.addListener(() => explainTweet());

/**
 * Crop a full-page screenshot data-URL to the given rect,
 * accounting for devicePixelRatio.
 */
function cropScreenshot(dataUrl, rect) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const dpr = rect.devicePixelRatio || 1;
      const sx = Math.round(rect.x * dpr);
      const sy = Math.round(rect.y * dpr);
      const sw = Math.round(rect.width * dpr);
      const sh = Math.round(rect.height * dpr);

      const canvas = document.createElement("canvas");
      canvas.width = sw;
      canvas.height = sh;

      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Canvas toBlob failed"));
      }, "image/png");
    };
    img.onerror = () => reject(new Error("Failed to load screenshot"));
    img.src = dataUrl;
  });
}
