chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "active-media-picker",
    title: "Active Media Picker",
    contexts: ["page"],
  });

  chrome.contextMenus.create({
    id: "collect-all-media",
    title: "Collect All Media",
    contexts: ["page"],
  });
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === "toggle-picker") {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (tab && tab.id) {
      chrome.tabs.sendMessage(tab.id, {
        type: "TOGGLE_PICKER",
      });
    }
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "active-media-picker") {
    chrome.tabs.sendMessage(tab.id, {
      type: "TOGGLE_PICKER",
    });
  }
  if (info.menuItemId === "collect-all-media") {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: collectMedia,
    });

    if (!result || !result.length) return;

    const viewerTab = await chrome.tabs.create({
      url: chrome.runtime.getURL("viewer.html"),
    });

    chrome.tabs.onUpdated.addListener(function listener(tabId, info2) {
      if (tabId === viewerTab.id && info2.status === "complete") {
        chrome.tabs.onUpdated.removeListener(listener);

        chrome.tabs.sendMessage(viewerTab.id, {
          type: "MEDIA_LIST",
          data: result,
        });
      }
    });
  }
});

function collectMedia() {
  const list = [];
  const seenUrls = new Set();
  const minWidth = 400;
  const skipKeywords = ["lazyload", "svg", "icon"];

  document.querySelectorAll("img").forEach((img) => {
    if (img.src?.startsWith("http")) {
      if (seenUrls.has(img.src)) return;

      const src = img.src.toLowerCase();
      const className = (img.className || "").toLowerCase();
      const id = (img.id || "").toLowerCase();

      const shouldSkip = skipKeywords.some(
        (keyword) =>
          src.includes(keyword) ||
          className.includes(keyword) ||
          id.includes(keyword)
      );

      if (shouldSkip) return;

      const width = img.naturalWidth || img.width || img.clientWidth || 0;

      if (width > minWidth) {
        seenUrls.add(img.src);
        list.push({
          type: "image",
          src: img.src,
        });
      }
    }
  });

  document.querySelectorAll("video").forEach((video) => {
    const src = video.currentSrc || video.src;
    if (src?.startsWith("http") && !seenUrls.has(src)) {
      seenUrls.add(src);
      list.push({
        type: "video",
        src,
        poster: video.poster || "",
      });
    }
  });

  document.querySelectorAll("audio").forEach((audio) => {
    const src = audio.currentSrc || audio.src;
    if (src?.startsWith("http") && !seenUrls.has(src)) {
      seenUrls.add(src);
      list.push({
        type: "audio",
        src,
      });
    }
  });

  return list;
}
