document.addEventListener('DOMContentLoaded', () => {
  const isTripDetail = window.location.pathname.endsWith('trip-detail.html');

  // Format dates elegantly
  const formatDate = (dateStr) => {
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateStr).toLocaleDateString(undefined, options);
  };

  if (isTripDetail) {
    // ==========================================
    // TRIP DETAILS PAGE LOGIC
    // ==========================================
    const urlParams = new URLSearchParams(window.location.search);
    const tripId = urlParams.get('id');

    if (!tripId) {
      window.location.href = 'trips.html';
      return;
    }

    const tripTitleEl = document.getElementById('trip-title');
    const tripDatesEl = document.getElementById('trip-dates');
    const tripHeaderBg = document.getElementById('trip-header-bg');
    const addMemoryLink = document.getElementById('add-memory-link');
    const emptyAddMemoryLink = document.getElementById('empty-add-memory-link');
    const memoriesContainer = document.getElementById('memories-container');
    const emptyState = document.getElementById('empty-memories-state');

    // Prepopulate links
    const newMemoryUrl = `memory-new.html?tripId=${tripId}`;
    if (addMemoryLink) addMemoryLink.href = newMemoryUrl;
    if (emptyAddMemoryLink) emptyAddMemoryLink.href = newMemoryUrl;

    const loadTripDetails = async () => {
      try {
        const trip = await API.get(`/trips/${tripId}`);
        tripTitleEl.textContent = trip.title;
        tripDatesEl.textContent = `${formatDate(trip.startDate)} – ${formatDate(trip.endDate)}`;

        const serverRoot = API.baseUrl.endsWith('/api') ? API.baseUrl.slice(0, -4) : API.baseUrl;
        if (trip.coverPhoto) {
          const coverSrc = (trip.coverPhoto.startsWith('data:') || trip.coverPhoto.startsWith('http'))
            ? trip.coverPhoto
            : `${serverRoot}/uploads/${trip.coverPhoto}`;
          tripHeaderBg.style.backgroundImage = `url('${coverSrc}')`;
        }

        // Render photo gallery
        const gallerySection = document.getElementById('trip-gallery-section');
        const galleryGridEl = document.getElementById('trip-gallery-grid');
        if (trip.photos && trip.photos.length > 0) {
          gallerySection.style.display = 'block';
          galleryGridEl.innerHTML = trip.photos.map(p => {
            const src = (p.startsWith('data:') || p.startsWith('http')) ? p : `${serverRoot}/uploads/${p}`;
            return `<img src="${src}" alt="Trip photo" class="upload-preview-item" style="width:100%; height:140px; object-fit:cover; border-radius: 8px;">`;
          }).join('');
        } else {
          gallerySection.style.display = 'none';
        }

        // Fetch associated memories
        const memories = await API.get(`/memories?trip=${tripId}`);
        renderMemories(memories);
      } catch (err) {
        console.error(err);
        alert('Failed to load trip details.');
        window.location.href = 'trips.html';
      }
    };

    const renderMemories = (memories) => {
      memoriesContainer.innerHTML = '';
      if (memories.length === 0) {
        memoriesContainer.style.display = 'none';
        emptyState.style.display = 'block';
        return;
      }

      memoriesContainer.style.display = 'grid';
      emptyState.style.display = 'none';

      const serverRoot = API.baseUrl.endsWith('/api') ? API.baseUrl.slice(0, -4) : API.baseUrl;

      memories.forEach(mem => {
        const card = document.createElement('div');
        card.className = 'card';
        card.style.cursor = 'pointer';
        card.addEventListener('click', () => {
          window.location.href = `memory-detail.html?id=${mem._id}`;
        });

        // Determine cover media
        let imgHtml = '';
        if (mem.photos && mem.photos.length > 0) {
          imgHtml = `<img src="${serverRoot}/uploads/${mem.photos[0]}" alt="${mem.placeName}" class="card-img">`;
        } else {
          imgHtml = `<div class="card-img" style="background-color: var(--sand); font-size: 4rem; display:flex; align-items:center; justify-content:center;">${mem.mood || '😊'}</div>`;
        }

        // Total expenses cost
        const totalExpense = mem.expenses ? mem.expenses.reduce((sum, exp) => sum + exp.cost, 0) : 0;
        const expenseLabel = totalExpense > 0 ? `💰 $${totalExpense.toFixed(2)}` : '';

        // Weather Badge
        let weatherLabel = '';
        if (mem.weather && mem.weather.temp !== null) {
          weatherLabel = `<span class="weather-badge" style="font-size: 0.8rem; padding: 0.2rem 0.5rem; margin-left: auto;">${mem.weather.temp}°C ${mem.weather.condition || ''}</span>`;
        }

        // Tags List HTML
        const tagsHtml = mem.tags.map(t => `<span class="tag-badge">${t}</span>`).join('');

        card.innerHTML = `
          ${imgHtml}
          <div class="card-body">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.5rem;">
              <h3 class="card-title" style="margin: 0; font-size: 1.25rem;">${mem.placeName}</h3>
              <span style="font-size: 1.5rem;">${mem.mood || '😊'}</span>
            </div>
            <div class="card-meta">
              <span>📅 ${formatDate(mem.dateVisited)}</span>
              ${weatherLabel}
            </div>
            <p class="card-text">${mem.notes || 'No description added yet.'}</p>
            <div style="margin-bottom: 1rem; display: flex; flex-wrap: wrap; gap: 0.25rem;">
              ${tagsHtml}
            </div>
            <div class="card-footer" style="padding-top: 0.75rem;">
              <span style="font-weight: 600; font-size: 0.9rem; color: var(--coral);">${expenseLabel}</span>
              <span style="font-size: 0.85rem; color: var(--text-light);">View Details &rarr;</span>
            </div>
          </div>
        `;

        memoriesContainer.appendChild(card);
      });
    };

    loadTripDetails();

  } else {
    // ==========================================
    // TRIPS GRID/OVERVIEW LOGIC
    // ==========================================
    const tripsContainer = document.getElementById('trips-container');
    const emptyState = document.getElementById('empty-trips-state');

    // Modals
    const addModal = document.getElementById('add-trip-modal');
    const editModal = document.getElementById('edit-trip-modal');

    // Buttons
    const newTripBtn = document.getElementById('new-trip-btn');
    const emptyNewTripBtn = document.getElementById('empty-new-trip-btn');
    const addCloseBtn = document.getElementById('add-modal-close');
    const editCloseBtn = document.getElementById('edit-modal-close');

    // Forms
    const addForm = document.getElementById('add-trip-form');
    const editForm = document.getElementById('edit-trip-form');

    const loadTrips = async () => {
      try {
        const trips = await API.get('/trips');
        renderTrips(trips);
      } catch (err) {
        console.error(err);
        alert('Failed to load trips.');
      }
    };

    const renderTrips = (trips) => {
      tripsContainer.innerHTML = '';
      
      if (trips.length === 0) {
        tripsContainer.style.display = 'none';
        emptyState.style.display = 'block';
        return;
      }

      tripsContainer.style.display = 'grid';
      emptyState.style.display = 'none';

      const serverRoot = API.baseUrl.endsWith('/api') ? API.baseUrl.slice(0, -4) : API.baseUrl;

      trips.forEach(trip => {
        const card = document.createElement('div');
        card.className = 'card';
        card.style.cursor = 'pointer';
        
        card.addEventListener('click', () => {
          window.location.href = `trip-detail.html?id=${trip._id}`;
        });

        let coverHtml = '';
        if (trip.coverPhoto) {
          const coverSrc = (trip.coverPhoto.startsWith('data:') || trip.coverPhoto.startsWith('http'))
            ? trip.coverPhoto
            : `${serverRoot}/uploads/${trip.coverPhoto}`;
          coverHtml = `<img src="${coverSrc}" alt="${trip.title}" class="card-img">`;
        } else {
          coverHtml = `<div class="card-img" style="background-color: var(--sand); display:flex; align-items:center; justify-content:center; font-size: 3rem;">✈️</div>`;
        }

        card.innerHTML = `
          ${coverHtml}
          <div class="card-body">
            <h3 class="card-title">${trip.title}</h3>
            <div class="card-meta">
              📅 <span>${formatDate(trip.startDate)} – ${formatDate(trip.endDate)}</span>
            </div>
            <p class="card-text">Explore memories recorded during this travel duration.</p>
            <div class="card-footer" style="padding-top: 1rem; border-top: 1px solid var(--light-gray);">
              <button class="btn btn-secondary edit-btn" style="padding: 0.4rem 0.8rem; font-size: 0.85rem;" data-id="${trip._id}">✏️ Edit</button>
              <button class="btn btn-danger delete-btn" style="padding: 0.4rem 0.8rem; font-size: 0.85rem;" data-id="${trip._id}">🗑️ Delete</button>
            </div>
          </div>
        `;

        const editBtn = card.querySelector('.edit-btn');
        const deleteBtn = card.querySelector('.delete-btn');

        editBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openEditModal(trip);
        });

        deleteBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          handleDeleteTrip(trip._id, trip.title);
        });

        tripsContainer.appendChild(card);
      });
    };

    const toggleModal = (modal, show) => {
      if (show) {
        modal.classList.add('active');
      } else {
        modal.classList.remove('active');
      }
    };

    if (newTripBtn) newTripBtn.addEventListener('click', () => toggleModal(addModal, true));
    if (emptyNewTripBtn) emptyNewTripBtn.addEventListener('click', () => toggleModal(addModal, true));
    if (addCloseBtn) addCloseBtn.addEventListener('click', () => toggleModal(addModal, false));
    if (editCloseBtn) editCloseBtn.addEventListener('click', () => toggleModal(editModal, false));

    if (addForm) {
      addForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const title = document.getElementById('trip-title').value.trim();
        const startDate = document.getElementById('trip-start-date').value;
        const endDate = document.getElementById('trip-end-date').value;
        const coverFile = document.getElementById('trip-cover').files[0];
        const galleryFiles = document.getElementById('trip-photos').files;

        if (new Date(startDate) > new Date(endDate)) {
          alert('Start date cannot be after end date.');
          return;
        }

        const formData = new FormData();
        formData.append('title', title);
        formData.append('startDate', startDate);
        formData.append('endDate', endDate);
        if (coverFile) {
          formData.append('coverPhoto', coverFile);
        }
        for (const file of galleryFiles) {
          formData.append('photos', file);
        }

        try {
          await API.post('/trips', formData);
          addForm.reset();
          toggleModal(addModal, false);
          loadTrips();
        } catch (err) {
          console.error(err);
          alert(err.message || 'Failed to save trip.');
        }
      });
    }

    const openEditModal = (trip) => {
      document.getElementById('edit-trip-id').value = trip._id;
      document.getElementById('edit-trip-title').value = trip.title;
      document.getElementById('edit-trip-start-date').value = trip.startDate.substring(0, 10);
      document.getElementById('edit-trip-end-date').value = trip.endDate.substring(0, 10);
      toggleModal(editModal, true);
    };

    if (editForm) {
      editForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const id = document.getElementById('edit-trip-id').value;
        const title = document.getElementById('edit-trip-title').value.trim();
        const startDate = document.getElementById('edit-trip-start-date').value;
        const endDate = document.getElementById('edit-trip-end-date').value;
        const coverFile = document.getElementById('edit-trip-cover').files[0];
        const galleryFiles = document.getElementById('edit-trip-photos').files;

        if (new Date(startDate) > new Date(endDate)) {
          alert('Start date cannot be after end date.');
          return;
        }

        const formData = new FormData();
        formData.append('title', title);
        formData.append('startDate', startDate);
        formData.append('endDate', endDate);
        if (coverFile) {
          formData.append('coverPhoto', coverFile);
        }
        for (const file of galleryFiles) {
          formData.append('photos', file);
        }

        try {
          await API.put(`/trips/${id}`, formData);
          editForm.reset();
          toggleModal(editModal, false);
          loadTrips();
        } catch (err) {
          console.error(err);
          alert(err.message || 'Failed to edit trip.');
        }
      });
    }

    const handleDeleteTrip = async (id, title) => {
      const confirmation = confirm(`Are you sure you want to delete "${title}"? This will permanently delete all memories inside this trip!`);
      if (!confirmation) return;

      try {
        await API.delete(`/trips/${id}`);
        loadTrips();
      } catch (err) {
        console.error(err);
        alert(err.message || 'Failed to delete trip.');
      }
    };

    loadTrips();
  }
});
