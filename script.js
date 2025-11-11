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

// Section unlocking variables
let currentSectionIndex = 0;
let nextSectionToUnlock = 0; // Track which section can be unlocked next
let sectionElements = [];
let timerInterval = null;
let timerCompleted = false;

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

  // Handle initial modal
  const initialModal = document.getElementById("initialModal");
  const initialAgreeBtn = document.getElementById("initialAgreeBtn");
  const initialInput = document.getElementById("initialInput");

  // Enable button only when user types "i understand"
  initialInput.addEventListener("input", (e) => {
    const value = e.target.value.toLowerCase().trim();
    initialAgreeBtn.disabled = value !== "i understand";
  });

  initialAgreeBtn.addEventListener("click", () => {
    initialModal.classList.remove("show");
    document.body.style.overflow = "auto";
  });

  // Prevent background scrolling while initial modal is open
  document.body.style.overflow = "hidden";

  // Handle feedback widget
  const feedbackWidget = document.getElementById("feedbackWidget");
  const feedbackClose = document.getElementById("feedbackClose");
  const feedbackHappy = document.getElementById("feedbackHappy");
  const feedbackSad = document.getElementById("feedbackSad");
  const feedbackContent = document.querySelector(".feedback-content");
  const feedbackThankYou = document.getElementById("feedbackThankYou");

  feedbackClose.addEventListener("click", () => {
    feedbackWidget.classList.add("hidden");
  });

  feedbackHappy.addEventListener("click", () => {
    feedbackContent.style.display = "none";
    feedbackThankYou.style.display = "block";
    setTimeout(() => {
      feedbackWidget.classList.add("hidden");
    }, 2000);
  });

  feedbackSad.addEventListener("click", () => {
    feedbackContent.style.display = "none";
    feedbackThankYou.style.display = "block";
    setTimeout(() => {
      feedbackWidget.classList.add("hidden");
    }, 2000);
  });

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
      // Cache all sentences from the source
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

  // Generate policy and then initialize section unlocking
  generatePolicy().then(() => {
    initializeSectionUnlocking();

    // Hide loading indicator and show instructions
    const loadingIndicator = document.getElementById("loadingIndicator");
    const instructions = document.getElementById("instructions");
    if (loadingIndicator) loadingIndicator.style.display = "none";
    if (instructions) instructions.style.display = "block";
  });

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

// Apply colors dynamically for word-match underlines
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

    chapters.forEach((chapter, index) => {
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
        const generatedText = sents.join(" ");

        // Replace company names with "our company"
        const replacedText = replaceCompanyNames(generatedText);

        // Store original text and section index for later distortion
        p.dataset.originalText = replacedText;
        p.dataset.sectionIndex = index;

        // Initially show without distortion
        p.innerHTML = wrapSentences(replacedText, index, false);
        policyDiv.appendChild(p);
      }

      // Add to TOC
      const li = document.createElement("li");
      li.innerHTML = `<a href="#${h.id}">${chapter}</a>`;
      toc.appendChild(li);
    });

    colorSentencesBySource();
    attachSentenceEvents();

    console.log("Policy generation complete - sections found:", document.querySelectorAll("#policy h2").length);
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
  
  
  

function replaceCompanyNames(text) {
  // List of company names to replace (case-insensitive)
  const companyNames = [
    'Apple',
    'Google',
    'Instagram',
    'Microsoft',
    'OpenAI',
    'Spotify',
    'Twitter',
    'X',
    'Adobe',
    'Facebook',
    'Xbox',
    'Edge',
    'ChatGPT',
    'Copilot',
    'Meta'
  ];

  let result = text;

  // Replace each company name with "our company"
  companyNames.forEach(company => {
    // Create regex with word boundaries to avoid partial matches
    const regex = new RegExp(`\\b${company}\\b`, 'gi');
    result = result.replace(regex, 'our company');
  });

  // Also handle possessive forms (e.g., "Apple's" -> "our company's")
  companyNames.forEach(company => {
    const possessiveRegex = new RegExp(`\\b${company}'s\\b`, 'gi');
    result = result.replace(possessiveRegex, "our company's");
  });

  return result;
}

