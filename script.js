(() => {
  "use strict";

  const DESKTOP_FRAMES = 105;
  const MOBILE_FRAMES = 105;
  const FREE_GIFT_THRESHOLD = 1399;

  // Core DOM refs
  const canvas = document.getElementById("frameCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const sequenceSection = document.getElementById("sequenceSection");
  const siteHeader = document.getElementById("siteHeader");
  const progressFill = document.getElementById("progressFill");
  const preloader = document.getElementById("preloader");
  const preloaderFill = document.getElementById("preloaderFill");
  const preloaderText = document.getElementById("preloaderText");
  const hudHint = document.getElementById("hudHint");
  const chapterNav = document.querySelector(".chapter-nav");
  const chapterBtns = Array.from(document.querySelectorAll(".chapter-btn"));
  const viewportModeLabel = document.getElementById("viewportModeLabel");

  // Hero CTA & AI advisor refs
  const heroShopNowBtn = document.getElementById("heroShopNowBtn");
  const heroAskAiBtn = document.getElementById("heroAskAiBtn");
  const aiModal = document.getElementById("aiModal");
  const aiBackdrop = document.getElementById("aiBackdrop");
  const aiClose = document.getElementById("aiClose");
  const aiMessages = document.getElementById("aiMessages");
  const aiForm = document.getElementById("aiForm");
  const aiInput = document.getElementById("aiInput");
  const aiChips = Array.from(document.querySelectorAll(".ai-chip"));
  const vitaminCCard = document.getElementById("vitaminCCard");

  // Search & concern filter refs
  const productSearch = document.getElementById("productSearch");
  const productCards = Array.from(document.querySelectorAll(".product-card"));
  const concernChips = Array.from(document.querySelectorAll(".chip"));
  const noResults = document.getElementById("noResults");

  // Cart drawer refs
  const bagTrigger = document.getElementById("bagTrigger");
  const bagCount = document.getElementById("bagCount");
  const bagDrawer = document.getElementById("bagDrawer");
  const drawerBackdrop = document.getElementById("drawerBackdrop");
  const drawerClose = document.getElementById("drawerClose");
  const bagEmpty = document.getElementById("bagEmpty");
  const bagList = document.getElementById("bagList");
  const drawerFooter = document.getElementById("drawerFooter");
  const subtotalValue = document.getElementById("subtotalValue");
  const freeGiftNote = document.getElementById("freeGiftNote");
  const emptyAddBtn = document.getElementById("emptyAddBtn");
  const bundleAddBtn = document.getElementById("bundleAddBtn");
  const lipAddBtn = document.getElementById("lipAddBtn");
  const accountBtn = document.getElementById("accountBtn");
  const checkoutBtn = document.getElementById("checkoutBtn");
  const toast = document.getElementById("toast");

  let mode = isMobileViewport() ? "mobile" : "desktop";
  let frames = [];
  let loadedCount = 0;
  let totalFrames = mode === "mobile" ? MOBILE_FRAMES : DESKTOP_FRAMES;
  let targetFrame = 0;
  let currentFrame = 0;
  let lastDrawnIndex = -1;
  let loadToken = 0;
  let toastTimer = null;
  let autoScrollRaf = null;

  // Cart state: Map of id -> { id, title, price, meta, img, qty }
  const cart = new Map();

  function isMobileViewport() {
    return window.innerWidth <= 768 || window.innerHeight > window.innerWidth * 1.05;
  }

  function frameUrl(targetMode, index, useUpscaled = true) {
    const padded = String(index + 1).padStart(3, "0");
    if (targetMode === "mobile") {
      return `./mobile/ezgif-frame-${padded}.webp`;
    }
    return useUpscaled
      ? `./laptop/ezgif-frame-${padded}.webp`
      : `./ezgif-frame-${padded}.jpg`;
  }

  function getBackdropColor() {
    return mode === "mobile" ? "#EDEBDC" : "#ECEEE3";
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.parentElement.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width || window.innerWidth));
    const height = Math.max(1, Math.round(rect.height || window.innerHeight));
    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lastDrawnIndex = -1;
    renderFrame(Math.round(currentFrame));
  }

  function findNearestLoaded(index) {
    if (frames[index] && frames[index].complete && frames[index].naturalWidth > 0) {
      return frames[index];
    }
    for (let offset = 1; offset < totalFrames; offset++) {
      const prev = index - offset;
      const next = index + offset;
      if (prev >= 0 && frames[prev] && frames[prev].complete && frames[prev].naturalWidth > 0) {
        return frames[prev];
      }
      if (next < totalFrames && frames[next] && frames[next].complete && frames[next].naturalWidth > 0) {
        return frames[next];
      }
    }
    return null;
  }

  function renderFrame(index) {
    const clamped = Math.max(0, Math.min(totalFrames - 1, index));
    const img = findNearestLoaded(clamped);
    if (!img) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.parentElement.getBoundingClientRect();
    const vw = Math.max(1, Math.round(rect.width || window.innerWidth));
    const vh = Math.max(1, Math.round(rect.height || window.innerHeight));

    // Guard against backing-store mismatch (prevents horizontal/vertical squishing on resize or mobile URL bar shift)
    const expectedW = Math.round(vw * dpr);
    const expectedH = Math.round(vh * dpr);
    if (canvas.width !== expectedW || canvas.height !== expectedH) {
      canvas.width = expectedW;
      canvas.height = expectedH;
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = getBackdropColor();
    ctx.fillRect(0, 0, vw, vh);

    const imgRatio = img.naturalWidth / img.naturalHeight;
    const viewRatio = vw / vh;

    // Pure aspect-ratio-preserving contain fit (never stretches or distorts!)
    let drawW;
    let drawH;
    if (viewRatio > imgRatio) {
      drawH = vh;
      drawW = vh * imgRatio;
    } else {
      drawW = vw;
      drawH = vw / imgRatio;
    }

    const x = (vw - drawW) * 0.5;
    const y = (vh - drawH) * 0.5;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, x, y, drawW, drawH);
    lastDrawnIndex = clamped;
  }

  function buildLoadOrder(count) {
    const order = [];
    const seen = new Set();
    [0, count - 1].forEach((i) => {
      if (!seen.has(i)) {
        seen.add(i);
        order.push(i);
      }
    });
    for (let step = 8; step >= 1; step = Math.floor(step / 2)) {
      for (let i = 0; i < count; i += step) {
        if (!seen.has(i)) {
          seen.add(i);
          order.push(i);
        }
      }
    }
    return order;
  }

  function preloadSequence(nextMode) {
    mode = nextMode;
    totalFrames = mode === "mobile" ? MOBILE_FRAMES : DESKTOP_FRAMES;
    frames = new Array(totalFrames);
    loadedCount = 0;
    lastDrawnIndex = -1;
    const myToken = ++loadToken;

    document.documentElement.style.setProperty("--bg", getBackdropColor());
    if (viewportModeLabel) {
      viewportModeLabel.textContent =
        mode === "mobile"
          ? `Mobile reference sequence (${MOBILE_FRAMES} frames)`
          : `Desktop reference sequence (${DESKTOP_FRAMES} frames)`;
    }

    const order = buildLoadOrder(totalFrames);
    let cursor = 0;
    const CONCURRENCY = 6;
    let firstShown = false;

    function updateProgress() {
      if (myToken !== loadToken) return;
      const pct = Math.round((loadedCount / totalFrames) * 100);
      preloaderFill.style.width = `${pct}%`;
      preloaderText.textContent = `PREPARING EXPERIENCE · ${pct}%`;
      if (loadedCount >= Math.min(18, totalFrames) || pct === 100) {
        preloader.classList.add("is-hidden");
      }
    }

    function loadNext() {
      if (myToken !== loadToken || cursor >= order.length) return;
      const idx = order[cursor++];
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        if (myToken !== loadToken) return;
        loadedCount++;
        if (!firstShown && (idx === 0 || loadedCount === 1)) {
          firstShown = true;
          renderFrame(Math.round(currentFrame));
        } else if (Math.abs(idx - Math.round(currentFrame)) <= 1) {
          renderFrame(Math.round(currentFrame));
        }
        updateProgress();
        loadNext();
      };
      img.onerror = () => {
        if (myToken !== loadToken) return;
        if (mode !== "mobile" && !img.dataset.fallback) {
          img.dataset.fallback = "1";
          img.src = frameUrl(mode, idx, false);
          return;
        }
        loadedCount++;
        updateProgress();
        loadNext();
      };
      img.src = frameUrl(mode, idx, true);
      frames[idx] = img;
    }

    for (let i = 0; i < CONCURRENCY; i++) loadNext();
  }

  function getScrollProgress() {
    const rect = sequenceSection.getBoundingClientRect();
    const maxScroll = Math.max(1, sequenceSection.offsetHeight - window.innerHeight);
    const scrolled = Math.min(Math.max(-rect.top, 0), maxScroll);
    return scrolled / maxScroll;
  }

  // Slow cinematic programmatic scroll when user clicks "Shop Now"
  function cancelAutoScroll() {
    if (autoScrollRaf) {
      cancelAnimationFrame(autoScrollRaf);
      autoScrollRaf = null;
    }
  }

  function slowScrollToProducts() {
    cancelAutoScroll();
    const targetEl = document.getElementById("products");
    if (!targetEl) return;

    const startY = window.scrollY;
    const headerOffset = siteHeader ? siteHeader.offsetHeight : 56;
    const endY = targetEl.getBoundingClientRect().top + window.scrollY - headerOffset;
    const distance = endY - startY;
    if (Math.abs(distance) < 4) return;

    // Deliberately slow duration (~5.2 seconds from top) so every frame plays visibly
    const duration = Math.min(6200, Math.max(2400, Math.abs(distance) * 1.4));
    const startTime = performance.now();

    function easeInOutSine(t) {
      return -(Math.cos(Math.PI * t) - 1) / 2;
    }

    function step(now) {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      window.scrollTo({
        top: startY + distance * easeInOutSine(t),
        behavior: "instant",
      });
      if (t < 1) {
        autoScrollRaf = requestAnimationFrame(step);
      } else {
        autoScrollRaf = null;
        if (vitaminCCard) {
          vitaminCCard.classList.remove("is-landed");
          void vitaminCCard.offsetWidth;
          vitaminCCard.classList.add("is-landed");
        }
      }
    }

    autoScrollRaf = requestAnimationFrame(step);
  }

  // Cancel auto-scroll immediately if the user takes over scrolling
  ["wheel", "touchstart", "mousedown"].forEach((evt) => {
    window.addEventListener(evt, cancelAutoScroll, { passive: true });
  });

  if (heroShopNowBtn) {
    heroShopNowBtn.addEventListener("click", slowScrollToProducts);
  }

  // Ask AI Skincare Advisor
  function openAiModal() {
    if (!aiModal || !aiBackdrop) return;
    aiModal.classList.add("is-open");
    aiModal.setAttribute("aria-hidden", "false");
    aiBackdrop.hidden = false;
    setTimeout(() => aiInput && aiInput.focus(), 80);
  }

  function closeAiModal() {
    if (!aiModal || !aiBackdrop) return;
    aiModal.classList.remove("is-open");
    aiModal.setAttribute("aria-hidden", "true");
    aiBackdrop.hidden = true;
  }

  function getAiReply(q) {
    const text = q.toLowerCase();
    if (text.includes("vitamin c") || text.includes("spec") || text.includes("ph") || text.includes("ingredient")) {
      return "Our Vitamin C 15% Face Serum uses L-Ascorbic Acid stabilized with Ferulic Acid + Vitamin E and Hyaluronic Acid at pH 3.5 (30ml, ₹549). Best applied in the morning before SPF 50.";
    }
    if (text.includes("oily") || text.includes("acne") || text.includes("pimple")) {
      return "For oily or acne-prone skin, pair Salicylic Acid + LHA 2% Cleanser (₹254) with Niacinamide 10% Face Serum (₹509) and oil-free Vitamin B5 10% Moisturizer (₹297).";
    }
    if (text.includes("lip") || text.includes("dry")) {
      return "Try our new Lip Peptide Complex 2.5% Lip Mask (₹399) with Pycnogenol, Tripeptide-1 + HA to hydrate, repair, and plump lips.";
    }
    if (text.includes("bundle") || text.includes("kit") || text.includes("discount")) {
      return "The Complete Clinical Kit (₹1,189) saves you 15% and includes Cleanser + Body Lotion + Vitamin C + SPF. Orders over ₹1,399 also unlock a free Gift Kit!";
    }
    return "For a simple daily glow routine: 1) Cleanse with Salicylic Acid + LHA 2%, 2) Apply Vitamin C 15% Face Serum, 3) Lock in hydration with Vitamin B5 10%, and 4) Finish with SPF 50 Sunscreen.";
  }

  function sendAiMessage(text) {
    const clean = text.trim();
    if (!clean || !aiMessages) return;
    const userMsg = document.createElement("div");
    userMsg.className = "ai-msg is-user";
    userMsg.textContent = clean;
    aiMessages.appendChild(userMsg);

    const botMsg = document.createElement("div");
    botMsg.className = "ai-msg is-bot";
    botMsg.textContent = getAiReply(clean);
    aiMessages.appendChild(botMsg);
    aiMessages.scrollTop = aiMessages.scrollHeight;
  }

  if (heroAskAiBtn) heroAskAiBtn.addEventListener("click", openAiModal);
  if (aiClose) aiClose.addEventListener("click", closeAiModal);
  if (aiBackdrop) aiBackdrop.addEventListener("click", closeAiModal);
  aiChips.forEach((chip) => {
    chip.addEventListener("click", () => sendAiMessage(chip.dataset.q || chip.textContent));
  });
  if (aiForm) {
    aiForm.addEventListener("submit", (e) => {
      e.preventDefault();
      sendAiMessage(aiInput.value);
      aiInput.value = "";
    });
  }

  function updateUI(progress) {
    const globalMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const globalPct = Math.min(100, Math.max(0, (window.scrollY / globalMax) * 100));
    progressFill.style.width = `${globalPct.toFixed(2)}%`;

    const seqRect = sequenceSection.getBoundingClientRect();
    const inSequence = seqRect.bottom > window.innerHeight * 0.25;
    chapterNav.classList.toggle("is-faded", !inSequence);
    siteHeader.classList.toggle("is-store", !inSequence);

    hudHint.style.opacity = progress > 0.08 ? "0" : "1";

    let activeIdx = 0;
    chapterBtns.forEach((btn, i) => {
      if (progress >= Number(btn.dataset.progress) - 0.08) {
        activeIdx = i;
      }
    });
    chapterBtns.forEach((btn, i) => {
      btn.classList.toggle("is-active", i === activeIdx);
    });
  }

  // On mobile view, slow down scroll pacing specifically between chapters 03 -> 04 -> 05
  function mapScrollToFrameProgress(progress) {
    if (mode !== "mobile") return progress;
    // Scroll 0.00 -> 0.36 covers frames 0% -> 50% (chapters 01 -> 03)
    // Scroll 0.36 -> 1.00 covers frames 50% -> 100% (chapters 03 -> 04 -> 05, ~1.8x slower!)
    if (progress <= 0.36) {
      return (progress / 0.36) * 0.5;
    }
    return 0.5 + ((progress - 0.36) / 0.64) * 0.5;
  }

  function onScroll() {
    const progress = getScrollProgress();
    const mapped = mapScrollToFrameProgress(progress);
    targetFrame = mapped * (totalFrames - 1);
    updateUI(mapped);
  }

  function tick() {
    const delta = targetFrame - currentFrame;
    if (Math.abs(delta) > 0.02) {
      currentFrame += delta * 0.16;
    } else {
      currentFrame = targetFrame;
    }
    const idx = Math.round(currentFrame);
    if (idx !== lastDrawnIndex) {
      renderFrame(idx);
    }
    requestAnimationFrame(tick);
  }

  // Chapter navigation
  chapterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = Number(btn.dataset.progress);
      if (target >= 0.96) {
        document.getElementById("products").scrollIntoView({ behavior: "smooth" });
        return;
      }
      const maxScroll = Math.max(1, sequenceSection.offsetHeight - window.innerHeight);
      const scrollFraction = mode === "mobile"
        ? (target <= 0.5 ? (target / 0.5) * 0.36 : 0.36 + ((target - 0.5) / 0.5) * 0.64)
        : target;
      window.scrollTo({
        top: sequenceSection.offsetTop + scrollFraction * maxScroll,
        behavior: "smooth",
      });
    });
  });

  // Search & Concern Filtering
  function applyFilter(query) {
    const q = query.trim().toLowerCase();
    let visible = 0;
    productCards.forEach((card) => {
      const hay = (card.dataset.name || "").toLowerCase();
      const show = !q || hay.includes(q);
      card.style.display = show ? "" : "none";
      if (show) visible++;
    });
    noResults.hidden = visible > 0;
  }

  if (productSearch) {
    productSearch.addEventListener("input", () => {
      concernChips.forEach((c) => c.classList.remove("is-active"));
      applyFilter(productSearch.value);
    });
  }

  concernChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      const already = chip.classList.contains("is-active");
      concernChips.forEach((c) => c.classList.remove("is-active"));
      if (already) {
        if (productSearch) productSearch.value = "";
        applyFilter("");
      } else {
        chip.classList.add("is-active");
        const term = chip.dataset.filter || "";
        if (productSearch) productSearch.value = term;
        applyFilter(term);
        document.getElementById("products").scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });

  // Toast helper
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2200);
  }

  // Cart functions
  function openDrawer() {
    bagDrawer.classList.add("is-open");
    bagDrawer.setAttribute("aria-hidden", "false");
    bagTrigger.setAttribute("aria-expanded", "true");
    drawerBackdrop.hidden = false;
  }

  function closeDrawer() {
    bagDrawer.classList.remove("is-open");
    bagDrawer.setAttribute("aria-hidden", "true");
    bagTrigger.setAttribute("aria-expanded", "false");
    drawerBackdrop.hidden = true;
  }

  function addItem(item) {
    const existing = cart.get(item.id);
    if (existing) {
      existing.qty += 1;
    } else {
      cart.set(item.id, { ...item, qty: 1 });
    }
    renderCart();
    showToast(`ADDED ${item.title.toUpperCase()}`);
    openDrawer();
  }

  function renderCart() {
    let totalQty = 0;
    let totalPrice = 0;
    bagList.innerHTML = "";

    cart.forEach((item) => {
      totalQty += item.qty;
      totalPrice += item.qty * item.price;

      const row = document.createElement("div");
      row.className = "bag-row";
      row.innerHTML = `
        <img src="${item.img}" alt="${item.title}" />
        <div>
          <p class="bag-row-title">${item.title}</p>
          <p class="bag-row-meta">${item.meta}</p>
          <div class="bag-row-bottom">
            <div class="qty-control">
              <button type="button" data-action="dec" data-id="${item.id}" aria-label="Decrease">−</button>
              <span>${item.qty}</span>
              <button type="button" data-action="inc" data-id="${item.id}" aria-label="Increase">+</button>
            </div>
            <strong>₹${item.qty * item.price}</strong>
          </div>
        </div>
      `;
      bagList.appendChild(row);
    });

    bagCount.textContent = String(totalQty);
    subtotalValue.textContent = `₹${totalPrice.toLocaleString("en-IN")}`;
    const hasItems = totalQty > 0;
    bagEmpty.hidden = hasItems;
    drawerFooter.hidden = !hasItems;

    if (hasItems) {
      const remaining = FREE_GIFT_THRESHOLD - totalPrice;
      freeGiftNote.textContent =
        remaining > 0
          ? `Add ₹${remaining.toLocaleString("en-IN")} more for a free gift kit!`
          : "You unlocked the free Gift Kit!";
    }
  }

  bagList.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const item = cart.get(btn.dataset.id);
    if (!item) return;
    if (btn.dataset.action === "inc") {
      item.qty += 1;
    } else {
      item.qty -= 1;
      if (item.qty <= 0) cart.delete(item.id);
    }
    renderCart();
  });

  document.querySelectorAll(".add-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      addItem({
        id: btn.dataset.id,
        title: btn.dataset.title,
        price: Number(btn.dataset.price),
        meta: btn.dataset.meta,
        img: btn.dataset.img,
      });
    });
  });

  if (emptyAddBtn) {
    emptyAddBtn.addEventListener("click", () => {
      addItem({
        id: "vitamin-c-serum",
        title: "Vitamin C 15% Face Serum",
        price: 549,
        meta: "15% Vitamin C · pH 3.5 · 30ML",
        img: "./ezgif-frame-050.jpg",
      });
    });
  }

  if (bundleAddBtn) {
    bundleAddBtn.addEventListener("click", () => {
      addItem({
        id: "custom-bundle",
        title: "Complete Clinical Kit (Save 15%)",
        price: 1189,
        meta: "Cleanser + Body Lotion + Vitamin C + SPF",
        img: "./stitch_boring_and_basic_website/stitch_boring_and_basic_website/a_clean_professional_skincare_body_lotion_bottle_in_minimalist_style_exactly/screen.png",
      });
    });
  }

  if (lipAddBtn) {
    lipAddBtn.addEventListener("click", () => {
      addItem({
        id: "lip-peptide-mask",
        title: "Lip Peptide Complex 2.5% Lip Mask",
        price: 399,
        meta: "10g · Pycnogenol + Tripeptide-1 + HA",
        img: "./stitch_boring_and_basic_website/stitch_boring_and_basic_website/a_clean_professional_skincare_lip_mask_tube_in_minimalist_style_exactly_like/screen.png",
      });
    });
  }

  if (accountBtn) {
    accountBtn.addEventListener("click", () => showToast("SIGN IN COMING SOON"));
  }

  bagTrigger.addEventListener("click", openDrawer);
  drawerClose.addEventListener("click", closeDrawer);
  drawerBackdrop.addEventListener("click", closeDrawer);
  checkoutBtn.addEventListener("click", () => {
    showToast("ORDER READY — DEMO CHECKOUT");
    closeDrawer();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeDrawer();
      closeAiModal();
    }
  });

  window.addEventListener("resize", () => {
    const desired = isMobileViewport() ? "mobile" : "desktop";
    if (desired !== mode) {
      const progress = getScrollProgress();
      preloadSequence(desired);
      targetFrame = progress * (totalFrames - 1);
      currentFrame = targetFrame;
    }
    resizeCanvas();
    onScroll();
  });

  window.addEventListener("scroll", onScroll, { passive: true });

  // =========================================
  // OUR DISCOUNTED PRODUCTS COVERFLOW CAROUSEL
  // =========================================
  const discountedProducts = [
    {
      id: "vitamin-b5",
      title: "Vitamin B5 10% Moisturizer",
      sub: "Lightweight & Oil Free · 50g",
      price: 297,
      was: 349,
      off: "15% OFF",
      img: "./assets/cutouts/vitamin-b5.webp",
      fallback: "./stitch_boring_and_basic_website/stitch_boring_and_basic_website/a_clean_professional_skincare_moisturizer_tube_in_minimalist_style_exactly_like/screen.png",
    },
    {
      id: "niacinamide-serum",
      title: "Niacinamide 10% Face Serum",
      sub: "Matmarine + Zinc · Regulates Sebum · 30ml",
      price: 509,
      was: 599,
      off: "15% OFF",
      img: "./assets/cutouts/niacinamide-serum.webp",
      fallback: "./stitch_boring_and_basic_website/stitch_boring_and_basic_website/a_clean_professional_skincare_serum_bottle_in_minimalist_style_exactly_like_the/screen.png",
    },
    {
      id: "salicylic-cleanser",
      title: "Salicylic Acid + LHA 2% Cleanser",
      sub: "Reduces Sebum & Acne · 100ml",
      price: 254,
      was: 299,
      off: "15% OFF",
      img: "./assets/cutouts/salicylic-cleanser.webp",
      fallback: "./stitch_boring_and_basic_website/stitch_boring_and_basic_website/a_clean_professional_skincare_cleanser_bottle_in_minimalist_style_exactly_like_1/screen.png",
    },
    {
      id: "spf-50",
      title: "SPF 50 Sunscreen",
      sub: "Broad Spectrum PA++++ · 50g",
      price: 339,
      was: 399,
      off: "15% OFF",
      img: "./assets/cutouts/spf-50.webp",
      fallback: "./stitch_boring_and_basic_website/stitch_boring_and_basic_website/a_clean_professional_skincare_sunscreen_tube_in_minimalist_style_exactly_like/screen.png",
    },
    {
      id: "lip-peptide-mask",
      title: "Lip Peptide Complex 2.5% Lip Mask",
      sub: "Pycnogenol + Tripeptide-1 + HA · 10g",
      price: 399,
      was: 499,
      off: "20% OFF",
      img: "./assets/cutouts/lip-peptide.webp",
      fallback: "./stitch_boring_and_basic_website/stitch_boring_and_basic_website/a_clean_professional_skincare_lip_mask_tube_in_minimalist_style_exactly_like/screen.png",
    },
    {
      id: "kojic-lotion",
      title: "Kojic + Mandelic 2.5% Body Lotion",
      sub: "Evens Skin Tone & Pigmentation · 180g",
      price: 379,
      was: 449,
      off: "16% OFF",
      img: "./assets/cutouts/kojic-lotion.webp",
      fallback: "./stitch_boring_and_basic_website/stitch_boring_and_basic_website/a_clean_professional_skincare_body_lotion_bottle_in_minimalist_style_exactly/screen.png",
    },
  ];

  const discTrack = document.getElementById("discTrack");
  const discDots = document.getElementById("discDots");
  const discPrevBtn = document.getElementById("discPrevBtn");
  const discNextBtn = document.getElementById("discNextBtn");
  const discActiveTitle = document.getElementById("discActiveTitle");
  const discActiveSub = document.getElementById("discActiveSub");
  const discActiveMeta = document.querySelector(".disc-active-meta");
  const discPriceNow = document.getElementById("discPriceNow");
  const discPriceWas = document.getElementById("discPriceWas");
  const discOffPill = document.getElementById("discOffPill");
  const discAddBtn = document.getElementById("discAddBtn");
  const discShowcase = document.getElementById("discShowcase");
  const discStage = document.getElementById("discStage");

  let discIndex = 0;
  let discTimer = null;
  let discSlideEls = [];
  let discDotEls = [];

  function initDiscountedCarousel() {
    if (!discTrack || !discDots) return;
    discTrack.innerHTML = "";
    discDots.innerHTML = "";

    discSlideEls = discountedProducts.map((p, i) => {
      const slide = document.createElement("div");
      slide.className = "disc-slide";
      const img = document.createElement("img");
      img.src = p.img;
      img.alt = p.title;
      img.loading = "eager";
      img.onerror = () => {
        if (!img.dataset.fb) {
          img.dataset.fb = "1";
          img.src = p.fallback;
        }
      };
      slide.appendChild(img);
      slide.addEventListener("click", () => {
        if (i !== discIndex) {
          setDiscIndex(i);
          restartDiscAuto();
        }
      });
      discTrack.appendChild(slide);
      return slide;
    });

    discDotEls = discountedProducts.map((p, i) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "disc-dot";
      dot.setAttribute("aria-label", `Show ${p.title}`);
      dot.addEventListener("click", () => {
        setDiscIndex(i);
        restartDiscAuto();
      });
      discDots.appendChild(dot);
      return dot;
    });

    updateDiscSlides(false);
    restartDiscAuto();
  }

  function updateDiscSlides(animateMeta = true) {
    const n = discountedProducts.length;
    discSlideEls.forEach((el, i) => {
      el.classList.remove("is-center", "is-prev", "is-next", "is-hidden-left", "is-hidden-right");
      const diff = (i - discIndex + n) % n;
      if (diff === 0) {
        el.classList.add("is-center");
      } else if (diff === 1) {
        el.classList.add("is-next");
      } else if (diff === n - 1) {
        el.classList.add("is-prev");
      } else if (diff <= n / 2) {
        el.classList.add("is-hidden-right");
      } else {
        el.classList.add("is-hidden-left");
      }
    });

    discDotEls.forEach((dot, i) => {
      dot.classList.toggle("is-active", i === discIndex);
    });

    const active = discountedProducts[discIndex];
    const applyText = () => {
      if (discActiveTitle) discActiveTitle.textContent = active.title;
      if (discActiveSub) discActiveSub.textContent = active.sub;
      if (discPriceNow) discPriceNow.textContent = `₹${active.price}`;
      if (discPriceWas) discPriceWas.textContent = `₹${active.was}`;
      if (discOffPill) discOffPill.textContent = active.off;
      if (discActiveMeta) discActiveMeta.classList.remove("is-changing");
    };

    if (animateMeta && discActiveMeta) {
      discActiveMeta.classList.add("is-changing");
      setTimeout(applyText, 160);
    } else {
      applyText();
    }
  }

  function setDiscIndex(next) {
    const n = discountedProducts.length;
    discIndex = (next + n) % n;
    updateDiscSlides(true);
  }

  function restartDiscAuto() {
    clearInterval(discTimer);
    discTimer = setInterval(() => setDiscIndex(discIndex + 1), 4200);
  }

  if (discPrevBtn) {
    discPrevBtn.addEventListener("click", () => {
      setDiscIndex(discIndex - 1);
      restartDiscAuto();
    });
  }
  if (discNextBtn) {
    discNextBtn.addEventListener("click", () => {
      setDiscIndex(discIndex + 1);
      restartDiscAuto();
    });
  }
  if (discAddBtn) {
    discAddBtn.addEventListener("click", () => {
      const p = discountedProducts[discIndex];
      addItem({
        id: p.id,
        title: p.title,
        price: p.price,
        meta: p.sub,
        img: p.fallback,
      });
    });
  }
  if (discShowcase) {
    discShowcase.addEventListener("mouseenter", () => clearInterval(discTimer));
    discShowcase.addEventListener("mouseleave", restartDiscAuto);
  }
  if (discStage) {
    let touchX = 0;
    discStage.addEventListener("touchstart", (e) => {
      touchX = e.changedTouches[0].clientX;
    }, { passive: true });
    discStage.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) > 40) {
        setDiscIndex(dx < 0 ? discIndex + 1 : discIndex - 1);
        restartDiscAuto();
      }
    }, { passive: true });
  }

  // Boot
  initDiscountedCarousel();
  renderCart();
  resizeCanvas();
  preloadSequence(mode);
  onScroll();
  requestAnimationFrame(tick);
})();
