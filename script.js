let markov;
let sources = [
  "openAI.txt", "microsoft.txt", "spotify.txt",
  "google.txt", "apple.txt", "adobe.txt",
  "instagram.txt", "twitterx.txt"
];

let loadedTexts = {};
let sentenceCache = {};
let lockedSentence = null;
let simPopup = null;

const sourceColors = {
  "openAI.txt": "#a8d5ff",
  "microsoft.txt": "#c8a2ff",
  "spotify.txt": "#9fffa8",
  "google.txt": "#ffef9f",
  "apple.txt": "#ffd6a5",
  "adobe.txt": "#ffa6a6",
  "instagram.txt": "#ffc8e2",
  "twitterx.txt": "#b5fff9"
};

// ------------------- INIT -------------------
window.addEventListener("DOMContentLoaded", async () => {
  markov = RiTa.markov(3);

  const revealBtn = document.getElementById("revealButton");
  const sourcesBtn = document.getElementById("sourcesButton");

  revealBtn.addEventListener("click", toggleReveal);
  sourcesBtn.addEventListener("click", toggleSourcesMenu);

  // Load texts into Markov + source list
  const sourcesDiv = document.getElementById("sources");
  sourcesDiv.innerHTML = "";

  for (let f of sources) {
    try {
      const res = await fetch(f);
      const text = await res.text();
      loadedTexts[f] = text;
      markov.addText(text);
      sentenceCache[f] = text.split(/(?<=[.!?])\s+/);

      const div = document.createElement("div");
      div.className = "source";
      div.textContent = f.replace(".txt", "");
      div.style.borderLeft = `6px solid ${sourceColors[f]}`;
      div.addEventListener("click", () => openPanel(f, text));
      sourcesDiv.appendChild(div);
    } catch (err) {
      console.warn(`⚠️ Could not load ${f}`, err);
    }
  }

  generatePolicy();

  // Apply colors dynamically when Reveal mode toggles
function applyUnderlineColors() {
    document.querySelectorAll(".word-match").forEach((span) => {
      const color = span.dataset.color;
      if (document.body.classList.contains("reveal-mode")) {
        span.style.setProperty("--dynamic-highlight", color);
      } else {
        span.style.removeProperty("--dynamic-highlight");
      }
    });
  }
  
  // Keep underlines synced when toggling Reveal mode
  document.getElementById("revealButton").addEventListener("click", () => {
    setTimeout(applyUnderlineColors, 150);
  });
  

  document.getElementById("closePanel").onclick = closePanel;
  makePanelDraggable();

  // Close sources menu if clicking outside
  document.addEventListener("click", (e) => {
    const menu = document.getElementById("sourcesMenu");
    if (!menu.contains(e.target) && !sourcesBtn.contains(e.target)) {
      menu.style.display = "none";
    }
  });
});

// ------------------- Reveal + Sources -------------------
function toggleReveal() {
  const body = document.body;
  const now = body.classList.toggle("reveal-mode");
  const btn = document.getElementById("revealButton");
  btn.textContent = now ? "Hide" : "Reveal";

  // Reset states when hiding
  if (!now) {
    lockedSentence = null;
    hideSimilarityPopup();
    document.querySelectorAll(".sentence").forEach((s) =>
      s.classList.remove("hovered", "locked")
    );
  }
}

function toggleSourcesMenu() {
  const menu = document.getElementById("sourcesMenu");
  const isVisible = menu.style.display === "block";
  menu.style.display = isVisible ? "none" : "block";
}