function wrapSentences(text, sectionIndex, shouldDistort = false) {
  return text
    .split(/(?<=[.!?])\s+/)
    .map(
      (s) =>
        `<span class="sentence" data-sentence="${s
          .trim()
          .toLowerCase()}">${shouldDistort ? applyDistortion(s.trim(), sectionIndex) : s.trim()}</span>`
    )
    .join(" ");
}

function applyDistortion(text, sectionIndex) {
  // No distortion for first section
  if (sectionIndex === 0) return text;

  // Calculate exponential distortion intensity
  // Sections 1-3: mild (0.05, 0.15, 0.3)
  // Sections 4-5: moderate (0.5, 0.7)
  // Sections 6-8: severe (0.85, 0.95, 1.0)
  const intensityMap = [0, 0.05, 0.15, 0.3, 0.5, 0.7, 0.85, 0.95, 1.0];
  const intensity = intensityMap[sectionIndex] || 0;

  // Split into characters
  const chars = text.split('');

  return chars.map(char => {
    if (char === ' ') return char;

    // Random font size variation (subtle at first, extreme later)
    const sizeVariation = intensity * intensity * 100; // Exponential
    const minSize = 100 - sizeVariation * 0.5;
    const maxSize = 100 + sizeVariation * 0.8;
    const fontSize = minSize + Math.random() * (maxSize - minSize);

    // Random bold (rare early, common later)
    const isBold = Math.random() < intensity * intensity * 0.8;

    // Random font family (stick to similar fonts early, wild later)
    const fonts = ['Inter', 'serif', 'monospace', 'cursive', 'fantasy'];
    const fontVariety = Math.floor(intensity * intensity * fonts.length);
    const fontIndex = Math.floor(Math.random() * Math.max(1, fontVariety));
    const fontFamily = fonts[fontIndex];

    // Random vertical offset (minimal early, extreme in 7-8)
    let verticalOffset;
    if (sectionIndex >= 6) {
      // Sections 7-8: break out of boundaries
      verticalOffset = (Math.random() - 0.5) * intensity * 60;
    } else {
      // Earlier sections: stay within bounds
      verticalOffset = (Math.random() - 0.5) * intensity * 15;
    }

    // Random rotation (minimal early, extreme later)
    const rotation = (Math.random() - 0.5) * intensity * intensity * 45;

    // Random letter spacing (subtle early, chaotic later)
    const letterSpacing = Math.random() * intensity * intensity * 8;

    // Random blur starting from section 6
    let blurAmount = 0;
    if (sectionIndex >= 5) {
      blurAmount = Math.random() * intensity * 4;
    }

    // For sections 7-8, add extreme distortion
    let extraStyles = '';
    if (sectionIndex >= 6) {
      const opacity = 0.4 + Math.random() * (0.6 - intensity * 0.3);
      const skew = (Math.random() - 0.5) * intensity * 50;
      extraStyles = `opacity: ${opacity}; transform: skewX(${skew}deg) skewY(${-skew/2}deg);`;
    }

    const blurFilter = blurAmount > 0 ? `filter: blur(${blurAmount}px);` : '';

    return `<span style="
      font-size: ${fontSize}%;
      font-weight: ${isBold ? 'bold' : 'normal'};
      font-family: ${fontFamily};
      position: relative;
      top: ${verticalOffset}px;
      display: inline-block;
      transform: rotate(${rotation}deg);
      letter-spacing: ${letterSpacing}px;
      ${blurFilter}
      ${extraStyles}
    ">${char}</span>`;
  }).join('');
}

