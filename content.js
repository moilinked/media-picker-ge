let active = false;
let currentTarget = null;
let cursorTip = null;
let modalOpen = false; 
let isScrolling = false; 
let scrollTimer = null;
const textContent = 'Try Click'

function initCursorTip() {
  cursorTip = document.createElement("div");
  cursorTip.id = "media-picker-cursor-tip";
  cursorTip.textContent = textContent;
  document.body.appendChild(cursorTip);
}

function updateCursorTip(e) {
  if (!cursorTip) return;
  cursorTip.style.left = e.clientX + 15 + "px";
  cursorTip.style.top = e.clientY + 15 + "px";
}

function toggleCursorTip(show) {
  if (!cursorTip) initCursorTip();
  cursorTip.style.display = show ? "block" : "none";
}

function deactivate() {
  active = false;
  document.body.classList.remove("media-picker-active");
  clearHighlight();
  toggleCursorTip(false);
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "TOGGLE_PICKER") {
    active = !active;
    document.body.classList.toggle("media-picker-active", active);
    toggleCursorTip(active);
    if (!active) {
      clearHighlight();
    }
  }
});

function handleScrollStart() {
  isScrolling = true;
  if (active && !modalOpen) {
    clearHighlight();
    toggleCursorTip(false);
  }
  
  if (scrollTimer) {
    clearTimeout(scrollTimer);
  }
  
  scrollTimer = setTimeout(() => {
    isScrolling = false;
    if (active && !modalOpen) {
      toggleCursorTip(true);
    }
  }, 300);
}

document.addEventListener("scroll", handleScrollStart, true);
document.addEventListener("wheel", handleScrollStart, { passive: true });

document.addEventListener("mousemove", (e) => {
  if (!active || modalOpen || isScrolling) return;
  updateCursorTip(e);
});

document.addEventListener("mouseover", (e) => {
  if (!active || modalOpen || isScrolling) return;

  const el = findMedia(e.target);
  if (!el || el === currentTarget) return;

  clearHighlight();
  highlight(el);
  currentTarget = el;
  
  if (cursorTip) {
    const mediaType = getMediaType(el);
    cursorTip.textContent = `Selected ${mediaType}`;
  }
});

document.addEventListener("mouseout", (e) => {
  if (!active || modalOpen || isScrolling) return;
  if (currentTarget && !currentTarget.contains(e.relatedTarget)) {
    clearHighlight();
    if (cursorTip) {
      cursorTip.textContent = textContent;
    }
  }
});

document.addEventListener("click", (e) => {
  if (!active || modalOpen || isScrolling) return;

  const el = findMedia(e.target);
  if (!el) return;

  e.preventDefault();
  e.stopPropagation();

  const data = collectMediaData(el);
  showModal(data);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && active && !modalOpen) {
    deactivate();
  }
});

document.addEventListener("contextmenu", (e) => {
  if (active && !modalOpen) {
    e.preventDefault();
    deactivate();
  }
});
function findMedia(el) {
  if (!el) return null;
  
  if (el.matches && el.matches("img, video, audio, picture")) {
    return el;
  }
  
  if (el.parentElement) {
    const parent = el.parentElement;
    if (parent.matches && parent.matches("img, video, audio, picture")) {
      return parent;
    }
  }
  
  if (el.children && el.children.length > 0) {
    for (const child of Array.from(el.children)) {
      if (child.matches && child.matches("img, video, audio, picture")) {
        return child;
      }
    }
  }
  
  if (el.parentElement) {
    const siblings = Array.from(el.parentElement.children);
    for (const sibling of siblings) {
      if (sibling !== el && sibling.matches && sibling.matches("img, video, audio, picture")) {
        return sibling;
      }
    }
  }
  
  return null;
}