async function generatePolicy() {
    // Wait for all texts to be added to the Markov model
    await ensureMarkovReady();
  
    const chapters = [
      "1. Introduction",
      "2. Information We Collect",
      "3. Use of Data",
      "4. Data Sharing",
      "5. Cookies & Tracking",
      "6. Data Security",
      "7. User Rights",
      "8. Contact Information"
    ];
  
    const policyDiv = document.getElementById("policy");
    const toc = document.getElementById("toc");
    policyDiv.innerHTML = "";
    toc.innerHTML = "";
  
    chapters.forEach((chapter) => {
      // Section header
      const h = document.createElement("h2");
      h.textContent = chapter;
      h.id = chapter.replace(/\s+/g, "-");
      policyDiv.appendChild(h);
  
      // Generate 2–3 paragraphs of 4–7 sentences
      const paragraphCount = Math.floor(Math.random() * 2) + 2;
      for (let i = 0; i < paragraphCount; i++) {
        const p = document.createElement("p");
        const sentenceCount = Math.floor(Math.random() * 4) + 4;
        const sents = markov.generate(sentenceCount);
        p.innerHTML = wrapSentences(sents.join(" "));
        policyDiv.appendChild(p);
      }
  
      // Add to TOC
      const li = document.createElement("li");
      li.innerHTML = `<a href="#${h.id}">${chapter}</a>`;
      toc.appendChild(li);
    });
  
    colorSentencesBySource();
    attachSentenceEvents();
  }
  
  // Helper: ensures Markov model has enough data before generation
  async function ensureMarkovReady() {
    return new Promise((resolve) => {
      const check = () => {
        if (Object.keys(loadedTexts).length > 0) resolve();
        else setTimeout(check, 100);
      };
      check();
    });
  }
  
  
  

function wrapSentences(text) {
  return text
    .split(/(?<=[.!?])\s+/)
    .map(
      (s) =>
        `<span class="sentence" data-sentence="${s
          .trim()
          .toLowerCase()}">${s.trim()}</span>`
    )
    .join(" ");
}

function colorSentencesBySource() {
    const sentences = document.querySelectorAll(".sentence");
  
    sentences.forEach((el) => {
      const s = el.dataset.sentence;
      let best = null;
      let bestScore = 0;
      let bestRef = "";
      let bestWords = [];
  
      for (const [name, set] of Object.entries(sentenceCache)) {
        for (let ref of set.slice(0, 80)) {
          const score = similarity(s, ref);
          if (score > bestScore) {
            bestScore = score;
            best = name;
            bestRef = ref;
            bestWords = getSharedWords(s, ref);
          }
        }
      }
  
      if (best && bestScore > 0.25) {
        el.dataset.source = best;
        el.dataset.sourceColor = sourceColors[best];
        el.dataset.bestScore = bestScore;
        el.dataset.bestRef = bestRef;
  
        // highlight shared words AND attach a tooltip for their source
        const highlighted = highlightSharedWords(el.textContent, bestWords, best);
        el.innerHTML = highlighted;
      }
    });
  }
  

// ------------------- Sentence Interaction -------------------
function attachSentenceEvents() {
  document.querySelectorAll(".sentence").forEach((s) => {
    s.addEventListener("mouseenter", (e) => {
      if (!document.body.classList.contains("reveal-mode")) return;
      if (lockedSentence && lockedSentence !== e.target) return;
      e.target.classList.add("hovered");
    });

    s.addEventListener("mouseleave", (e) => {
      if (!document.body.classList.contains("reveal-mode")) return;
      if (lockedSentence && lockedSentence !== e.target) return;
      e.target.classList.remove("hovered");
    });

    s.addEventListener("click", (e) => {
      if (!document.body.classList.contains("reveal-mode")) return;
      const target = e.target.closest(".sentence");

      // Unlock previous
      if (lockedSentence && lockedSentence !== target) {
        lockedSentence.classList.remove("locked");
      }

      // Toggle lock
      // Toggle lock
if (lockedSentence === target) {
    lockedSentence.classList.remove("locked");
    lockedSentence = null;
    hideSimilarityPopup();
  } else {
    target.classList.add("locked");
    lockedSentence = target;
  
    const bestSource = target.dataset.source;
    const bestScore = parseFloat(target.dataset.bestScore || 0);
    const bestRef = target.dataset.bestRef;
  
    if (!bestSource || bestScore <= 0.25) {
      hideSimilarityPopup();
    } else {
      showSimilarityPopup(target, bestSource, bestRef, bestScore);
    }
  }
  
    });
  });
}