function colorSentencesBySource() {
    const sentences = document.querySelectorAll(".sentence");

    // Process in smaller batches to avoid blocking
    let currentIndex = 0;
    const batchSize = 10;

    const processBatch = () => {
      const endIndex = Math.min(currentIndex + batchSize, sentences.length);

      for (let i = currentIndex; i < endIndex; i++) {
        const el = sentences[i];

        // Skip if already processed (has source data)
        if (el.dataset.source) {
          continue;
        }

        const s = el.dataset.sentence;
        let best = null;
        let bestScore = 0;
        let bestRef = "";
        let bestWords = [];

        for (const [name, set] of Object.entries(sentenceCache)) {
          // Use all cached sentences for better matching
          for (let ref of set) {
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
          el.dataset.sharedWords = JSON.stringify(bestWords);

          // highlight shared words AND attach a tooltip for their source
          const highlighted = highlightSharedWords(el.textContent, bestWords, best);
          el.innerHTML = highlighted;
        }
      }

      currentIndex = endIndex;

      if (currentIndex < sentences.length) {
        // Process next batch after a brief pause
        setTimeout(processBatch, 0);
      }
    };

    processBatch();
  }
  

// ------------------- Sentence Interaction -------------------
function attachSentenceEvents() {
  // Remove any existing delegated listeners first
  const main = document.getElementById("policy");
  if (main._sentenceHandlersAttached) return; // Only attach once
  main._sentenceHandlersAttached = true;

  // Use event delegation for better performance and reliability
  main.addEventListener("mouseenter", (e) => {
    if (!document.body.classList.contains("reveal-mode")) return;
    const sentence = e.target.closest(".sentence");
    if (!sentence) return;
    if (lockedSentence && lockedSentence !== sentence) return;
    sentence.classList.add("hovered");
  }, true); // Use capture phase

  main.addEventListener("mouseleave", (e) => {
    if (!document.body.classList.contains("reveal-mode")) return;
    const sentence = e.target.closest(".sentence");
    if (!sentence) return;
    if (lockedSentence && lockedSentence !== sentence) return;
    sentence.classList.remove("hovered");
  }, true); // Use capture phase

  main.addEventListener("click", (e) => {
    if (!document.body.classList.contains("reveal-mode")) return;
    const target = e.target.closest(".sentence");
    if (!target) return;

    console.log("Clicked sentence:", target.dataset.sentence);
    console.log("Has source data:", !!target.dataset.source);
    console.log("Source:", target.dataset.source);
    console.log("Score:", target.dataset.bestScore);

    // Unlock previous
    if (lockedSentence && lockedSentence !== target) {
      lockedSentence.classList.remove("locked");
    }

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
        console.log("No source or low score, hiding popup");
        hideSimilarityPopup();
      } else {
        console.log("Showing popup for:", bestSource);
        showSimilarityPopup(target, bestSource, bestRef, bestScore);
      }
    }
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
  // Show full text, split into paragraphs for better readability
  const paragraphs = text.split('\n\n').filter(p => p.trim().length > 0);
  panelBody.innerHTML = paragraphs.map(p => `<p>${p.trim()}</p>`).join('');
  panel.style.display = "flex";
  panel.style.zIndex = "9998"; // stays below similarity popup
}

function closePanel() {
  document.getElementById("panel").style.display = "none";
}

// ------------------- Section Unlocking System -------------------
function initializeSectionUnlocking() {
  console.log("Initializing section unlocking...");

  // Get all section containers (h2 + paragraphs)
  const policyDiv = document.getElementById("policy");
  const headers = policyDiv.querySelectorAll("h2");

  console.log("Found headers:", headers.length);

  sectionElements = [];
  headers.forEach((h2, index) => {
    const section = {
      header: h2,
      content: [],
      index: index,
      unlocked: false
    };

    let nextElement = h2.nextElementSibling;
    while (nextElement && nextElement.tagName !== "H2") {
      section.content.push(nextElement);
      nextElement = nextElement.nextElementSibling;
    }

    sectionElements.push(section);
    console.log("Section:", h2.textContent, "- Content elements:", section.content.length);
  });

  // Lock all sections initially
  sectionElements.forEach((section) => {
    section.header.classList.add("section-locked");
    section.content.forEach(el => el.classList.add("section-locked"));

    // Add click handler to header
    section.header.addEventListener("click", () => {
      if (!section.unlocked) {
        showSectionModal(section.index);
      }
    });
  });

  console.log("All sections locked and click handlers added.");
}

function showSectionModal(index) {
  if (index >= sectionElements.length) {
    // All sections completed
    return;
  }

  const section = sectionElements[index];

  // Don't show modal if already unlocked
  if (section.unlocked) {
    return;
  }

  // Check if user is trying to skip sections
  if (index !== nextSectionToUnlock) {
    showErrorMessage(`Please complete sections in order. Next section: ${sectionElements[nextSectionToUnlock].header.textContent}`);
    return;
  }

  currentSectionIndex = index;
  const modal = document.getElementById("sectionModal");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  const confirmBtn = document.getElementById("confirmBtn");

  // Clear any existing timer
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }

  // Reset state
  timerCompleted = false;
  confirmBtn.disabled = true;

  // Set modal content
  modalTitle.textContent = section.header.textContent;

  // Show full section content with distortion applied
  modalBody.innerHTML = "";
  section.content.forEach(p => {
    const contentPara = document.createElement("p");
    const originalText = p.dataset.originalText;
    const sectionIndex = parseInt(p.dataset.sectionIndex);

    // Apply distortion to the modal content
    if (originalText !== undefined && sectionIndex !== undefined) {
      contentPara.innerHTML = wrapSentences(originalText, sectionIndex, true);
    } else {
      contentPara.textContent = p.textContent;
    }
    contentPara.style.marginBottom = "12px";
    modalBody.appendChild(contentPara);
  });

  // Show modal
  modal.classList.add("show");

  // Prevent background scrolling
  document.body.style.overflow = "hidden";

  // Start timer
  startTimer();

  // Setup confirm button
  confirmBtn.onclick = () => {
    unlockSection(index);
    modal.classList.remove("show");

    // Re-enable background scrolling
    document.body.style.overflow = "auto";

    // Clear timer
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  };
}

