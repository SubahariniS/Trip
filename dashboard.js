document.addEventListener('DOMContentLoaded', () => {
  const timelineViewBtn = document.getElementById('timeline-view-btn');
  const calendarViewBtn = document.getElementById('calendar-view-btn');
  const mapViewBtn = document.getElementById('map-view-btn');
  
  const timelineContainer = document.getElementById('timeline-container');
  const calendarContainer = document.getElementById('calendar-container');
  const mapContainer = document.getElementById('map-container');

  // Filter Elements
  const searchInput = document.getElementById('search-input');
  const moodFilter = document.getElementById('mood-filter');
  const categoryFilter = document.getElementById('category-filter');
  const companionFilter = document.getElementById('companion-filter');
  const ratingFilter = document.getElementById('rating-filter');
  const resetBtn = document.getElementById('reset-filters-btn');
  const randomMemoryBtn = document.getElementById('random-memory-btn');
  
  const memoriesTimeline = document.getElementById('memories-timeline');
  const emptyState = document.getElementById('empty-dashboard-state');

  // Group By buttons
  const groupNoneBtn = document.getElementById('group-none-btn');
  const groupYearBtn = document.getElementById('group-year-btn');
  const groupMonthBtn = document.getElementById('group-month-btn');

  // Notification components
  const notifBellBtn = document.getElementById('notif-bell-btn');
  const notifCount = document.getElementById('notif-count');
  const notifDropdown = document.getElementById('notif-dropdown');

  // Polaroid Modal components
  const polaroidModal = document.getElementById('polaroid-modal');
  const polaroidClose = document.getElementById('polaroid-close-btn');
  const polaroidContainer = document.getElementById('polaroid-container');
  const polaroidImage = document.getElementById('polaroid-image');
  const polaroidCaption = document.getElementById('polaroid-caption');

  // Calendar State
  let currentCalDate = new Date();
  const calMonthYearLabel = document.getElementById('cal-month-year');
  const calGridCells = document.getElementById('calendar-grid-cells');
  const calPrevBtn = document.getElementById('cal-prev-btn');
  const calNextBtn = document.getElementById('cal-next-btn');

  let leafletMap;
  let allMemories = []; 
  let filteredMemories = [];
  let currentGroupMode = 'none'; // 'none', 'year', 'month'

  const formatDate = (dateStr) => {
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateStr).toLocaleDateString(undefined, options);
  };

  // View Swappings
  const hideAllViews = () => {
    timelineContainer.style.display = 'none';
    calendarContainer.style.display = 'none';
    mapContainer.style.display = 'none';
    
    timelineViewBtn.classList.remove('active');
    calendarViewBtn.classList.remove('active');
    mapViewBtn.classList.remove('active');
  };

  timelineViewBtn.addEventListener('click', () => {
    hideAllViews();
    timelineContainer.style.display = 'block';
    timelineViewBtn.classList.add('active');
  });

  calendarViewBtn.addEventListener('click', () => {
    hideAllViews();
    calendarContainer.style.display = 'block';
    calendarViewBtn.classList.add('active');
    renderCalendar();
  });

  mapViewBtn.addEventListener('click', () => {
    hideAllViews();
    mapContainer.style.display = 'block';
    mapViewBtn.classList.add('active');
    setTimeout(() => {
      if (leafletMap) leafletMap.invalidateSize();
    }, 150);
  });

  // Group By Swappings
  const setGroupMode = (mode) => {
    currentGroupMode = mode;
    [groupNoneBtn, groupYearBtn, groupMonthBtn].forEach(btn => btn.classList.remove('active'));
    if (mode === 'none') groupNoneBtn.classList.add('active');
    if (mode === 'year') groupYearBtn.classList.add('active');
    if (mode === 'month') groupMonthBtn.classList.add('active');
    renderTimeline(filteredMemories);
  };

  groupNoneBtn.addEventListener('click', () => setGroupMode('none'));
  groupYearBtn.addEventListener('click', () => setGroupMode('year'));
  groupMonthBtn.addEventListener('click', () => setGroupMode('month'));

  // Notification bell toggle
  if (notifBellBtn) {
    notifBellBtn.addEventListener('click', (e) => {
      e.preventDefault();
      notifDropdown.classList.toggle('active');
    });
  }
  document.addEventListener('click', (e) => {
    if (notifBellBtn && !notifBellBtn.contains(e.target) && !notifDropdown.contains(e.target)) {
      notifDropdown.classList.remove('active');
    }
  });

  // Initialize Dashboard
  const initDashboard = async () => {
    try {
      allMemories = await API.get('/memories?archived=false');
      filteredMemories = [...allMemories];
      
      // Load extra dropdown values
      populateCompanionsFilter(allMemories);
      
      // Render components
      checkAnniversaryAlerts(allMemories);
      renderTimeCapsules(allMemories);
      renderTimeline(filteredMemories);
      updateMapPinsAndRoutes(filteredMemories);
      loadAchievementsAndNotifications();
    } catch (err) {
      console.error(err);
      alert('Failed to initialize dashboard elements.');
    }
  };

  // Populate dynamic companions
  const populateCompanionsFilter = (memories) => {
    const companionsSet = new Set();
    memories.forEach(m => {
      if (m.companions) {
        m.companions.forEach(c => companionsSet.add(c));
      }
    });
    companionFilter.innerHTML = '<option value="">All Companions 👥</option>';
    companionsSet.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      companionFilter.appendChild(opt);
    });
  };

  // Load badges and notification center logs
  const loadAchievementsAndNotifications = async () => {
    try {
      const stats = await API.get('/stats');
      const board = document.getElementById('badges-board-grid');
      
      if (stats.badges && board) {
        board.innerHTML = '';
        stats.badges.forEach(badge => {
          const card = document.createElement('div');
          card.className = `badge-card ${badge.unlocked ? 'unlocked' : 'locked'}`;
          card.innerHTML = `
            <div class="badge-icon">${badge.icon}</div>
            <div>
              <h4 class="badge-title" style="margin:0; font-size:1.05rem;">${badge.title}</h4>
              <p class="badge-desc" style="margin:0.2rem 0; font-size:0.75rem;">${badge.description}</p>
              <span class="badge-status">${badge.unlocked ? 'Unlocked' : 'Locked'}</span>
            </div>
          `;
          board.innerHTML += card.outerHTML;
        });
      }

      // Populate notifications list
      const notifications = await API.get('/notifications');
      if (notifDropdown) {
        notifDropdown.innerHTML = '<h4 style="margin-bottom:0.5rem; border-bottom:1px solid var(--light-gray); padding-bottom:0.25rem;">Alerts & Reminders</h4>';
        const unread = notifications.filter(n => !n.read);
        if (unread.length > 0) {
          notifCount.textContent = unread.length;
          notifCount.style.display = 'inline-block';
        } else {
          notifCount.style.display = 'none';
        }

        if (notifications.length === 0) {
          notifDropdown.innerHTML += '<p style="color:var(--text-light); font-size:0.8rem; text-align:center; padding:1rem 0;">No new alerts.</p>';
        } else {
          notifications.slice(0, 5).forEach(n => {
            const item = document.createElement('div');
            item.className = 'notif-item';
            item.innerHTML = `
              <div class="notif-title">${n.title}</div>
              <div style="color:var(--text-light); margin-bottom:0.2rem;">${n.text}</div>
              <div class="notif-time">${formatDate(n.time)}</div>
            `;
            notifDropdown.appendChild(item);
          });
        }
      }
    } catch(e) {
      console.warn("Unable to fetch stats/notifications details", e);
    }
  };

  // Anniversary reminders
  const checkAnniversaryAlerts = (memories) => {
    const today = new Date();
    const tMonth = today.getMonth();
    const tDate = today.getDate();
    const matching = memories.find(m => {
      if (!m.dateVisited) return false;
      const d = new Date(m.dateVisited);
      return d.getMonth() === tMonth && d.getDate() === tDate;
    });

    const banner = document.getElementById('anniversary-banner');
    if (matching && banner) {
      const bannerText = document.getElementById('anniversary-text');
      const yearDiff = today.getFullYear() - new Date(matching.dateVisited).getFullYear();
      bannerText.innerHTML = `On this day ${yearDiff > 0 ? yearDiff + ' year(s) ago' : 'recently'}, you logged your adventure at <strong>${matching.placeName}</strong>. <a href="memory-detail.html?id=${matching._id}" style="color:var(--coral); font-weight:700; text-decoration:underline;">Relive it here &rarr;</a>`;
      banner.style.display = 'flex';
    } else if (banner) {
      banner.style.display = 'none';
    }
  };

  // Time capsules render
  const renderTimeCapsules = (memories) => {
    const shelf = document.getElementById('capsules-shelf');
    const grid = document.getElementById('capsules-grid');
    if (!shelf || !grid) return;

    const now = new Date();
    const capsules = memories.filter(m => m.timeCapsuleUnlockDate);

    if (capsules.length === 0) {
      shelf.style.display = 'none';
      return;
    }

    shelf.style.display = 'block';
    grid.innerHTML = '';

    capsules.forEach(cap => {
      const unlockDate = new Date(cap.timeCapsuleUnlockDate);
      const isUnlocked = unlockDate <= now;
      const card = document.createElement('div');
      card.className = 'card';
      card.style.opacity = isUnlocked ? '1' : '0.8';

      let statusHtml = '';
      if (isUnlocked) {
        statusHtml = `<span class="capsule-badge unlocked">🔓 Unlocked</span>`;
        card.style.cursor = 'pointer';
        card.addEventListener('click', () => {
          window.location.href = `memory-detail.html?id=${cap._id}`;
        });
      } else {
        const diffMs = unlockDate - now;
        const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        statusHtml = `<span class="capsule-badge">🔒 Locks: ${diffDays} Days left</span>`;
      }

      card.innerHTML = `
        <div class="card-img" style="background-color: var(--navy); color: white; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:0.5rem; height: 140px;">
          <span style="font-size: 3rem;">📦</span>
          ${statusHtml}
        </div>
        <div class="card-body">
          <h3 class="card-title" style="font-size: 1.15rem; margin-bottom: 0.2rem;">Time Capsule: ${isUnlocked ? cap.placeName : 'Secret Destination'}</h3>
          <p class="card-text" style="font-size:0.8rem; margin:0;">Unlock anniversary date: ${new Date(cap.timeCapsuleUnlockDate).toLocaleDateString()}</p>
        </div>
      `;
      grid.appendChild(card);
    });
  };

  // Fetch filtered data based on inputs
  const fetchFilteredData = async () => {
    const search = searchInput.value.trim();
    const mood = moodFilter.value;
    const category = categoryFilter.value;
    const companion = companionFilter.value;
    const minRating = ratingFilter.value;

    let query = '?';
    if (search) query += `search=${encodeURIComponent(search)}&`;
    if (mood) query += `mood=${encodeURIComponent(mood)}&`;
    if (category) query += `category=${encodeURIComponent(category)}&`;
    if (companion) query += `companion=${encodeURIComponent(companion)}&`;
    if (minRating) query += `minRating=${encodeURIComponent(minRating)}&`;

    try {
      filteredMemories = await API.get(`/memories${query}`);
      renderTimeline(filteredMemories);
      updateMapPinsAndRoutes(filteredMemories);
      if (calendarContainer.style.display === 'block') {
        renderCalendar();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Render timeline cards (grouping support)
  const renderTimeline = (memories) => {
    memoriesTimeline.innerHTML = '';
    
    if (memories.length === 0) {
      memoriesTimeline.style.display = 'none';
      emptyState.style.display = 'block';
      return;
    }

    memoriesTimeline.style.display = 'grid';
    emptyState.style.display = 'none';
    const serverRoot = API.baseUrl.endsWith('/api') ? API.baseUrl.slice(0, -4) : API.baseUrl;

    if (currentGroupMode === 'none') {
      // standard view
      memories.forEach(mem => {
        memoriesTimeline.appendChild(createMemoryCard(mem, serverRoot));
      });
    } else {
      // Group cards
      const groups = {};
      memories.forEach(mem => {
        let key = 'Other';
        if (mem.dateVisited) {
          const date = new Date(mem.dateVisited);
          key = currentGroupMode === 'year' 
            ? date.getFullYear().toString()
            : date.toLocaleDateString(undefined, { year: 'numeric', month: 'long' });
        }
        if (!groups[key]) groups[key] = [];
        groups[key].push(mem);
      });

      // Render groups with titles
      Object.keys(groups).sort((a,b) => b.localeCompare(a)).forEach(gTitle => {
        const titleEl = document.createElement('h3');
        titleEl.style.cssText = 'grid-column: 1 / -1; margin-top: 1.5rem; border-bottom: 2px solid var(--light-gray); padding-bottom: 0.5rem;';
        titleEl.textContent = gTitle;
        memoriesTimeline.appendChild(titleEl);

        groups[gTitle].forEach(mem => {
          memoriesTimeline.appendChild(createMemoryCard(mem, serverRoot));
        });
      });
    }
  };

  // Create card element utility
  const createMemoryCard = (mem, serverRoot) => {
    const card = document.createElement('div');
    card.className = 'card';
    card.style.cursor = 'pointer';
    
    // Pinned tag
    let pinBadge = mem.isPinned ? `<span style="position:absolute; top: 10px; left: 10px; background: #e74c3c; color: white; padding: 0.2rem 0.5rem; border-radius: 6px; font-size: 0.7rem; font-weight: 700; z-index: 10;">📌 Pinned</span>` : '';
    let favBadge = mem.isFavorite ? `<span style="position:absolute; top: 10px; right: 10px; font-size: 1.3rem; z-index: 10;">❤️</span>` : '';

    card.addEventListener('click', () => {
      window.location.href = `memory-detail.html?id=${mem._id}`;
    });

    let imgHtml = '';
    if (mem.photos && mem.photos.length > 0) {
      const isB64 = mem.photos[0].startsWith('data:image');
      imgHtml = `<img src="${isB64 ? mem.photos[0] : serverRoot + '/uploads/' + mem.photos[0]}" alt="${mem.placeName}" class="card-img">`;
    } else {
      imgHtml = `<div class="card-img" style="background-color: var(--sand); font-size: 4rem; display:flex; align-items:center; justify-content:center;">${mem.mood || '😊'}</div>`;
    }

    const totalExpense = mem.expenses ? mem.expenses.reduce((sum, exp) => sum + exp.cost, 0) : 0;
    const expenseLabel = totalExpense > 0 ? `💰 $${totalExpense.toFixed(2)}` : '';

    let weatherLabel = '';
    if (mem.weather && mem.weather.temp !== null) {
      weatherLabel = `<span class="weather-badge" style="font-size: 0.8rem; padding: 0.2rem 0.5rem; margin-left: auto;">${mem.weather.temp}°C ${mem.weather.condition || ''}</span>`;
    }

    const tagsHtml = (mem.tags || []).map(t => `<span class="tag-badge">${t}</span>`).join('');
    const companionsHtml = (mem.companions || []).map(c => `<span class="tag-badge" style="background-color:var(--sand); color:var(--text-dark);">${c}</span>`).join('');

    card.innerHTML = `
      <div style="position: relative; width: 100%;">
        ${pinBadge}
        ${favBadge}
        ${imgHtml}
      </div>
      <div class="card-body">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.5rem;">
          <h3 class="card-title" style="margin: 0; font-size: 1.25rem;">${mem.placeName}</h3>
          <span style="font-size: 1.5rem;">${mem.mood || '😊'}</span>
        </div>
        <div class="card-meta">
          <span>📅 ${formatDate(mem.dateVisited)}</span>
          <span style="background-color:var(--light-gray); padding: 0.1rem 0.4rem; border-radius: 4px; font-weight:600; font-size:0.75rem;">${mem.category || 'Travel'}</span>
          ${weatherLabel}
        </div>
        <p class="card-text">${mem.notes || 'No description added yet.'}</p>
        <div style="margin-bottom: 1rem; display: flex; flex-wrap: wrap; gap: 0.25rem;">
          ${tagsHtml}
          ${companionsHtml}
        </div>
        <div class="card-footer" style="padding-top: 0.75rem;">
          <span style="font-weight: 600; font-size: 0.9rem; color: var(--coral);">${expenseLabel}</span>
          <span style="font-size: 0.85rem; color: var(--text-light);">Relive Details &rarr;</span>
        </div>
      </div>
    `;
    return card;
  };

  // Render Calendar Grid cells
  const renderCalendar = () => {
    calGridCells.innerHTML = '';
    const year = currentCalDate.getFullYear();
    const month = currentCalDate.getMonth();

    // Set header month label
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    calMonthYearLabel.textContent = `${monthNames[month]} ${year}`;

    // Fill day labels
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    days.forEach(d => {
      const lbl = document.createElement('div');
      lbl.className = 'calendar-day-name';
      lbl.textContent = d;
      calGridCells.appendChild(lbl);
    });

    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    // Fill empty offset boxes
    for (let i = 0; i < firstDayIndex; i++) {
      const empty = document.createElement('div');
      empty.className = 'calendar-day-cell';
      empty.style.visibility = 'hidden';
      calGridCells.appendChild(empty);
    }

    // Fill days of the month
    for (let day = 1; day <= totalDays; day++) {
      const cell = document.createElement('div');
      cell.className = 'calendar-day-cell';
      cell.textContent = day;

      // Check if this date has any memories in filtered list
      const formattedDateStr = `${year}-${String(month+1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dayMemories = filteredMemories.filter(m => m.dateVisited && m.dateVisited.startsWith(formattedDateStr));

      if (dayMemories.length > 0) {
        cell.classList.add('has-memory');
        cell.innerHTML = `${day} <span class="calendar-day-badge">📸 ${dayMemories.length}</span>`;
        cell.addEventListener('click', () => {
          // Open the first memory of this date directly
          window.location.href = `memory-detail.html?id=${dayMemories[0]._id}`;
        });
      } else {
        cell.addEventListener('click', () => {
          alert(`No memories logged on ${formattedDateStr}. Go to Trips to create a memory!`);
        });
      }
      calGridCells.appendChild(cell);
    }
  };

  calPrevBtn.addEventListener('click', () => {
    currentCalDate.setMonth(currentCalDate.getMonth() - 1);
    renderCalendar();
  });
  calNextBtn.addEventListener('click', () => {
    currentCalDate.setMonth(currentCalDate.getMonth() + 1);
    renderCalendar();
  });

  // Plot pins & draw routes on Map
  const updateMapPinsAndRoutes = (memories) => {
    if (!leafletMap) {
      leafletMap = L.map('map').setView([20, 0], 2);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap'
      }).addTo(leafletMap);
    } else {
      // Clear markers & polylines
      leafletMap.eachLayer((layer) => {
        if (layer instanceof L.Marker || layer instanceof L.Polyline) {
          leafletMap.removeLayer(layer);
        }
      });
    }

    const markers = [];
    // Sort memories chronologically to draw route lines
    const sortedMems = [...memories]
      .filter(m => m.lat !== undefined && m.lng !== undefined && !isNaN(m.lat) && !isNaN(m.lng))
      .sort((a,b) => new Date(a.dateVisited) - new Date(b.dateVisited));

    sortedMems.forEach(mem => {
      const marker = L.marker([mem.lat, mem.lng]).addTo(leafletMap);
      marker.bindPopup(`
        <div style="font-family: var(--font-body); padding: 0.25rem;">
          <h4 style="margin: 0; font-size: 1rem;">${mem.placeName} ${mem.mood}</h4>
          <p style="margin: 0.2rem 0; font-size: 0.8rem; color: #666;">📅 ${formatDate(mem.dateVisited)}</p>
          <a href="memory-detail.html?id=${mem._id}" style="color: var(--coral); font-weight: 600; font-size: 0.85rem;">Relive details &rarr;</a>
        </div>
      `);
      markers.push([mem.lat, mem.lng]);
    });

    // Draw route lines connecting markers
    if (markers.length > 1) {
      L.polyline(markers, { color: 'var(--coral)', weight: 3, dashArray: '5, 5', opacity: 0.8 }).addTo(leafletMap);
    }

    // Auto-fit bounds
    if (markers.length > 0) {
      leafletMap.fitBounds(markers, { padding: [50, 50] });
    }

    // Calculate map metrics values
    let routeDistance = 0;
    const countries = new Set();
    for (let i = 0; i < sortedMems.length; i++) {
      if (sortedMems[i].country) countries.add(sortedMems[i].country);
      if (i > 0) {
        const lat1 = sortedMems[i-1].lat;
        const lng1 = sortedMems[i-1].lng;
        const lat2 = sortedMems[i].lat;
        const lng2 = sortedMems[i].lng;
        
        // Approximate Haversine calculation
        const d = Math.sqrt(Math.pow(lat1 - lat2, 2) + Math.pow(lng1 - lng2, 2)) * 111;
        routeDistance += d;
      }
    }
    
    document.getElementById('route-dist-val').textContent = `${Math.round(routeDistance)} km`;
    document.getElementById('route-countries-val').textContent = countries.size;
  };

  // Advanced Search listener events
  let debounceTimeout;
  searchInput.addEventListener('input', () => {
    clearTimeout(debounceTimeout);
    debounceTimeout = setTimeout(fetchFilteredData, 300);
  });

  moodFilter.addEventListener('change', fetchFilteredData);
  categoryFilter.addEventListener('change', fetchFilteredData);
  companionFilter.addEventListener('change', fetchFilteredData);
  ratingFilter.addEventListener('change', fetchFilteredData);

  // Reset Filters
  resetBtn.addEventListener('click', () => {
    searchInput.value = '';
    moodFilter.value = '';
    categoryFilter.value = '';
    companionFilter.value = '';
    ratingFilter.value = '';
    filteredMemories = [...allMemories];
    renderTimeline(allMemories);
    updateMapPinsAndRoutes(allMemories);
    if (calendarContainer.style.display === 'block') {
      renderCalendar();
    }
  });

  // Random Memory Shake-to-Relive Modal triggers
  if (randomMemoryBtn) {
    randomMemoryBtn.addEventListener('click', () => {
      if (allMemories.length === 0) {
        alert("You haven't logged any memories yet!");
        return;
      }
      const randomMem = allMemories[Math.floor(Math.random() * allMemories.length)];
      
      const serverRoot = API.baseUrl.endsWith('/api') ? API.baseUrl.slice(0, -4) : API.baseUrl;
      if (randomMem.photos && randomMem.photos.length > 0) {
        const isB64 = randomMem.photos[0].startsWith('data:image');
        polaroidImage.src = isB64 ? randomMem.photos[0] : `${serverRoot}/uploads/${randomMem.photos[0]}`;
      } else {
        // Fallback default image or gradient
        polaroidImage.src = `https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800`;
      }
      polaroidCaption.textContent = `${randomMem.placeName} (${new Date(randomMem.dateVisited).getFullYear()})`;
      
      // Click Polaroid to navigate
      polaroidContainer.onclick = () => {
        window.location.href = `memory-detail.html?id=${randomMem._id}`;
      };

      polaroidModal.classList.add('active');
    });
  }

  if (polaroidClose) {
    polaroidClose.addEventListener('click', () => polaroidModal.classList.remove('active'));
  }

  initDashboard();
});
