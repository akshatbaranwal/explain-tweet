(function () {
  function findMainTweet() {
    const urlMatch = window.location.pathname.match(/\/status\/(\d+)/);
    if (!urlMatch) return null;

    const tweetId = urlMatch[1];
    const articles = document.querySelectorAll('article[data-testid="tweet"]');

    for (const article of articles) {
      const links = article.querySelectorAll('a[href*="/status/"]');
      for (const link of links) {
        if (link.href.includes(`/status/${tweetId}`)) {
          return article;
        }
      }
    }

    // Fallback: first tweet article on the page
    return articles[0] || null;
  }

  function flashTweet(element) {
    const rect = element.getBoundingClientRect();
    const overlay = document.createElement("div");
    Object.assign(overlay.style, {
      position: "fixed",
      top: rect.top + "px",
      left: rect.left + "px",
      width: rect.width + "px",
      height: rect.height + "px",
      border: "3px solid #10a37f",
      borderRadius: "12px",
      pointerEvents: "none",
      zIndex: "999999",
      transition: "opacity 0.6s ease-out",
    });
    document.body.appendChild(overlay);
    requestAnimationFrame(() => {
      overlay.style.opacity = "0";
      setTimeout(() => overlay.remove(), 600);
    });
  }

  browser.runtime.onMessage.addListener((message) => {
    if (message.action !== "getTweetRect") return false;

    const tweet = findMainTweet();
    if (!tweet) {
      return Promise.resolve({ error: "Could not find the main tweet on this page." });
    }

    // Scroll the tweet into the center of the viewport
    tweet.scrollIntoView({ block: "center", behavior: "instant" });

    // Wait two frames for scroll + paint to settle
    return new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const rect = tweet.getBoundingClientRect();

          // Clamp to visible viewport
          const x = Math.max(0, rect.x);
          const y = Math.max(0, rect.y);
          const right = Math.min(rect.right, window.innerWidth);
          const bottom = Math.min(rect.bottom, window.innerHeight);

          flashTweet(tweet);

          resolve({
            x,
            y,
            width: right - x,
            height: bottom - y,
            devicePixelRatio: window.devicePixelRatio,
          });
        });
      });
    });
  });
})();
