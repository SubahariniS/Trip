document.addEventListener('DOMContentLoaded', () => {
  const urlParams = new URLSearchParams(window.location.search);
  const memoryId = urlParams.get('id');

  if (!memoryId) {
    window.location.href = 'dashboard.html';
    return;
  }

  // Back and Delete actions
  const backBtn = document.getElementById('back-btn');
  const deleteBtn = document.getElementById('delete-mem-btn');

  // Status Actions
  const favBtn = document.getElementById('favorite-mem-btn');
  const pinBtn = document.getElementById('pin-mem-btn');
  const archiveBtn = document.getElementById('archive-mem-btn');

  // Text Elements
  const placeTitle = document.getElementById('mem-place');
  const dateVisited = document.getElementById('mem-date');
  const weatherContainer = document.getElementById('mem-weather');
  const moodBadge = document.getElementById('mem-mood');
  const journalNotes = document.getElementById('mem-notes');
  const tagsContainer = document.getElementById('mem-tags');
  const companionsContainer = document.getElementById('mem-companions');

  // Sections
  const voiceSection = document.getElementById('voice-note-section');
  const voicePlayer = document.getElementById('voice-player');

  const photosSection = document.getElementById('photos-section');
  const galleryGrid = document.getElementById('gallery-grid');
  const videoSection = document.getElementById('video-section');
  const videoPlayer = document.getElementById('video-player');
  const mapSection = document.getElementById('map-section');
  const expensesSection = document.getElementById('expenses-section');
  const expensesList = document.getElementById('expenses-details-list');
  const expensesTotalVal = document.getElementById('expenses-details-total');
  const expensesSplitTotalVal = document.getElementById('expenses-details-split-total');

  // Lightbox & Slideshow State
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxClose = document.getElementById('lightbox-close');
  const lightboxPrev = document.getElementById('lightbox-prev');
  const lightboxNext = document.getElementById('lightbox-next');
  const lightboxZoom = document.getElementById('lightbox-zoom');
  const lightboxDownload = document.getElementById('lightbox-download');
  const slideshowPlayBtn = document.getElementById('slideshow-play-btn');

  let currentPhotos = [];
  let currentPhotoIdx = 0;
  let isZoomed = false;
  let slideshowInterval = null;
  let memoryData = null;

  // Tabs Controller
  const tabHeaders = document.querySelectorAll('.tab-header');
  const tabPanels = document.querySelectorAll('.tab-panel');
  tabHeaders.forEach(header => {
    header.addEventListener('click', () => {
      tabHeaders.forEach(h => h.classList.remove('active'));
      tabPanels.forEach(p => p.classList.remove('active'));
      
      header.classList.add('active');
      const tabId = header.getAttribute('data-tab');
      document.getElementById(tabId).classList.add('active');
    });
  });

  const formatDate = (dateStr) => {
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateStr).toLocaleDateString(undefined, options);
  };

  const getStarString = (count) => {
    const activeStars = '★'.repeat(count || 5);
    const inactiveStars = '☆'.repeat(5 - (count || 5));
    return activeStars + inactiveStars;
  };

  const loadMemoryDetails = async () => {
    try {
      memoryData = await API.get(`/memories/${memoryId}`);
      
      // Wire up Back Button
      backBtn.addEventListener('click', () => {
        if (memoryData.trip) {
          window.location.href = `trip-detail.html?id=${memoryData.trip}`;
        } else {
          window.location.href = 'dashboard.html';
        }
      });

      // Populate details
      placeTitle.textContent = memoryData.placeName;
      dateVisited.textContent = formatDate(memoryData.dateVisited);
      moodBadge.textContent = memoryData.mood || '😊';
      journalNotes.textContent = memoryData.notes || 'No description logged.';

      // Extra metadata (visit time, category, country, season)
      let metaText = `🏷️ ${memoryData.category || 'Travel'} | 🕒 ${memoryData.visitTime || '12:00'} (${memoryData.duration || '2 hours'}) | 🍂 Season: ${memoryData.season || 'Summer'}`;
      if (memoryData.city || memoryData.country) {
        metaText += ` | 📍 ${[memoryData.city, memoryData.state, memoryData.country].filter(Boolean).join(', ')}`;
      }
      document.getElementById('mem-extra-meta').textContent = metaText;

      // Status buttons highlight
      toggleBtnActive(favBtn, memoryData.isFavorite);
      toggleBtnActive(pinBtn, memoryData.isPinned);
      toggleBtnActive(archiveBtn, memoryData.isArchived);

      // Star Ratings display
      const ratings = memoryData.ratings || { place: 5, food: 5, safety: 5, cleanliness: 5, service: 5, overall: 5 };
      document.getElementById('rate-val-place').textContent = getStarString(ratings.place);
      document.getElementById('rate-val-food').textContent = getStarString(ratings.food);
      document.getElementById('rate-val-safety').textContent = getStarString(ratings.safety);
      document.getElementById('rate-val-cleanliness').textContent = getStarString(ratings.cleanliness);
      document.getElementById('rate-val-service').textContent = getStarString(ratings.service);
      document.getElementById('rate-val-overall').textContent = getStarString(ratings.overall);

      // Journal Prompts Tab details
      const journal = memoryData.storyJournal || {};
      document.getElementById('detail-favorite').textContent = journal.favorite || 'None logged';
      document.getElementById('detail-funny').textContent = journal.funny || 'None logged';
      document.getElementById('detail-emotional').textContent = journal.emotional || 'None logged';
      document.getElementById('detail-surprise').textContent = journal.surprise || 'None logged';
      document.getElementById('detail-lessons').textContent = journal.lessons || 'None logged';
      document.getElementById('detail-quotes').textContent = journal.quotes || 'None logged';
      document.getElementById('detail-plans').textContent = journal.plans || 'None logged';

      // Pinned / Favorite / Archive listeners
      favBtn.onclick = () => toggleMemoryFlag('isFavorite', favBtn);
      pinBtn.onclick = () => toggleMemoryFlag('isPinned', pinBtn);
      archiveBtn.onclick = () => toggleMemoryFlag('isArchived', archiveBtn);

      // Weather badge
      if (memoryData.weather && memoryData.weather.temp !== null && memoryData.weather.temp !== undefined) {
        const w = memoryData.weather;
        let extras = '';
        if (w.humidity !== null && w.humidity !== undefined && w.humidity !== '') {
          extras += ` | <span>💧 ${w.humidity}%</span>`;
        }
        if (w.sunTimes) {
          extras += ` | <span>🌅 ${w.sunTimes}</span>`;
        }
        weatherContainer.innerHTML = `
          <div class="weather-badge">
            🌤️ <span>${w.temp}°C</span> | <span style="font-weight: 500;">${w.condition}</span>${extras}
          </div>
        `;
      }

      // Tags & Companions
      if (memoryData.tags && memoryData.tags.length > 0) {
        tagsContainer.innerHTML = memoryData.tags.map(t => `<span class="tag-badge">🏷️ ${t}</span>`).join('');
      }
      if (memoryData.companions && memoryData.companions.length > 0) {
        companionsContainer.innerHTML = memoryData.companions.map(c => `<span class="tag-badge" style="background-color:var(--sand); color:var(--text-dark);">👥 ${c}</span>`).join('');
      }

      const serverRoot = API.baseUrl.endsWith('/api') ? API.baseUrl.slice(0, -4) : API.baseUrl;

      // 1. Voice Note player
      if (memoryData.voiceNote) {
        const isB64 = memoryData.voiceNote.startsWith('data:');
        voicePlayer.src = isB64 ? memoryData.voiceNote : `${serverRoot}/uploads/${memoryData.voiceNote}`;
        voiceSection.style.display = 'block';
      }

      // 2. Photo gallery & slides
      if (memoryData.photos && memoryData.photos.length > 0) {
        currentPhotos = [...memoryData.photos];
        photosSection.style.display = 'block';
        renderGallery(serverRoot);
      }

      // 3. Video player
      if (memoryData.video) {
        const isUrl = memoryData.video.startsWith('http');
        videoPlayer.src = isUrl ? memoryData.video : `${serverRoot}/uploads/${memoryData.video}`;
        videoSection.style.display = 'block';
      }

      // 4. Map Center
      if (memoryData.lat !== undefined && memoryData.lng !== undefined && !isNaN(memoryData.lat) && !isNaN(memoryData.lng)) {
        mapSection.style.display = 'block';
        setTimeout(() => {
          const leafMap = L.map('map').setView([memoryData.lat, memoryData.lng], 13);
          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap'
          }).addTo(leafMap);
          L.marker([memoryData.lat, memoryData.lng]).addTo(leafMap).bindPopup(memoryData.placeName).openPopup();
        }, 100);
      }

      // 5. Expenses table and chart
      if (memoryData.expenses && memoryData.expenses.length > 0) {
        expensesSection.style.display = 'block';
        renderExpenses(memoryData.expenses);
      }

      // Action Drawers
      document.getElementById('action-duplicate-btn').onclick = duplicateMemory;
      document.getElementById('action-template-btn').onclick = saveAsTemplate;
      document.getElementById('action-export-btn').onclick = exportMemoryJson;
      document.getElementById('action-share-btn').onclick = shareMemoryLink;

      // Trigger AI simulated summary / recommenders
      setTimeout(() => {
        document.getElementById('detail-ai-summary').textContent = `AI Highlight Summary: Plotted at ${memoryData.placeName} with overall safety rating ${ratings.safety}/5. Traveler experienced ${memoryData.mood} mood. Summary: beautiful category exploration, local spending total of $${memoryData.expenses ? memoryData.expenses.reduce((s, e) => s + e.cost, 0).toFixed(2) : '0.00'}.`;
        document.getElementById('detail-ai-recommends').textContent = `AI recommends visiting similar local ${memoryData.category} sights and dining at top-reviewed cuisines nearby in ${memoryData.city || 'Paris'}.`;
      }, 500);

    } catch (err) {
      console.error(err);
      alert('Failed to load memory details.');
      window.location.href = 'dashboard.html';
    }
  };

  // Helper toggle visual status button classes
  const toggleBtnActive = (btn, condition) => {
    if (condition) {
      btn.style.backgroundColor = 'var(--coral)';
      btn.style.color = 'var(--white)';
    } else {
      btn.style.backgroundColor = 'var(--sand)';
      btn.style.color = 'var(--text-dark)';
    }
  };

  // PUT updates toggle pins/favs/archives
  const toggleMemoryFlag = async (fieldName, buttonEl) => {
    try {
      const updatedVal = !memoryData[fieldName];
      memoryData[fieldName] = updatedVal;
      
      const payload = { [fieldName]: updatedVal };
      await API.put(`/memories/${memoryId}`, payload);
      toggleBtnActive(buttonEl, updatedVal);
    } catch(e) {
      alert('Failed to update status.');
    }
  };

  // Render gallery list
  const renderGallery = (serverRoot) => {
    galleryGrid.innerHTML = '';
    currentPhotos.forEach((photo, idx) => {
      const img = document.createElement('img');
      const isB64 = photo.startsWith('data:');
      const isUrl = photo.startsWith('http://') || photo.startsWith('https://');
      img.src = (isB64 || isUrl) ? photo : `${serverRoot}/uploads/${photo}`;
      img.className = 'gallery-item';
      img.alt = 'Memory Attachment';
      
      img.addEventListener('click', () => {
        currentPhotoIdx = idx;
        openLightbox();
      });

      galleryGrid.appendChild(img);
    });
  };

  // Photo Sort bindings
  document.getElementById('media-sort-asc').onclick = (e) => {
    e.preventDefault();
    currentPhotos.sort();
    document.getElementById('media-sort-asc').style.color = 'var(--coral)';
    document.getElementById('media-sort-desc').style.color = 'var(--text-light)';
    renderGallery(API.baseUrl.endsWith('/api') ? API.baseUrl.slice(0, -4) : API.baseUrl);
  };
  document.getElementById('media-sort-desc').onclick = (e) => {
    e.preventDefault();
    currentPhotos.sort().reverse();
    document.getElementById('media-sort-desc').style.color = 'var(--coral)';
    document.getElementById('media-sort-asc').style.color = 'var(--text-light)';
    renderGallery(API.baseUrl.endsWith('/api') ? API.baseUrl.slice(0, -4) : API.baseUrl);
  };

  // Render Expenses logs
  const renderExpenses = (expenses) => {
    expensesList.innerHTML = '';
    let total = 0;
    let totalSplit = 0;
    const catSums = { Food: 0, Travel: 0, Shopping: 0, Hotel: 0, Fuel: 0, Entertainment: 0, Miscellaneous: 0 };

    expenses.forEach(exp => {
      total += exp.cost;
      totalSplit += exp.costPerPerson || exp.cost;
      
      // Categorize sums
      const cat = exp.category || 'Miscellaneous';
      if (catSums[cat] !== undefined) {
        catSums[cat] += exp.cost;
      } else {
        catSums.Miscellaneous += exp.cost;
      }

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${exp.name}</td>
        <td>$${exp.cost.toFixed(2)}</td>
        <td>$${(exp.costPerPerson || exp.cost).toFixed(2)}</td>
        <td><span class="expense-category-badge exp-${exp.category ? exp.category.toLowerCase() : 'other'}">${exp.category || 'Misc'}</span></td>
      `;
      expensesList.appendChild(tr);
    });

    expensesTotalVal.textContent = `$${total.toFixed(2)}`;
    expensesSplitTotalVal.textContent = `$${totalSplit.toFixed(2)}`;

    // Draw Chart.js Category spend
    const ctx = document.getElementById('expense-chart').getContext('2d');
    new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: Object.keys(catSums),
        datasets: [{
          data: Object.values(catSums),
          backgroundColor: ['#ffeaa7', '#81ecec', '#a29bfe', '#fab1a0', '#ffe3e3', '#b2bec3', '#F0E4D3'],
          borderWidth: 2,
          borderColor: document.body.classList.contains('dark') ? '#172432' : '#ffffff'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        cutout: '60%'
      }
    });
  };

  // Lightbox actions
  const openLightbox = () => {
    const src = getPhotoSrc(currentPhotos[currentPhotoIdx]);
    lightboxImg.src = src;
    lightbox.classList.add('active');
    isZoomed = false;
    lightboxImg.style.transform = 'scale(1)';
  };

  const getPhotoSrc = (photo) => {
    if (photo.startsWith('data:') || photo.startsWith('http://') || photo.startsWith('https://')) return photo;
    const serverRoot = API.baseUrl.endsWith('/api') ? API.baseUrl.slice(0, -4) : API.baseUrl;
    return `${serverRoot}/uploads/${photo}`;
  };

  // Close Lightbox
  lightboxClose.addEventListener('click', () => {
    lightbox.classList.remove('active');
    clearInterval(slideshowInterval);
    slideshowPlayBtn.textContent = '▶️ Slideshow Mode';
  });

  lightboxPrev.onclick = () => {
    currentPhotoIdx = (currentPhotoIdx - 1 + currentPhotos.length) % currentPhotos.length;
    lightboxImg.src = getPhotoSrc(currentPhotos[currentPhotoIdx]);
  };
  lightboxNext.onclick = () => {
    currentPhotoIdx = (currentPhotoIdx + 1) % currentPhotos.length;
    lightboxImg.src = getPhotoSrc(currentPhotos[currentPhotoIdx]);
  };

  // Lightbox Zoom
  lightboxZoom.onclick = () => {
    isZoomed = !isZoomed;
    lightboxImg.style.transform = isZoomed ? 'scale(1.5)' : 'scale(1)';
    lightboxZoom.textContent = isZoomed ? '🔍 Zoom Out' : '🔍 Zoom In';
  };

  // Lightbox download
  lightboxDownload.onclick = () => {
    const src = getPhotoSrc(currentPhotos[currentPhotoIdx]);
    const a = document.createElement('a');
    a.href = src;
    a.download = `media-${Date.now()}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Slideshow play button
  slideshowPlayBtn.addEventListener('click', () => {
    if (slideshowInterval) {
      // Pause
      clearInterval(slideshowInterval);
      slideshowInterval = null;
      slideshowPlayBtn.textContent = '▶️ Slideshow Mode';
    } else {
      // Play
      if (currentPhotos.length === 0) return;
      openLightbox();
      slideshowPlayBtn.textContent = '⏸️ Pause Slideshow';
      slideshowInterval = setInterval(() => {
        currentPhotoIdx = (currentPhotoIdx + 1) % currentPhotos.length;
        lightboxImg.src = getPhotoSrc(currentPhotos[currentPhotoIdx]);
      }, 2500);
    }
  });

  // Action: Duplicate
  async function duplicateMemory() {
    try {
      showSpinner();
      await API.post(`/memories/${memoryId}/duplicate`);
      hideSpinner();
      alert('Memory duplicated successfully!');
      window.location.href = 'dashboard.html';
    } catch(e) {
      hideSpinner();
      alert('Failed to duplicate memory.');
    }
  }

  // Action: Save Template
  async function saveAsTemplate() {
    try {
      showSpinner();
      await API.post(`/memories/${memoryId}/clone-template`);
      hideSpinner();
      alert('Cloned memory layout as template successfully!');
      window.location.href = 'dashboard.html';
    } catch(e) {
      hideSpinner();
      alert('Failed to save template.');
    }
  }

  // Action: Export JSON
  function exportMemoryJson() {
    if (!memoryData) return;
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(memoryData, null, 2));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = `memory-${memoryId}-export.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // Action: Share Public URL
  function shareMemoryLink() {
    const mockUrl = `${window.location.origin}/share-memory.html?id=${memoryId}`;
    navigator.clipboard.writeText(mockUrl);
    alert(`Public sharing URL copied to clipboard:\n${mockUrl}`);
  }

  // Delete Memory action
  deleteBtn.addEventListener('click', async () => {
    const confirmation = confirm('Are you sure you want to delete this memory log permanently?');
    if (!confirmation) return;

    try {
      await API.delete(`/memories/${memoryId}`);
      if (memoryData.trip) {
        window.location.href = `trip-detail.html?id=${memoryData.trip}`;
      } else {
        window.location.href = 'dashboard.html';
      }
    } catch (err) {
      console.error(err);
      alert('Failed to delete memory.');
    }
  });

  loadMemoryDetails();
});