function getMediaType(el) {
  if (el.tagName === "IMG") return "Image";
  if (el.tagName === "VIDEO") return "Video";
  if (el.tagName === "AUDIO") return "Audio";
  if (el.tagName === "PICTURE") return "Picture";
  return "Media";
}
function collectMediaData(el) {
  if (el.tagName === "PICTURE") {
    const sources = [...el.querySelectorAll("source")].map((s) => ({
      srcset: s.srcset,
      media: s.media,
      type: s.type,
    }));

    const img = el.querySelector("img");

    return {
      type: "picture",
      preview: img?.src,
      sources,
    };
  }

  if (el.tagName === "IMG") {
    return {
      type: "image",
      src: el.src,
    };
  }

  if (el.tagName === "VIDEO") {
    const sources = [...el.querySelectorAll("source")].map((s) => ({
      src: s.src,
      type: s.type || "",
      media: s.media || "",
    }));
    
    return {
      type: "video",
      src: el.currentSrc || el.src,
      poster: el.poster || "",
      sources: sources.length > 0 ? sources : null,
    };
  }

  if (el.tagName === "AUDIO") {
    const sources = [...el.querySelectorAll("source")].map((s) => ({
      src: s.src,
      type: s.type || "",
      media: s.media || "",
    }));
    
    return {
      type: "audio",
      src: el.currentSrc || el.src,
      sources: sources.length > 0 ? sources : null,
    };
  }

  return {
    type: el.tagName.toLowerCase(),
    src: el.currentSrc || el.src,
  };
}
function highlight(el) {
  el.classList.add("media-picker-highlight");
}

function clearHighlight() {
  if (currentTarget) {
    currentTarget.classList.remove("media-picker-highlight");
    currentTarget = null;
  }
}

// 从URL中提取文件名
function extractFileName(url) {
  if (!url) return "";
  try {
    // 移除查询参数和哈希
    const urlWithoutParams = url.split("?")[0].split("#")[0];
    // 获取最后一个斜杠后的部分
    const fileName = urlWithoutParams.substring(urlWithoutParams.lastIndexOf("/") + 1);
    // 如果文件名存在且不为空，返回它；否则返回URL的域名部分
    return fileName || new URL(url).hostname;
  } catch (e) {
    // 如果URL解析失败，尝试简单提取
    const parts = url.split("/");
    return parts[parts.length - 1].split("?")[0].split("#")[0] || url;
  }
}

