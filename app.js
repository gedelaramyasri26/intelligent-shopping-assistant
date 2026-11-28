const form = document.getElementById("searchForm");
const queryInput = document.getElementById("query");
const searchBtn = document.getElementById("searchBtn");
const resultsEl = document.getElementById("results");
const metaEl = document.getElementById("meta");
const summaryEl = document.getElementById("summary");

function money(value) {
  if (typeof value !== "number") return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(value);
}

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function render(data) {
  if (!data.ok) {
    resultsEl.innerHTML = `<div class="error">${esc(data.error || "Live search failed.")}</div>`;
    metaEl.classList.add("hidden");
    summaryEl.classList.add("hidden");
    return;
  }

  const items = data.results || [];
  metaEl.classList.remove("hidden");
  metaEl.textContent = `${items.length} live offers found • ${data.provider} • checked ${new Date(data.checked_at).toLocaleString()}`;

  if (!items.length) {
    summaryEl.classList.add("hidden");
    resultsEl.innerHTML = `<div class="empty">No offers match this search and budget. Try a different product or wider budget.</div>`;
    return;
  }

  const best = items[0];
  summaryEl.classList.remove("hidden");
  summaryEl.innerHTML = `
    <div><small>LOWEST LIVE PRICE</small><strong>${money(best.price)}</strong></div>
    <div><small>SELLER</small><strong>${esc(best.merchant)}</strong></div>
    <div><small>RESULTS</small><strong>${items.length}</strong></div>
  `;

  resultsEl.innerHTML = items.map((item, index) => `
    <article class="card ${index === 0 ? "best" : ""}">
      <div class="rank">${index + 1}</div>
      <div class="image">
        ${item.thumbnail ? `<img src="${esc(item.thumbnail)}" alt="">` : `<span>SHOP</span>`}
      </div>
      <div class="details">
        <h3>${esc(item.title)}</h3>
        <p class="merchant">${esc(item.merchant)}</p>
        ${item.rating ? `<p class="rating">★ ${esc(item.rating)} ${item.reviews ? `(${esc(item.reviews)})` : ""}</p>` : ""}
        ${item.delivery ? `<p class="delivery">${esc(item.delivery)}</p>` : ""}
      </div>
      <div class="price">
        <strong>${money(item.price)}</strong>
        ${item.old_price ? `<del>${money(item.old_price)}</del>` : ""}
        ${item.link ? `<a href="${esc(item.link)}" target="_blank" rel="noopener">View offer ↗</a>` : ""}
      </div>
    </article>
  `).join("");
}

let searchMode = "text";
const minPrice = document.getElementById("minPrice");
const maxPrice = document.getElementById("maxPrice");
const toolStatus = document.getElementById("toolStatus");
async function searchLive(q) {
  if (!minPrice.checkValidity() || !maxPrice.checkValidity() || (maxPrice.value !== "" && Number(maxPrice.value) < Number(minPrice.value))) {
    toolStatus.textContent = "Enter a valid minimum and maximum budget.";
    return;
  }
  const params = new URLSearchParams({q, min: minPrice.value, max: maxPrice.value, mode: searchMode});
  metaEl.classList.add("hidden"); summaryEl.classList.add("hidden");
  searchBtn.disabled = true;
  searchBtn.textContent = "Fetching live prices...";
  resultsEl.innerHTML = `<div class="loading">Checking live shopping results…</div>`;

  try {
    const response = await fetch(`/api/search?${params}`, { cache: "no-store" });
    const data = await response.json();
    render(data);
  } catch (error) {
    resultsEl.innerHTML = `<div class="error">Could not connect to the Smart-Shop server.</div>`;
  } finally {
    searchBtn.disabled = false;
    searchBtn.textContent = "Search Live Prices";
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const q = queryInput.value.trim();
  if (q.length >= 2) searchLive(q);
});

queryInput.addEventListener("input", () => { if (searchMode === "voice") searchMode = "text"; });
document.getElementById("resetBudget").onclick = () => { minPrice.value = ""; maxPrice.value = ""; if (queryInput.value.trim().length >= 2) form.requestSubmit(); };
const Voice = window.SpeechRecognition || window.webkitSpeechRecognition;
document.getElementById("voiceBtn").onclick = () => {
  if (!Voice) { toolStatus.textContent = "Voice recognition is unavailable. Try Chrome or Edge, or type your search."; return; }
  const recognition = new Voice();
  recognition.lang = "en-IN";
  recognition.onstart = () => toolStatus.textContent = "Listening… say a product name.";
  recognition.onresult = event => { queryInput.value = event.results[0][0].transcript; searchMode = "voice"; toolStatus.textContent = "Voice recognized."; form.requestSubmit(); };
  recognition.onerror = () => toolStatus.textContent = "Voice recognition failed. Check microphone permissions or type your search.";
  recognition.onend = () => { if (toolStatus.textContent.startsWith("Listening")) toolStatus.textContent = "Listening ended. Try again."; };
  try { recognition.start(); } catch { toolStatus.textContent = "Could not start voice recognition."; }
};
const imageFile = document.getElementById("imageFile");
const preview = document.getElementById("preview");
const labels = document.getElementById("imageLabels");
const imageBtn = document.getElementById("imageBtn");
let modelPromise;
function loadScript(src) { return new Promise((resolve, reject) => { const script = document.createElement("script"); script.src = src; script.onload = resolve; script.onerror = reject; document.head.append(script); }); }
async function imageModel() {
  if (!modelPromise) modelPromise = (async () => {
    if (!window.tf) await loadScript("https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js");
    if (!window.mobilenet) await loadScript("https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js");
    return window.mobilenet.load({version: 2, alpha: 1.0});
  })().catch(error => { modelPromise = null; throw error; });
  return modelPromise;
}
imageBtn.onclick = () => imageFile.click();
labels.onchange = () => { queryInput.value = labels.value; searchMode = "image"; };
imageFile.onchange = async () => {
  const file = imageFile.files[0]; if (!file) return;
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10*1024*1024) { toolStatus.textContent = "Choose a JPG, PNG or WebP image under 10 MB."; return; }
  const url = URL.createObjectURL(file);
  imageBtn.disabled = true; searchBtn.disabled = true;
  document.getElementById("imagePanel").classList.add("hidden");
  try {
    toolStatus.textContent = "Loading image recognition model and identifying product…";
    preview.src = url; await preview.decode();
    const model = await imageModel();
    const predictions = await model.classify(preview, 5);
    labels.replaceChildren();
    for (const prediction of predictions) { const option = document.createElement("option"); option.value = prediction.className.split(",")[0]; option.textContent = `${prediction.className} (${Math.round(prediction.probability*100)}%)`; labels.append(option); }
    if (!predictions.length) throw Error("No categories");
    document.getElementById("imagePanel").classList.remove("hidden");
    queryInput.value = labels.value; searchMode = "image";
    toolStatus.textContent = "Check the suggested category and select Search Live Prices. Exact brand/model recognition is not guaranteed.";
  } catch { toolStatus.textContent = "Image recognition failed. Check internet access or type the product name."; }
  finally { URL.revokeObjectURL(url); imageBtn.disabled = false; searchBtn.disabled = false; imageFile.value = ""; }
};