// ------------------- Similarity Popup -------------------
function showSimilarityPopup(el, bestSource, bestRef, bestScore) {
    if (!simPopup) simPopup = document.getElementById("similarityPopup");
    const simBody = document.getElementById("simBody");
    const simTitle = document.getElementById("simTitle");
  
    const percent = Math.round(bestScore * 100);
    simTitle.textContent = `Similarity: ${percent}% — ${bestSource.replace(".txt", "")}`;
  
    // underline shared words in the similarity panel
    const shared = getSharedWords(el.dataset.sentence, bestRef);
    const highlightedRef = highlightSharedWords(bestRef, shared, bestSource);
  
    simBody.innerHTML = `<p>${highlightedRef}</p>`;
  
    const rect = el.getBoundingClientRect();
    simPopup.style.display = "block";
    simPopup.style.left = `${rect.right + 20}px`;
    simPopup.style.top = `${window.scrollY + rect.top}px`;
    simPopup.style.zIndex = "9999";
  }
  

function hideSimilarityPopup() {
  if (simPopup) simPopup.style.display = "none";
}

// ------------------- Smarter Similarity Tools -------------------

// We now allow *all* words (even common ones like "the", "is", etc.)
// but still ignore single-letter ones and empty tokens.
function preprocess(text) {
    return text
      .toLowerCase()
      .split(/\W+/)
      .map((w) => RiTa.stem(w))
      .filter((w) => w && w.length > 1); // only ignore 1-letter words
  }
  
  function similarity(a, b) {
    const A = new Set(preprocess(a));
    const B = new Set(preprocess(b));
    const intersection = [...A].filter((w) => B.has(w)).length;
    const union = new Set([...A, ...B]).size;
    return union === 0 ? 0 : intersection / union;
  }
  
  function getSharedWords(a, b) {
    const A = preprocess(a);
    const B = preprocess(b);
    const shared = [...new Set(A.filter((w) => B.includes(w)))];
    return shared.slice(0, 10); // allow up to 10 shared highlights
  }
  
  function highlightSharedWords(text, shared, sourceName = null) {
    if (!shared.length) return text;
    const safe = shared.filter(Boolean);
    if (!safe.length) return text;
  
    const escaped = safe.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const regex = new RegExp(`\\b(${escaped.join("|")})\\b`, "gi");
  
    const color = sourceName && sourceColors[sourceName] ? sourceColors[sourceName] : "#ffec80";
    const title = sourceName ? sourceName.replace(".txt", "") : "Matched";
  
    return text.replace(
      regex,
      `<span class="word-match" data-color="${color}" title="${title}">$1</span>`
    );
  }
  
  
  
  
// ------------------- Draggable Panel -------------------
function makePanelDraggable() {
  const panel = document.getElementById("panel");
  const header = document.getElementById("panelHeader");
  let offsetX = 0,
    offsetY = 0,
    isDown = false;

  header.addEventListener("mousedown", (e) => {
    isDown = true;
    offsetX = e.clientX - panel.offsetLeft;
    offsetY = e.clientY - panel.offsetTop;
    header.style.cursor = "grabbing";
  });

  document.addEventListener("mouseup", () => {
    isDown = false;
    header.style.cursor = "grab";
  });

  document.addEventListener("mousemove", (e) => {
    if (!isDown) return;
    panel.style.left = e.clientX - offsetX + "px";
    panel.style.top = e.clientY - offsetY + "px";
  });
}

// ------------------- Source Panel -------------------
function openPanel(name, text) {
  const panel = document.getElementById("panel");
  const panelTitle = document.getElementById("panelTitle");
  const panelBody = document.getElementById("panelBody");

  panelTitle.textContent = name;
  panelBody.innerHTML = `<p>${text.slice(0, 2000)}...</p>`;
  panel.style.display = "flex";
  panel.style.zIndex = "9998"; // stays below similarity popup
}

function closePanel() {
  document.getElementById("panel").style.display = "none";
}
