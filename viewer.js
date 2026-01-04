chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type !== "MEDIA_LIST") return;

  const container = document.getElementById("list");

  msg.data.forEach((item) => {
    const div = document.createElement("div");
    div.className = "item";

    let media;
    if (item.type === "image") {
      media = document.createElement("img");
      media.src = item.src;
    }

    if (item.type === "video") {
      media = document.createElement("video");
      media.src = item.src;
      media.poster = item.poster;
      media.controls = true;
    }

    if (item.type === "audio") {
      media = document.createElement("audio");
      media.src = item.src;
      media.controls = true;
    }

    media.className = "thumb";

    const url = document.createElement("div");
    url.className = "url";
    url.textContent = item.src;

    div.append(media, url);
    container.appendChild(div);
  });
});