function startTimer() {
  const timerDisplay = document.getElementById("timerDisplay");
  let timeLeft = 5;

  // Reset timer display
  timerDisplay.style.display = "block";
  timerDisplay.style.opacity = "1";
  timerDisplay.style.transition = "";
  timerDisplay.classList.remove("completed");
  timerDisplay.innerHTML = `Please read for <span id="timeLeft">${timeLeft}</span> seconds...`;

  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }

  timerInterval = setInterval(() => {
    timeLeft--;
    const timeLeftSpan = document.getElementById("timeLeft");
    if (timeLeftSpan) {
      timeLeftSpan.textContent = timeLeft;
    }

    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      timerInterval = null;
      timerCompleted = true;
      timerDisplay.classList.add("completed");
      timerDisplay.textContent = "✓";

      // Fade out and hide after showing checkmark
      setTimeout(() => {
        timerDisplay.style.transition = "opacity 0.5s ease";
        timerDisplay.style.opacity = "0";
        setTimeout(() => {
          timerDisplay.style.display = "none";
        }, 500);
      }, 500);

      checkIfCanConfirm();
    }
  }, 1000);
}

function checkIfCanConfirm() {
  const confirmBtn = document.getElementById("confirmBtn");
  console.log("Checking confirm status - Timer:", timerCompleted);
  if (timerCompleted) {
    confirmBtn.disabled = false;
    console.log("Confirm button enabled!");
  }
}