function showModal(data) {
  const existingModal = document.getElementById("media-picker-modal");
  if (existingModal) {
    existingModal.remove();
    modalOpen = false;
  }

  modalOpen = true;
  clearHighlight();
  toggleCursorTip(false);
  
  document.body.classList.add("media-picker-modal-open");

  const modal = document.createElement("div");
  modal.id = "media-picker-modal";
  modal.className = "media-picker-modal";

  let mediaElement = "";
  let mainUrl = "";
  let fileName = "";
  let sourcesList = [];

  if (data.type === "image") {
    mediaElement = `
      <div class="media-picker-loading-container">
        <div class="media-picker-loading-spinner"></div>
        <img src="${data.src}" alt="Preview Image" class="media-preview-image" onload="this.parentElement.classList.add('loaded')" onerror="this.parentElement.classList.add('error')" />
      </div>
    `;
    mainUrl = data.src;
    fileName = extractFileName(data.src);
  } else if (data.type === "video") {
    let videoSources = "";
    if (data.sources && data.sources.length > 0) {
      videoSources = data.sources.map(s => 
        `<source src="${s.src}"${s.type ? ` type="${s.type}"` : ""}${s.media ? ` media="${s.media}"` : ""}>`
      ).join("\n        ");
    }
    mediaElement = `<video ${data.src ? `src="${data.src}"` : ""} ${data.poster ? `poster="${data.poster}"` : ""} controls class="media-preview-video">
        ${videoSources}
      </video>`;
    
    mainUrl = data.src || "";
    fileName = extractFileName(data.src || "");
    if (data.sources && data.sources.length > 0) {
      sourcesList = data.sources;
    }
  } else if (data.type === "audio") {
    let audioSources = "";
    if (data.sources && data.sources.length > 0) {
      audioSources = data.sources.map(s => 
        `<source src="${s.src}"${s.type ? ` type="${s.type}"` : ""}${s.media ? ` media="${s.media}"` : ""}>`
      ).join("\n        ");
    }
    mediaElement = `<audio ${data.src ? `src="${data.src}"` : ""} controls class="media-preview-audio">
        ${audioSources}
      </audio>`;
    
    mainUrl = data.src || "";
    fileName = extractFileName(data.src || "");
    if (data.sources && data.sources.length > 0) {
      sourcesList = data.sources;
    }
  } else if (data.type === "picture") {
    if (data.preview) {
      mediaElement = `
        <div class="media-picker-loading-container">
          <div class="media-picker-loading-spinner"></div>
          <img src="${data.preview}" alt="Preview Image" class="media-preview-image" onload="this.parentElement.classList.add('loaded')" onerror="this.parentElement.classList.add('error')" />
        </div>
      `;
    }
    mainUrl = data.preview || "";
    fileName = extractFileName(data.preview || "");
    if (data.sources && data.sources.length > 0) {
      sourcesList = data.sources.map(s => ({
        src: s.srcset || "",
        type: s.type || "",
        media: s.media || ""
      })).filter(s => s.src);
    }
  }

  let sourcesHTML = "";
  if (sourcesList.length > 0) {
    sourcesHTML = sourcesList.map((s, index) => {
      const sourceInfo = [];
      if (s.type) sourceInfo.push(`Type: ${s.type}`);
      if (s.media) sourceInfo.push(`Media: ${s.media}`);
      return `
        <div class="media-picker-source-item">
          <div class="media-picker-source-info">
            <div class="media-picker-source-label">源 ${index + 1}${sourceInfo.length > 0 ? ` (${sourceInfo.join(", ")})` : ""}</div>
            <div class="media-picker-source-url">${s.src || s.srcset || ""}</div>
          </div>
          <button class="media-picker-source-copy-btn" data-url="${(s.src || s.srcset || "").replace(/"/g, '&quot;')}">Copy</button>
        </div>
      `;
    }).join("");
  }

  modal.innerHTML = `
    <div class="media-picker-modal-content">
      <div class="media-picker-modal-header">
        <h3>File Information</h3>
        <button class="media-picker-close" id="media-picker-close-btn">×</button>
      </div>
      <div class="media-picker-modal-body">
        <div class="media-picker-preview">
          ${mediaElement}
        </div>
        ${fileName ? `
        <div class="media-picker-name-section">
          <div class="media-picker-name">${fileName}</div>
        </div>
        ` : ""}
        ${mainUrl ? `
        <div class="media-picker-url-section">
          <label>URL:</label>
          <div class="media-picker-url-container">
            <div class="media-picker-url-text">${mainUrl}</div>
            <button class="media-picker-copy-btn" data-url="${mainUrl.replace(/"/g, '&quot;')}">Copy</button>
          </div>
        </div>
        ` : ""}
        ${sourcesHTML ? `
        <div class="media-picker-sources-section">
          <label>Sources:</label>
          <div class="media-picker-sources-list">
            ${sourcesHTML}
          </div>
        </div>
        ` : ""}
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  const closeModal = () => {
    modal.remove();
    document.body.classList.remove("media-picker-modal-open");
    modalOpen = false;
    if (active) {
      toggleCursorTip(true);
    }
  };

  modal.querySelector("#media-picker-close-btn").onclick = closeModal;
  
  const copyToClipboard = (text, button) => {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
    
    const originalText = button.textContent;
    button.textContent = "Copied!";
    setTimeout(() => {
      button.textContent = originalText;
    }, 2000);
  };
  
  const mainCopyBtn = modal.querySelector(".media-picker-url-container .media-picker-copy-btn");
  if (mainCopyBtn) {
    mainCopyBtn.onclick = () => {
      const url = mainCopyBtn.getAttribute("data-url");
      copyToClipboard(url, mainCopyBtn);
    };
  }
  
  const sourceCopyBtns = modal.querySelectorAll(".media-picker-source-copy-btn");
  sourceCopyBtns.forEach(btn => {
    btn.onclick = () => {
      const url = btn.getAttribute("data-url");
      copyToClipboard(url, btn);
    };
  });

  const modalContent = modal.querySelector(".media-picker-modal-content");
  modal.onclick = (e) => {
    if (e.target === modal) {
      closeModal();
    }
  };
  
  if (modalContent) {
    modalContent.onclick = (e) => {
      e.stopPropagation();
    };
  }

  const escHandler = (e) => {
    if (e.key === "Escape") {
      closeModal();
      document.removeEventListener("keydown", escHandler);
    }
  };
  document.addEventListener("keydown", escHandler);

  const loadingContainers = modal.querySelectorAll(".media-picker-loading-container");
  loadingContainers.forEach(container => {
    const img = container.querySelector(".media-preview-image");
    if (img) {
      if (img.complete && img.naturalHeight !== 0) {
        container.classList.add("loaded");
      } else {
        img.addEventListener("load", () => {
          container.classList.add("loaded");
        });
        img.addEventListener("error", () => {
          container.classList.add("error");
        });
      }
    }
  });
}
