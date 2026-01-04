let isActive = false;

async function updateStatus() {
  const statusEl = document.getElementById("status");
  const toggleBtn = document.getElementById("toggle");
  
  if (isActive) {
    statusEl.textContent = "Activated";
    statusEl.style.color = "#19725d";
    toggleBtn.textContent = "Exit";
  } else {
    statusEl.textContent = "Click to activate picker";
    statusEl.style.color = "#666";
    toggleBtn.textContent = "Activate picker";
  }
}

document.getElementById("toggle").onclick = async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab) {
      alert("Failed to get current tab");
      return;
    }

    chrome.tabs.sendMessage(tab.id, {
      type: "TOGGLE_PICKER",
    }, (_) => {
      isActive = !isActive;
      updateStatus();
    });
  } catch (error) {
    console.error("Error:", error);
    alert("Operation failed, please refresh the page and try again");
  }
};

updateStatus();