function unlockSection(index) {
  const section = sectionElements[index];

  // Mark as unlocked
  section.unlocked = true;

  // Apply distortion to section content (skip for section 1 which has no distortion)
  if (index > 0) {
    section.content.forEach(el => {
      const originalText = el.dataset.originalText;
      const sectionIndex = parseInt(el.dataset.sectionIndex);

      if (originalText !== undefined && sectionIndex !== undefined) {
        // Store source data from existing sentences before replacing
        const oldSentences = el.querySelectorAll('.sentence');
        const sentenceDataMap = new Map();

        oldSentences.forEach(sent => {
          const sentText = sent.dataset.sentence;
          if (sent.dataset.source) {
            sentenceDataMap.set(sentText, {
              source: sent.dataset.source,
              sourceColor: sent.dataset.sourceColor,
              bestScore: sent.dataset.bestScore,
              bestRef: sent.dataset.bestRef,
              sharedWords: sent.dataset.sharedWords
            });
          }
        });

        // Apply distortion to the content
        el.innerHTML = wrapSentences(originalText, sectionIndex, true);

        // Restore source data to new sentences and apply word highlighting
        const newSentences = el.querySelectorAll('.sentence');
        newSentences.forEach(sent => {
          const sentText = sent.dataset.sentence;
          const sourceData = sentenceDataMap.get(sentText);

          if (sourceData) {
            // Restore dataset
            sent.dataset.source = sourceData.source;
            sent.dataset.sourceColor = sourceData.sourceColor;
            sent.dataset.bestScore = sourceData.bestScore;
            sent.dataset.bestRef = sourceData.bestRef;
            sent.dataset.sharedWords = sourceData.sharedWords;

            // Apply word highlighting to distorted content
            const sharedWords = JSON.parse(sourceData.sharedWords);
            const distortedContent = sent.innerHTML;
            sent.innerHTML = applyWordHighlightingToDistorted(distortedContent, sharedWords, sourceData.source);
          }
        });
      }
    });

    // Re-attach event listeners to the newly created elements
    attachSentenceEvents();

    // Re-apply underline colors if in reveal mode
    if (document.body.classList.contains("reveal-mode")) {
      applyUnderlineColors();
    }
  }

  // Unlock the section with animation
  section.header.classList.remove("section-locked");
  section.header.classList.add("section-unlocked");

  section.content.forEach(el => {
    el.classList.remove("section-locked");
    el.classList.add("section-unlocked");
  });

  // Scroll to the unlocked section
  section.header.scrollIntoView({ behavior: "smooth", block: "start" });

  // Move to next section
  nextSectionToUnlock = index + 1;

  console.log(`Section ${index + 1} unlocked`);
}

// Helper function to apply word highlighting to already-distorted content
function applyWordHighlightingToDistorted(distortedHTML, sharedWords, sourceName) {
  if (!sharedWords || sharedWords.length === 0) return distortedHTML;

  // Create a temporary element to parse the HTML
  const temp = document.createElement('div');
  temp.innerHTML = distortedHTML;

  // Get all the character spans
  const charSpans = temp.querySelectorAll('span');
  const text = temp.textContent.toLowerCase();

  // Find word boundaries and mark which characters belong to shared words
  sharedWords.forEach(word => {
    if (!word) return;
    const regex = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
    let match;

    while ((match = regex.exec(text)) !== null) {
      const startIdx = match.index;
      const endIdx = startIdx + match[0].length;

      // Apply word-match class to character spans in this range
      let charIdx = 0;
      charSpans.forEach(span => {
        const spanText = span.textContent;
        if (spanText && spanText !== ' ') {
          if (charIdx >= startIdx && charIdx < endIdx) {
            span.classList.add('word-match');
            span.dataset.color = sourceColors[sourceName] || '#ffec80';
            span.title = sourceName.replace('.txt', '');
          }
          charIdx++;
        } else if (spanText === ' ') {
          charIdx++;
        }
      });
    }
  });

  return temp.innerHTML;
}

function showErrorMessage(message) {
  const errorToast = document.getElementById("errorToast");
  const errorMessage = document.getElementById("errorMessage");

  errorMessage.textContent = message;
  errorToast.style.display = "block";

  // Auto-hide after 3 seconds
  setTimeout(() => {
    errorToast.style.display = "none";
  }, 3000);
}
