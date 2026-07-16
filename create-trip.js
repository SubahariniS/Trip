/* ============================================================
   TripVault Premium — Create New Trip
   Vanilla JS. No framework. Persists to localStorage.
   ============================================================ */
(function () {
  "use strict";

  const STORAGE_KEY = "tv_premium_trips";
  const TOTAL_STEPS = 6;
  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $all = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

  /* ---------------- STATE ---------------- */
  let trips = loadTrips();
  let state = freshState();

  function freshState() {
    return {
      editId: null,
      step: 1,
      chips: { category: null, transport: null, travelType: null, moods: [], tags: [] },
      ratings: { placeRating: 0, foodRatingStar: 0, hotelRatingStar: 0, experienceRating: 0, safetyRating: 0, hotelRating: 0 },
      files: {
        coverImage: null,
        galleryImages: [],
        tripVideo: null,
        foodPhotos: [],
        memPhotos: [],
        memVideos: [],
        memAudio: null
      },
      ai: null
    };
  }

  function loadTrips() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch (e) {
      return [];
    }
  }
  function persistTrips() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trips));
    } catch (e) {
      showToast("⚠ Storage full — try removing some large photos");
    }
  }

  /* ---------------- UTIL ---------------- */
  function uid() { return "trip_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8); }
  function fmtMoney(n) { n = Number(n) || 0; return "₹" + n.toLocaleString("en-IN"); }
  function fmtDate(d) { if (!d) return "—"; const dt = new Date(d); return isNaN(dt) ? d : dt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); }
  function daysBetween(a, b) { if (!a || !b) return ""; const d1 = new Date(a), d2 = new Date(b); const diff = Math.round((d2 - d1) / 86400000) + 1; return diff > 0 ? diff : ""; }

  function resizeImage(file, maxW) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxW / img.width);
          const canvas = document.createElement("canvas");
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.75));
        };
        img.onerror = () => resolve(null);
        img.src = e.target.result;
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  function showToast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => t.classList.remove("show"), 2600);
  }

  function showSuccess(msg) {
    const ov = $("#success-overlay");
    $("#success-text").textContent = msg;
    ov.classList.add("show");
    setTimeout(() => ov.classList.remove("show"), 1500);
  }

  function openModal(el) { el.classList.add("open"); document.body.style.overflow = "hidden"; }
  function closeModalEl(el) { el.classList.remove("open"); document.body.style.overflow = ""; }

  /* ---------------- STAR RATINGS ---------------- */
  function initStars() {
    $all(".stars").forEach((wrap) => {
      const count = parseInt(wrap.dataset.stars, 10) || 5;
      wrap.innerHTML = "";
      for (let i = 1; i <= count; i++) {
        const s = document.createElement("span");
        s.className = "star";
        s.textContent = "★";
        s.dataset.value = i;
        wrap.appendChild(s);
      }
      wrap.addEventListener("click", (e) => {
        if (!e.target.classList.contains("star")) return;
        const val = parseInt(e.target.dataset.value, 10);
        const field = wrap.closest("[data-field]").dataset.field;
        const current = state.ratings[field] || 0;
        const newVal = current === val ? 0 : val; // click same star to clear
        state.ratings[field] = newVal;
        paintStars(wrap, newVal);
      });
    });
  }
  function paintStars(wrap, val) {
    $all(".star", wrap).forEach((s) => s.classList.toggle("on", parseInt(s.dataset.value, 10) <= val));
  }
  function paintAllStars() {
    $all(".stars").forEach((wrap) => {
      const field = wrap.closest("[data-field]").dataset.field;
      paintStars(wrap, state.ratings[field] || 0);
    });
  }

  /* ---------------- CHIPS ---------------- */
  function initChips() {
    $all(".chip-row").forEach((row) => {
      const field = row.dataset.field;
      const mode = row.dataset.select;
      row.addEventListener("click", (e) => {
        const btn = e.target.closest(".chip");
        if (!btn) return;
        const value = btn.dataset.value;
        if (mode === "single") {
          state.chips[field] = state.chips[field] === value ? null : value;
          $all(".chip", row).forEach((c) => c.classList.toggle("selected", c.dataset.value === state.chips[field]));
        } else {
          const arr = state.chips[field];
          const idx = arr.indexOf(value);
          if (idx > -1) arr.splice(idx, 1); else arr.push(value);
          btn.classList.toggle("selected");
        }
      });
    });
  }
  function paintChips() {
    $all(".chip-row").forEach((row) => {
      const field = row.dataset.field;
      const mode = row.dataset.select;
      $all(".chip", row).forEach((c) => {
        const on = mode === "single" ? state.chips[field] === c.dataset.value : state.chips[field].includes(c.dataset.value);
        c.classList.toggle("selected", on);
      });
    });
  }

  /* ---------------- UPLOADS ---------------- */
  function initUploads() {
    $all(".upload-box").forEach((box) => {
      const targetId = box.dataset.target;
      const input = $("#" + targetId, box);
      box.addEventListener("click", () => input.click());
      ["dragover", "dragenter"].forEach((ev) => box.addEventListener(ev, (e) => { e.preventDefault(); box.classList.add("drag-over"); }));
      ["dragleave", "drop"].forEach((ev) => box.addEventListener(ev, (e) => { e.preventDefault(); box.classList.remove("drag-over"); }));
      box.addEventListener("drop", (e) => {
        if (e.dataTransfer.files.length) { input.files = e.dataTransfer.files; handleFileInput(targetId, input.files); }
      });
      input.addEventListener("change", () => handleFileInput(targetId, input.files));
    });
  }

  async function handleFileInput(targetId, fileList) {
    const files = Array.from(fileList);
    const preview = $("#" + targetId + "-preview");
    if (!files.length) return;

    if (["coverImage"].includes(targetId)) {
      const b64 = await resizeImage(files[0], 900);
      state.files.coverImage = b64;
      preview.innerHTML = `<div class="upload-thumbs"><img src="${b64}"></div><div class="upload-filled">✓ ${files[0].name}</div>`;
    } else if (["galleryImages", "foodPhotos", "memPhotos"].includes(targetId)) {
      const arr = [];
      for (const f of files) { const b64 = await resizeImage(f, 700); if (b64) arr.push(b64); }
      state.files[targetId] = state.files[targetId].concat(arr);
      preview.innerHTML = `<div class="upload-thumbs">${state.files[targetId].map((s) => `<img src="${s}">`).join("")}</div><div class="upload-filled">✓ ${state.files[targetId].length} photo(s)</div>`;
    } else if (targetId === "tripVideo") {
      state.files.tripVideo = { name: files[0].name, size: files[0].size };
      preview.innerHTML = `<div class="upload-filled">🎬 ${files[0].name}</div>`;
    } else if (targetId === "memVideos") {
      state.files.memVideos = state.files.memVideos.concat(files.map((f) => ({ name: f.name, size: f.size })));
      preview.innerHTML = `<div class="upload-filled">🎥 ${state.files.memVideos.length} video(s)</div>`;
    } else if (targetId === "memAudio") {
      state.files.memAudio = { name: files[0].name, size: files[0].size };
      preview.innerHTML = `<div class="upload-filled">🎧 ${files[0].name}</div>`;
    }
  }

  /* ---------------- STEP NAVIGATION ---------------- */
  function goToStep(n) {
    n = Math.max(1, Math.min(TOTAL_STEPS, n));
    if (n > state.step && !validateStep(state.step)) return;
    state.step = n;
    $all(".step-panel").forEach((p) => p.classList.toggle("active", parseInt(p.dataset.panel, 10) === n));
    $all(".step-item").forEach((s) => {
      const stepNum = parseInt(s.dataset.step, 10);
      s.classList.toggle("active", stepNum === n);
      s.classList.toggle("done", stepNum < n);
    });
    const pct = (n / TOTAL_STEPS) * 100;
    $("#stepper-progress-fill").style.width = pct + "%";
    $("#mobile-progress-fill").style.width = pct + "%";
    $("#stepper-progress-label").textContent = `Step ${n} of ${TOTAL_STEPS}`;
    $("#btn-prev").disabled = n === 1;
    $("#btn-next").style.display = n === TOTAL_STEPS ? "none" : "inline-flex";
    $("#btn-save").style.display = n === TOTAL_STEPS ? "inline-flex" : "none";
    $("#trip-form").scrollTop = 0;
  }

  function validateStep(n) {
    if (n === 1) {
      const name = $("#tripName").value.trim();
      const dest = $("#destination").value.trim();
      if (!name || !dest) {
        showToast("⚠ Please enter a Trip Name and Destination");
        $(!name ? "#tripName" : "#destination").focus();
        return false;
      }
    }
    return true;
  }

  $("#stepper-list").addEventListener("click", (e) => {
    const li = e.target.closest(".step-item");
    if (li) goToStep(parseInt(li.dataset.step, 10));
  });
  $("#btn-next").addEventListener("click", () => goToStep(state.step + 1));
  $("#btn-prev").addEventListener("click", () => goToStep(state.step - 1));

  /* ---------------- AUTO CALCULATIONS ---------------- */
  function bindAutoCalc() {
    $("#startDate").addEventListener("change", updateDays);
    $("#endDate").addEventListener("change", updateDays);
    function updateDays() {
      $("#numDays").value = daysBetween($("#startDate").value, $("#endDate").value);
    }
    $all(".expense-input").forEach((inp) => inp.addEventListener("input", updateTotalExpense));
    function updateTotalExpense() {
      const total = ["costTravel", "costFood", "costHotel", "costShopping", "costActivities", "costOther"]
        .reduce((sum, id) => sum + (Number($("#" + id).value) || 0), 0);
      $("#totalExpense").textContent = fmtMoney(total);
    }
  }

  /* ---------------- AI FEATURES (heuristic, on-device) ---------------- */
  function generateAI() {
    const d = collectFormData(true);
    const avgRating = averageRating(d.ratings);
    const moodList = d.moods.length ? d.moods.join(", ") : "a mix of feelings";
    const tagList = d.tags.length ? d.tags.join(", ") : d.category || "travel";

    const summary = `${d.tripName || "This trip"} to ${d.destination || "an unforgettable place"} was a ${(d.category || "memorable").toLowerCase()} experience filled with ${moodList.toLowerCase()}. ` +
      `${d.numDays ? `Spanning ${d.numDays} day(s), ` : ""}${d.travelType ? `traveled ${d.travelType.toLowerCase()}` : "traveled"}${d.numTravelers ? ` with ${d.numTravelers} people` : ""}. ` +
      `${avgRating ? `Overall rated ${avgRating}/5 stars. ` : ""}${d.bestFood ? `Didn't miss trying ${d.bestFood}. ` : ""}`;

    const caption = `${pick(["Chasing horizons in", "Lost (happily) in", "Chapter written in", "Living the dream in", "Adventure unlocked:"])} ${d.destination || "somewhere magical"} ${pick(["✨", "🌍", "🧭", "📍"])}`;

    const hashtagsBase = [d.destination, d.category, d.travelType, ...d.tags, ...d.moods, d.country]
      .filter(Boolean)
      .map((t) => "#" + String(t).replace(/[^a-zA-Z0-9]/g, ""));
    const hashtags = Array.from(new Set(["#TripVault", "#TravelDiaries", ...hashtagsBase])).slice(0, 10).join(" ");

    const moodDetected = d.moods.length ? d.moods : inferMoodFromRatings(avgRating);

    const totalExp = ["costTravel", "costFood", "costHotel", "costShopping", "costActivities", "costOther"].reduce((s, k) => s + (Number(d[k]) || 0), 0);
    const perDay = d.numDays ? Math.round(totalExp / d.numDays) : totalExp;
    const expenseAnalysis = totalExp
      ? `Total spend was ${fmtMoney(totalExp)}${d.numDays ? `, averaging ${fmtMoney(perDay)}/day` : ""}. ` +
        `${biggestCategory(d)}`
      : "Add expense details to unlock a smart spending breakdown.";

    const tips = travelTips(d);

    state.ai = { summary, caption, hashtags, moodDetected, expenseAnalysis, tips };
    renderAI();
  }

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function averageRating(r) {
    const vals = Object.values(r).filter((v) => v > 0);
    if (!vals.length) return 0;
    return (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1);
  }
  function inferMoodFromRatings(avg) {
    avg = Number(avg);
    if (!avg) return ["Curious"];
    if (avg >= 4.5) return ["Excited", "Happy"];
    if (avg >= 3.5) return ["Relaxed", "Peaceful"];
    if (avg >= 2.5) return ["Adventurous"];
    return ["Reflective"];
  }
  function biggestCategory(d) {
    const cats = { Travel: d.costTravel, Food: d.costFood, Hotel: d.costHotel, Shopping: d.costShopping, Activities: d.costActivities, Other: d.costOther };
    const entries = Object.entries(cats).map(([k, v]) => [k, Number(v) || 0]).filter(([, v]) => v > 0);
    if (!entries.length) return "";
    entries.sort((a, b) => b[1] - a[1]);
    return `Biggest chunk went to ${entries[0][0]} (${fmtMoney(entries[0][1])}).`;
  }
  function travelTips(d) {
    const tips = [];
    if (d.transport === "Flight") tips.push("Book flights 3-4 weeks ahead for better fares.");
    if (d.transport === "Car" || d.transport === "Bike") tips.push("Carry a printed map/offline maps — signal can drop on scenic routes.");
    if (d.category === "Beach") tips.push("Pack reef-safe sunscreen and check tide timings.");
    if (d.category === "Hill Station") tips.push("Layer clothing — hill weather swings fast between morning and night.");
    if (d.category === "Adventure") tips.push("Verify safety gear and guide certification before activities.");
    if (Number(d.humidity) > 70) tips.push("High humidity expected — stay hydrated and pack breathable fabrics.");
    if (!tips.length) tips.push("Keep digital copies of ID and bookings in cloud storage before you go.");
    tips.push("Log expenses daily to keep your budget on track.");
    return tips;
  }

  function renderAI() {
    const out = $("#ai-output");
    if (!state.ai) { out.innerHTML = ""; return; }
    const a = state.ai;
    out.innerHTML = `
      <div class="ai-card"><b>AI Trip Summary</b>${a.summary}</div>
      <div class="ai-card"><b>AI Caption</b>${a.caption}</div>
      <div class="ai-card"><b>AI Hashtags</b>${a.hashtags}</div>
      <div class="ai-card"><b>Mood Detection</b>${a.moodDetected.join(", ")}</div>
      <div class="ai-card"><b>Expense Analysis</b>${a.expenseAnalysis}</div>
      <div class="ai-card"><b>Travel Tips</b>${a.tips.map((t) => "• " + t).join("<br>")}</div>
    `;
  }
  $("#ai-generate-btn").addEventListener("click", generateAI);

  /* ---------------- COLLECT / POPULATE FORM ---------------- */
  const FIELD_IDS = [
    "tripName", "destination", "country", "state", "city", "fullAddress",
    "startDate", "endDate", "numDays", "departureTime", "arrivalTime", "distance", "budget",
    "numTravelers", "tagFriends", "emergencyContact",
    "temperature", "weatherCondition", "humidity", "sunrise", "sunset",
    "bestFood", "favRestaurant", "localDish",
    "hotelName", "hotelAddress", "checkIn", "checkOut",
    "costTravel", "costFood", "costHotel", "costShopping", "costActivities", "costOther",
    "shortSummary", "detailedStory", "favMoment", "funnyMoment", "emotionalMoment", "lessonsLearned",
    "youtubeLink", "mapsLocation"
  ];

  function collectFormData(preview) {
    const d = {};
    FIELD_IDS.forEach((id) => { d[id] = $("#" + id).value.trim(); });
    d.category = state.chips.category;
    d.transport = state.chips.transport;
    d.travelType = state.chips.travelType;
    d.moods = state.chips.moods.slice();
    d.tags = state.chips.tags.slice();
    d.ratings = Object.assign({}, state.ratings);
    d.totalExpense = ["costTravel", "costFood", "costHotel", "costShopping", "costActivities", "costOther"].reduce((s, k) => s + (Number(d[k]) || 0), 0);
    if (!preview) {
      d.files = JSON.parse(JSON.stringify(state.files));
      d.ai = state.ai;
    }
    return d;
  }

  function resetForm() {
    $("#trip-form").reset();
    state = freshState();
    $all(".upload-visual").forEach((el) => {
      const ico = el.dataset.origHtml;
    });
    // restore upload placeholders
    document.querySelectorAll(".upload-visual").forEach((el) => { el.innerHTML = el.getAttribute("data-default") || el.innerHTML; });
    paintChips();
    paintAllStars();
    $("#totalExpense").textContent = fmtMoney(0);
    $("#ai-output").innerHTML = "";
    goToStep(1);
  }

  // store default upload visuals once on load so resetForm can restore icons
  function cacheUploadDefaults() {
    $all(".upload-visual").forEach((el) => el.setAttribute("data-default", el.innerHTML));
  }

  /* ---------------- OPEN / CLOSE MODAL ---------------- */
  function openCreateModal(editTrip) {
    resetForm();
    if (editTrip) {
      state.editId = editTrip.id;
      populateForm(editTrip);
      $(".stepper-brand").textContent = "✦ Edit Trip";
    } else {
      $(".stepper-brand").textContent = "✦ New Trip";
    }
    openModal($("#trip-modal"));
  }

  function populateForm(t) {
    FIELD_IDS.forEach((id) => { if (t[id] !== undefined && $("#" + id)) $("#" + id).value = t[id]; });
    state.chips.category = t.category || null;
    state.chips.transport = t.transport || null;
    state.chips.travelType = t.travelType || null;
    state.chips.moods = (t.moods || []).slice();
    state.chips.tags = (t.tags || []).slice();
    state.ratings = Object.assign(freshState().ratings, t.ratings || {});
    state.files = Object.assign(freshState().files, t.files || {});
    state.ai = t.ai || null;

    paintChips();
    paintAllStars();
    renderAI();

    if (state.files.coverImage) $("#coverImage-preview").innerHTML = `<div class="upload-thumbs"><img src="${state.files.coverImage}"></div><div class="upload-filled">✓ cover set</div>`;
    if (state.files.galleryImages && state.files.galleryImages.length) $("#galleryImages-preview").innerHTML = `<div class="upload-thumbs">${state.files.galleryImages.map((s) => `<img src="${s}">`).join("")}</div><div class="upload-filled">✓ ${state.files.galleryImages.length} photo(s)</div>`;
    if (state.files.foodPhotos && state.files.foodPhotos.length) $("#foodPhotos-preview").innerHTML = `<div class="upload-thumbs">${state.files.foodPhotos.map((s) => `<img src="${s}">`).join("")}</div><div class="upload-filled">✓ ${state.files.foodPhotos.length} photo(s)</div>`;
    if (state.files.memPhotos && state.files.memPhotos.length) $("#memPhotos-preview").innerHTML = `<div class="upload-thumbs">${state.files.memPhotos.map((s) => `<img src="${s}">`).join("")}</div><div class="upload-filled">✓ ${state.files.memPhotos.length} photo(s)</div>`;
    if (state.files.tripVideo) $("#tripVideo-preview").innerHTML = `<div class="upload-filled">🎬 ${state.files.tripVideo.name}</div>`;
    if (state.files.memVideos && state.files.memVideos.length) $("#memVideos-preview").innerHTML = `<div class="upload-filled">🎥 ${state.files.memVideos.length} video(s)</div>`;
    if (state.files.memAudio) $("#memAudio-preview").innerHTML = `<div class="upload-filled">🎧 ${state.files.memAudio.name}</div>`;

    $("#numDays").value = daysBetween(t.startDate, t.endDate);
    const total = ["costTravel", "costFood", "costHotel", "costShopping", "costActivities", "costOther"].reduce((s, k) => s + (Number(t[k]) || 0), 0);
    $("#totalExpense").textContent = fmtMoney(total);
  }

  $("#open-create-modal").addEventListener("click", () => openCreateModal());
  $all(".open-create-modal").forEach((b) => b.addEventListener("click", () => openCreateModal()));
  $("#modal-close").addEventListener("click", () => closeModalEl($("#trip-modal")));
  $("#trip-modal").addEventListener("click", (e) => { if (e.target === $("#trip-modal")) closeModalEl($("#trip-modal")); });

  /* ---------------- SAVE TRIP ---------------- */
  $("#btn-save").addEventListener("click", () => {
    if (!validateStep(1)) { goToStep(1); return; }
    const data = collectFormData(false);
    const now = new Date().toISOString();

    if (state.editId) {
      const idx = trips.findIndex((t) => t.id === state.editId);
      if (idx > -1) trips[idx] = Object.assign({}, trips[idx], data, { updatedAt: now });
      persistTrips();
      closeModalEl($("#trip-modal"));
      showSuccess("Trip Updated!");
      renderDashboard();
      return;
    }

    const trip = Object.assign({ id: uid(), createdAt: now, updatedAt: now }, data);
    trips.unshift(trip);
    persistTrips();
    closeModalEl($("#trip-modal"));
    showSuccess("Trip Saved!");
    renderDashboard();
  });

  /* ---------------- DASHBOARD RENDER ---------------- */
  function moodEmoji(moods) {
    const map = { Happy: "😊", Excited: "🤩", Relaxed: "😌", Romantic: "🥰", Adventurous: "🤠", Emotional: "🥹", Peaceful: "🕊" };
    if (!moods || !moods.length) return "🗺";
    return map[moods[0]] || "🗺";
  }

  function renderDashboard() {
    const grid = $("#trip-grid");
    const empty = $("#empty-state");
    $("#trip-count-pill").textContent = trips.length + (trips.length === 1 ? " trip" : " trips");
    if (!trips.length) { grid.innerHTML = ""; empty.style.display = "block"; return; }
    empty.style.display = "none";

    grid.innerHTML = trips.map((t, i) => {
      const avg = averageRating(t.ratings || {});
      const cover = t.files && t.files.coverImage ? t.files.coverImage : "";
      const stars = avg ? "★".repeat(Math.round(avg)) + "☆".repeat(5 - Math.round(avg)) : "";
      return `
      <div class="trip-card" style="animation-delay:${i * 0.05}s" data-id="${t.id}">
        <div class="trip-card-cover" style="${cover ? `background-image:url('${cover}')` : "background:var(--grad-soft)"}">
          <span class="trip-card-badge">${t.category || "Trip"}</span>
          <span class="trip-card-mood">${moodEmoji(t.moods)}</span>
        </div>
        <div class="trip-card-body">
          <h3 class="trip-card-title">${escapeHtml(t.tripName || "Untitled Trip")}</h3>
          <p class="trip-card-loc">📍 ${escapeHtml([t.destination, t.state, t.country].filter(Boolean).join(", "))}</p>
          <div class="trip-card-meta">
            <span>📅 ${t.numDays ? t.numDays + "d" : "—"}</span>
            <span>💰 ${fmtMoney(t.totalExpense || 0)}</span>
            <span>👥 ${t.numTravelers || "—"}</span>
          </div>
          ${stars ? `<div class="trip-card-stars">${stars} <span style="color:var(--text-faint)">${avg}</span></div>` : ""}
        </div>
      </div>`;
    }).join("");

    $all(".trip-card", grid).forEach((card) => card.addEventListener("click", () => openDetail(card.dataset.id)));
  }

  function escapeHtml(s) { return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  /* ---------------- DETAIL VIEW ---------------- */
  let activeDetailId = null;

  function openDetail(id) {
    const t = trips.find((x) => x.id === id);
    if (!t) return;
    activeDetailId = id;
    $("#detail-content").innerHTML = renderDetailHTML(t);
    bindDetailActions(t);
    openModal($("#detail-modal"));
  }

  function renderDetailHTML(t) {
    const avg = averageRating(t.ratings || {});
    const cover = t.files && t.files.coverImage ? t.files.coverImage : "";
    const exp = {
      Travel: Number(t.costTravel) || 0, Food: Number(t.costFood) || 0, Hotel: Number(t.costHotel) || 0,
      Shopping: Number(t.costShopping) || 0, Activities: Number(t.costActivities) || 0, Other: Number(t.costOther) || 0
    };
    const pie = buildPie(exp);
    const gallery = [].concat(t.files?.galleryImages || [], t.files?.foodPhotos || [], t.files?.memPhotos || []);
    const mapQuery = encodeURIComponent(t.mapsLocation || [t.destination, t.city, t.state, t.country].filter(Boolean).join(", ") || "world");

    const timelineItems = [
      t.startDate && { label: "Trip Starts", date: fmtDate(t.startDate), sub: t.departureTime ? "Departure " + t.departureTime : "" },
      t.checkIn && { label: "Hotel Check-in", date: fmtDate(t.checkIn), sub: t.hotelName || "" },
      t.arrivalTime && { label: "Arrival", date: fmtDate(t.startDate), sub: t.arrivalTime },
      t.checkOut && { label: "Hotel Check-out", date: fmtDate(t.checkOut), sub: t.hotelName || "" },
      t.endDate && { label: "Trip Ends", date: fmtDate(t.endDate), sub: "" }
    ].filter(Boolean);

    return `
      <div class="d-cover" style="${cover ? `background-image:url('${cover}')` : "background:var(--grad-soft)"}">
        <div class="d-cover-content">
          <h2 class="d-title">${escapeHtml(t.tripName || "Untitled Trip")}</h2>
          <p class="d-loc">📍 ${escapeHtml([t.destination, t.city, t.state, t.country].filter(Boolean).join(", "))}</p>
          <div class="d-badges">
            ${t.category ? `<span>${t.category}</span>` : ""}
            ${t.travelType ? `<span>${t.travelType}</span>` : ""}
            ${t.transport ? `<span>${t.transport}</span>` : ""}
            ${(t.moods || []).map((m) => `<span>${m}</span>`).join("")}
          </div>
        </div>
      </div>
      <div class="d-body">
        <div class="d-actions">
          <button class="share-btn">🔗 Share</button>
          <button class="pdf-btn">📄 Download PDF</button>
          <button class="json-btn">⇩ Export JSON</button>
          <button class="edit-btn">✎ Edit Trip</button>
          <button class="delete-btn">🗑 Delete Trip</button>
        </div>

        <div class="d-section">
          <h4>📊 Trip Statistics</h4>
          <div class="stat-grid">
            <div class="stat-tile"><strong>${t.numDays || "—"}</strong><span>Days</span></div>
            <div class="stat-tile"><strong>${t.distance || "—"}</strong><span>KM Traveled</span></div>
            <div class="stat-tile"><strong>${fmtMoney(t.totalExpense || 0)}</strong><span>Total Spend</span></div>
            <div class="stat-tile"><strong>${t.numTravelers || "—"}</strong><span>Travelers</span></div>
            <div class="stat-tile"><strong>${avg || "—"}</strong><span>Avg Rating</span></div>
            <div class="stat-tile"><strong>${gallery.length}</strong><span>Photos</span></div>
          </div>
        </div>

        ${timelineItems.length ? `
        <div class="d-section">
          <h4>🕐 Timeline</h4>
          <div class="timeline">
            ${timelineItems.map((it) => `<div class="timeline-item"><b>${it.label} — ${it.date}</b><p>${it.sub}</p></div>`).join("")}
          </div>
        </div>` : ""}

        ${(t.temperature || t.weatherCondition) ? `
        <div class="d-section">
          <h4>🌤 Weather Card</h4>
          <div class="weather-card">
            <div class="weather-emoji">${weatherEmoji(t.weatherCondition)}</div>
            <div>
              <div class="weather-temp">${t.temperature || "—"}°</div>
              <div class="weather-meta">
                <span>${t.weatherCondition || ""}</span>
                <span>💧 ${t.humidity || "—"}%</span>
                <span>🌅 ${t.sunrise || "—"}</span>
                <span>🌇 ${t.sunset || "—"}</span>
              </div>
            </div>
          </div>
        </div>` : ""}

        ${pie.total > 0 ? `
        <div class="d-section">
          <h4>💰 Expense Breakdown</h4>
          <div class="expense-chart-wrap">
            <div class="pie" style="background:conic-gradient(${pie.gradient})"></div>
            <div class="pie-legend">
              ${pie.legend.map((l) => `<div class="pie-legend-item"><span class="pie-dot" style="background:${l.color}"></span>${l.label}: ${fmtMoney(l.value)}</div>`).join("")}
            </div>
          </div>
        </div>` : ""}

        <div class="d-section">
          <h4>⭐ Ratings</h4>
          <div class="stat-grid">
            <div class="stat-tile"><strong>${t.ratings?.placeRating || 0}★</strong><span>Place</span></div>
            <div class="stat-tile"><strong>${t.ratings?.foodRatingStar || 0}★</strong><span>Food</span></div>
            <div class="stat-tile"><strong>${t.ratings?.hotelRatingStar || t.ratings?.hotelRating || 0}★</strong><span>Hotel</span></div>
            <div class="stat-tile"><strong>${t.ratings?.experienceRating || 0}★</strong><span>Experience</span></div>
            <div class="stat-tile"><strong>${t.ratings?.safetyRating || 0}★</strong><span>Safety</span></div>
          </div>
        </div>

        ${(t.hotelName || t.bestFood) ? `
        <div class="d-section">
          <h4>🍽 Food &amp; 🏨 Stay</h4>
          ${t.hotelName ? `<div class="journal-block"><b>Accommodation</b>${escapeHtml(t.hotelName)}${t.hotelAddress ? " — " + escapeHtml(t.hotelAddress) : ""}${t.checkIn ? `<br>Check-in: ${fmtDate(t.checkIn)}` : ""}${t.checkOut ? ` · Check-out: ${fmtDate(t.checkOut)}` : ""}</div>` : ""}
          ${t.bestFood ? `<div class="journal-block"><b>Best Food</b>${escapeHtml(t.bestFood)}${t.favRestaurant ? " at " + escapeHtml(t.favRestaurant) : ""}${t.localDish ? `<br>Local special: ${escapeHtml(t.localDish)}` : ""}</div>` : ""}
        </div>` : ""}

        ${gallery.length ? `
        <div class="d-section">
          <h4>🖼 Photo Gallery</h4>
          <div class="gallery-grid">${gallery.map((g) => `<img src="${g}">`).join("")}</div>
        </div>` : ""}

        <div class="d-section">
          <h4>🗺 Interactive Map</h4>
          <div class="map-embed"><iframe src="https://maps.google.com/maps?q=${mapQuery}&z=10&output=embed" loading="lazy"></iframe></div>
        </div>

        ${(t.shortSummary || t.detailedStory || t.favMoment || t.funnyMoment || t.emotionalMoment || t.lessonsLearned) ? `
        <div class="d-section">
          <h4>📖 Travel Journal</h4>
          ${t.shortSummary ? `<div class="journal-block"><b>Summary</b>${escapeHtml(t.shortSummary)}</div>` : ""}
          ${t.detailedStory ? `<div class="journal-block"><b>The Story</b>${escapeHtml(t.detailedStory)}</div>` : ""}
          ${t.favMoment ? `<div class="journal-block"><b>Favorite Moment</b>${escapeHtml(t.favMoment)}</div>` : ""}
          ${t.funnyMoment ? `<div class="journal-block"><b>Funny Moment</b>${escapeHtml(t.funnyMoment)}</div>` : ""}
          ${t.emotionalMoment ? `<div class="journal-block"><b>Emotional Moment</b>${escapeHtml(t.emotionalMoment)}</div>` : ""}
          ${t.lessonsLearned ? `<div class="journal-block"><b>Lessons Learned</b>${escapeHtml(t.lessonsLearned)}</div>` : ""}
        </div>` : ""}

        ${t.ai ? `
        <div class="d-section">
          <h4>🤖 AI Insights</h4>
          <div class="journal-block"><b>Summary</b>${escapeHtml(t.ai.summary)}</div>
          <div class="journal-block"><b>Caption</b>${escapeHtml(t.ai.caption)}</div>
          <div class="journal-block"><b>Hashtags</b>${escapeHtml(t.ai.hashtags)}</div>
        </div>` : ""}

        <div class="d-section" id="memory-card-target">
          <h4>💌 Memory Card</h4>
          <div class="memory-card">
            <h5>${escapeHtml(t.tripName || "Untitled Trip")}</h5>
            <p>${escapeHtml([t.destination, t.country].filter(Boolean).join(", "))} ${t.startDate ? "· " + fmtDate(t.startDate) : ""}</p>
            <div class="mc-stats">
              <span>${t.numDays || 0} days</span>
              <span>${fmtMoney(t.totalExpense || 0)}</span>
              <span>${avg || 0}★ rated</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function weatherEmoji(cond) {
    if (!cond) return "🌤";
    cond = cond.toLowerCase();
    if (cond.includes("rain")) return "🌧";
    if (cond.includes("cloud")) return "☁️";
    if (cond.includes("snow")) return "❄️";
    if (cond.includes("storm")) return "⛈";
    if (cond.includes("sun") || cond.includes("clear")) return "☀️";
    return "🌤";
  }

  function buildPie(exp) {
    const colors = { Travel: "#3ea7ff", Food: "#a06bff", Hotel: "#ff6bd6", Shopping: "#4dfff0", Activities: "#37e6a4", Other: "#ffc857" };
    const total = Object.values(exp).reduce((a, b) => a + b, 0);
    let acc = 0;
    const stops = [];
    const legend = [];
    Object.entries(exp).forEach(([k, v]) => {
      if (v <= 0) return;
      const start = (acc / total) * 360;
      acc += v;
      const end = (acc / total) * 360;
      stops.push(`${colors[k]} ${start}deg ${end}deg`);
      legend.push({ label: k, value: v, color: colors[k] });
    });
    return { gradient: stops.join(", ") || "#333 0deg 360deg", legend, total };
  }

  /* ---------------- DETAIL ACTIONS ---------------- */
  function bindDetailActions(t) {
    $("#detail-content .edit-btn").addEventListener("click", () => {
      closeModalEl($("#detail-modal"));
      openCreateModal(t);
    });
    $("#detail-content .delete-btn").addEventListener("click", () => {
      openModal($("#confirm-modal"));
    });
    $("#detail-content .json-btn").addEventListener("click", () => exportJSON(t));
    $("#detail-content .share-btn").addEventListener("click", () => shareTrip(t));
    $("#detail-content .pdf-btn").addEventListener("click", () => downloadPDF(t));
  }

  $("#detail-close").addEventListener("click", () => closeModalEl($("#detail-modal")));
  $("#detail-modal").addEventListener("click", (e) => { if (e.target === $("#detail-modal")) closeModalEl($("#detail-modal")); });

  $("#confirm-cancel").addEventListener("click", () => closeModalEl($("#confirm-modal")));
  $("#confirm-modal").addEventListener("click", (e) => { if (e.target === $("#confirm-modal")) closeModalEl($("#confirm-modal")); });
  $("#confirm-delete").addEventListener("click", () => {
    trips = trips.filter((t) => t.id !== activeDetailId);
    persistTrips();
    closeModalEl($("#confirm-modal"));
    closeModalEl($("#detail-modal"));
    renderDashboard();
    showToast("Trip deleted");
  });

  function exportJSON(t) {
    const blob = new Blob([JSON.stringify(t, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${(t.tripName || "trip").replace(/\s+/g, "_")}.json`;
    a.click();
    showToast("Exported as JSON");
  }

  function shareTrip(t) {
    const text = `${t.tripName || "My Trip"} — ${t.destination || ""}\n${t.shortSummary || ""}`;
    if (navigator.share) {
      navigator.share({ title: t.tripName || "My Trip", text }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(text);
      showToast("Trip summary copied to clipboard");
    }
  }

  function downloadPDF(t) {
    const target = $("#detail-content");
    showToast("Preparing PDF…");
    html2canvas(target, { backgroundColor: "#100a20", scale: 1.5, useCORS: true }).then((canvas) => {
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF("p", "pt", "a4");
      const pageWidth = pdf.internal.pageSize.getWidth();
      const imgWidth = pageWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let remainingHeight = imgHeight;
      let position = 0;
      const imgData = canvas.toDataURL("image/jpeg", 0.9);
      const pageHeight = pdf.internal.pageSize.getHeight();

      pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight);
      remainingHeight -= pageHeight;
      while (remainingHeight > 0) {
        position = remainingHeight - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight);
        remainingHeight -= pageHeight;
      }
      pdf.save(`${(t.tripName || "trip").replace(/\s+/g, "_")}.pdf`);
      showToast("PDF downloaded");
    }).catch(() => showToast("Could not generate PDF"));
  }

  /* ---------------- INIT ---------------- */
  function init() {
    cacheUploadDefaults();
    initStars();
    initChips();
    initUploads();
    bindAutoCalc();
    goToStep(1);
    renderDashboard();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
