document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('new-memory-form');
  const tripSelect = document.getElementById('memory-trip');
  const cancelBtn = document.getElementById('cancel-btn');

  // Tab switching logic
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

  // Star Ratings logic
  const ratingMetrics = { place: 5, food: 5, safety: 5, cleanliness: 5, service: 5, overall: 5 };
  const starsContainers = document.querySelectorAll('.rating-stars');
  
  starsContainers.forEach(container => {
    const metric = container.getAttribute('data-metric');
    const stars = container.querySelectorAll('span');
    
    stars.forEach(star => {
      star.addEventListener('click', () => {
        const val = parseInt(star.getAttribute('data-value'));
        ratingMetrics[metric] = val;
        
        // Highlight active stars
        stars.forEach(s => {
          const sVal = parseInt(s.getAttribute('data-value'));
          if (sVal <= val) {
            s.classList.add('active');
          } else {
            s.classList.remove('active');
          }
        });
      });
    });
  });

  // Auto calculate Season based on month
  const dateInput = document.getElementById('memory-date');
  const seasonInput = document.createElement('input'); // Hidden or virtual field
  let calculatedSeason = 'Summer';
  
  if (dateInput) {
    // Set default date to today
    const today = new Date().toISOString().split('T')[0];
    dateInput.value = today;

    dateInput.addEventListener('change', () => {
      const date = new Date(dateInput.value);
      if (isNaN(date)) return;
      const month = date.getMonth(); // 0-indexed
      // Northern Hemisphere Season approximation
      if (month === 11 || month === 0 || month === 1) calculatedSeason = 'Winter';
      else if (month >= 2 && month <= 4) calculatedSeason = 'Spring';
      else if (month >= 5 && month <= 7) calculatedSeason = 'Summer';
      else calculatedSeason = 'Autumn';
    });
  }

  // Pre-fill Trip Link if passed via URL
  const urlParams = new URLSearchParams(window.location.search);
  const tripIdParam = urlParams.get('tripId');

  // Load Trips Dropdown options
  const loadTripsDropdown = async () => {
    try {
      const trips = await API.get('/trips');
      trips.forEach(trip => {
        const opt = document.createElement('option');
        opt.value = trip._id;
        opt.textContent = trip.title;
        if (tripIdParam && trip._id === tripIdParam) {
          opt.selected = true;
        }
        tripSelect.appendChild(opt);
      });
    } catch (err) {
      console.error('Failed to load trips list', err);
    }
  };
  loadTripsDropdown();

  // Cancel trigger
  cancelBtn.addEventListener('click', () => {
    if (tripIdParam) {
      window.location.href = `trip-detail.html?id=${tripIdParam}`;
    } else {
      window.location.href = 'dashboard.html';
    }
  });

  // Geolocation detector
  const geoBtn = document.getElementById('geo-btn');
  const latInput = document.getElementById('memory-lat');
  const lngInput = document.getElementById('memory-lng');
  const cityInput = document.getElementById('memory-city');
  const countryInput = document.getElementById('memory-country');

  geoBtn.addEventListener('click', () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    geoBtn.textContent = '⌛ Detecting...';
    navigator.geolocation.getCurrentPosition(
      (position) => {
        latInput.value = position.coords.latitude.toFixed(6);
        lngInput.value = position.coords.longitude.toFixed(6);
        geoBtn.textContent = '📍 Auto-Detect';
        
        // Mock Reverse Geocode
        setTimeout(() => {
          cityInput.value = 'Paris';
          countryInput.value = 'France';
        }, 800);
      },
      (err) => {
        console.error(err);
        geoBtn.textContent = '📍 Auto-Detect';
        alert('Unable to retrieve your location coordinates.');
      }
    );
  });

  // AI Helpers Simulation
  const notesText = document.getElementById('memory-notes');
  const placeInput = document.getElementById('memory-place');

  // AI Caption
  document.getElementById('ai-caption-btn').addEventListener('click', async () => {
    const place = placeInput.value.trim();
    if (!place) {
      alert('Please enter a Place Name first.');
      return;
    }
    showSpinner();
    try {
      const res = await API.post('/ai/caption', { place });
      hideSpinner();
      alert(`AI Generated Caption:\n"${res.caption}"`);
      notesText.value = (notesText.value ? notesText.value + '\n\n' : '') + res.caption;
    } catch(e) {
      hideSpinner();
    }
  });

  // AI Mood Detector
  document.getElementById('ai-mood-btn').addEventListener('click', async () => {
    const text = notesText.value.trim();
    if (!text) {
      alert('Please write some notes in the Story Journal first.');
      return;
    }
    showSpinner();
    try {
      const res = await API.post('/ai/detect-mood', { text });
      hideSpinner();
      
      // Auto click mood emoji matching res.mood
      const radio = document.querySelector(`input[name="mood"][value="${res.mood}"]`);
      if (radio) {
        radio.checked = true;
        alert(`AI detected mood: ${res.mood}`);
      }
    } catch(e) {
      hideSpinner();
    }
  });

  // AI Recommendations
  document.getElementById('ai-recommend-btn').addEventListener('click', async () => {
    const place = placeInput.value.trim();
    if (!place) {
      alert('Please enter a Place Name first.');
      return;
    }
    showSpinner();
    try {
      const res = await API.post('/ai/recommendations', { place });
      hideSpinner();
      let msg = `AI Recommended places/activities near ${place}:\n`;
      res.recommendations.forEach(r => {
        msg += `\n✨ ${r.name} (${r.duration} | Cost: ${r.cost})`;
      });
      alert(msg);
    } catch(e) {
      hideSpinner();
    }
  });

  // Photo uploads (Images Base64 Compression helper)
  const dropzone = document.getElementById('photo-dropzone');
  const photosInput = document.getElementById('photos-input');
  const photosPreview = document.getElementById('photos-preview');
  let selectedPhotos = []; // holds compressed base64 strings

  dropzone.addEventListener('click', () => photosInput.click());
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    handlePhotoSelection(e.dataTransfer.files);
  });
  photosInput.addEventListener('change', () => {
    handlePhotoSelection(photosInput.files);
  });

  const handlePhotoSelection = async (files) => {
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      
      // In-browser compressed Base64 using api.js helper
      const base64Str = await fileToBase64(file);
      selectedPhotos.push(base64Str);

      const preview = document.createElement('div');
      preview.style.position = 'relative';
      preview.innerHTML = `
        <img class="upload-preview-item" src="${base64Str}" alt="Preview">
        <button type="button" style="position:absolute; top: -5px; right: -5px; background:red; color:white; border-radius:50%; border:none; width:20px; height:20px; cursor:pointer;">&times;</button>
      `;
      const removeBtn = preview.querySelector('button');
      removeBtn.onclick = () => {
        const idx = selectedPhotos.indexOf(base64Str);
        if (idx !== -1) selectedPhotos.splice(idx, 1);
        preview.remove();
      };
      photosPreview.appendChild(preview);
    }
  };

  // Video Upload
  const videoInput = document.getElementById('video-input');

  // Voice Note Recorder logic
  const recordBtn = document.getElementById('record-btn');
  const recordStatus = document.getElementById('record-status');
  const recordTimer = document.getElementById('record-timer');
  const audioPreview = document.getElementById('audio-preview');
  
  let mediaRecorder;
  let audioChunks = [];
  let recordInterval;
  let seconds = 0;
  let voiceBlobB64 = '';

  recordBtn.addEventListener('click', async () => {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      // Stop
      mediaRecorder.stop();
      recordBtn.classList.remove('recording');
      recordBtn.innerHTML = '🎤';
      clearInterval(recordInterval);
      recordTimer.style.display = 'none';
      recordStatus.textContent = 'Voice Note recorded successfully!';
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunks = [];
      mediaRecorder = new MediaRecorder(stream);
      mediaRecorder.ondataavailable = (event) => audioChunks.push(event.data);
      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunks, { type: 'audio/wav' });
        audioPreview.src = URL.createObjectURL(audioBlob);
        audioPreview.style.display = 'block';

        // Convert voice blob to Base64
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          voiceBlobB64 = reader.result;
        };
      };

      mediaRecorder.start();
      recordBtn.classList.add('recording');
      recordBtn.innerHTML = '⏹️';
      
      // Timer tick
      seconds = 0;
      recordTimer.textContent = '00:00';
      recordTimer.style.display = 'block';
      recordStatus.textContent = 'Recording story diary...';
      recordInterval = setInterval(() => {
        seconds++;
        const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
        const secs = String(seconds % 60).padStart(2, '0');
        recordTimer.textContent = `${mins}:${secs}`;
      }, 1000);

    } catch (err) {
      console.error(err);
      alert('Microphone access is required to record voice notes.');
    }
  });

  // Expense Manager list logic
  const expName = document.getElementById('exp-name');
  const expCost = document.getElementById('exp-cost');
  const expSplit = document.getElementById('exp-split');
  const expCat = document.getElementById('exp-cat');
  const addExpBtn = document.getElementById('add-exp-btn');
  const expensesTable = document.getElementById('expenses-table');
  const expensesList = document.getElementById('expenses-list');
  const totalValLabel = document.getElementById('expenses-total-val');
  const splitValLabel = document.getElementById('expenses-split-total-val');

  let memoryExpenses = [];

  addExpBtn.addEventListener('click', () => {
    const name = expName.value.trim();
    const cost = parseFloat(expCost.value);
    const split = expSplit.value ? parseFloat(expSplit.value) : cost;
    const cat = expCat.value;

    if (!name || isNaN(cost) || cost <= 0) {
      alert('Please fill out Expense Name and Cost values.');
      return;
    }

    const newExp = {
      _id: 'exp_temp_' + Date.now(),
      name,
      cost,
      costPerPerson: split,
      category: cat
    };
    memoryExpenses.push(newExp);
    
    // Reset inputs
    expName.value = '';
    expCost.value = '';
    expSplit.value = '';
    
    renderExpensesTable();
  });

  const renderExpensesTable = () => {
    expensesList.innerHTML = '';
    if (memoryExpenses.length === 0) {
      expensesTable.style.display = 'none';
      return;
    }
    expensesTable.style.display = 'table';
    let total = 0;
    let totalSplit = 0;

    memoryExpenses.forEach((exp, idx) => {
      total += exp.cost;
      totalSplit += exp.costPerPerson;

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${exp.name}</td>
        <td>$${exp.cost.toFixed(2)}</td>
        <td>$${exp.costPerPerson.toFixed(2)}</td>
        <td><span class="expense-category-badge exp-${exp.category.toLowerCase()}">${exp.category}</span></td>
        <td><button type="button" class="btn btn-danger" style="padding:0.2rem 0.5rem; font-size:0.8rem;">Remove</button></td>
      `;
      tr.querySelector('button').onclick = () => {
        memoryExpenses.splice(idx, 1);
        renderExpensesTable();
      };
      expensesList.appendChild(tr);
    });

    totalValLabel.textContent = `$${total.toFixed(2)}`;
    splitValLabel.textContent = `$${totalSplit.toFixed(2)}`;
  };

  // Submit Handler
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const trip = tripSelect.value;
    const placeName = placeInput.value.trim();
    const dateVisited = dateInput.value;
    const visitTime = document.getElementById('memory-time').value;
    const duration = document.getElementById('memory-duration').value.trim();
    const category = document.getElementById('memory-category').value;
    const city = cityInput.value.trim();
    const state = document.getElementById('memory-state').value.trim();
    const country = countryInput.value.trim();
    const address = document.getElementById('memory-address').value.trim();
    const lat = latInput.value.trim();
    const lng = lngInput.value.trim();
    const notes = notesText.value.trim();
    const mood = document.querySelector('input[name="mood"]:checked').value;
    const tags = document.getElementById('memory-tags').value.trim();
    const companions = document.getElementById('memory-companions').value.trim();
    
    // Weather (manual entry, blank = auto-detect server side)
    const weatherTemp = document.getElementById('weather-temp').value.trim();
    const weatherHumidity = document.getElementById('weather-humidity').value.trim();
    const weatherCondition = document.getElementById('weather-condition').value;
    const weatherSun = document.getElementById('weather-sun').value.trim();

    // Media URLs (direct links, comma separated)
    const mediaUrlsRaw = document.getElementById('media-url-input').value.trim();
    const mediaUrls = mediaUrlsRaw ? mediaUrlsRaw.split(',').map(u => u.trim()).filter(u => u !== '') : [];

    // Prompts
    const favorite = document.getElementById('prompt-favorite').value.trim();
    const funny = document.getElementById('prompt-funny').value.trim();
    const emotional = document.getElementById('prompt-emotional').value.trim();
    const surprise = document.getElementById('prompt-surprise').value.trim();
    const lessons = document.getElementById('prompt-lessons').value.trim();
    const quotes = document.getElementById('prompt-quotes').value.trim();
    const plans = document.getElementById('prompt-plans').value.trim();

    // Time Capsule
    const timeCapsuleUnlockDate = document.getElementById('capsule-date').value;

    const payload = {
      trip,
      placeName,
      dateVisited,
      visitTime,
      duration,
      category,
      city,
      state,
      country,
      address,
      season: calculatedSeason,
      notes,
      mood,
      tags,
      companions,
      ratings: ratingMetrics,
      storyJournal: { travelStory: notes, favorite, funny, emotional, surprise, lessons, quotes, plans },
      timeCapsuleUnlockDate,
      lat: lat ? parseFloat(lat) : undefined,
      lng: lng ? parseFloat(lng) : undefined,
      mediaUrls,
      // Manual weather override; left blank fields are auto-detected server side
      weatherTemp: weatherTemp !== '' ? parseFloat(weatherTemp) : undefined,
      weatherHumidity: weatherHumidity !== '' ? parseFloat(weatherHumidity) : undefined,
      weatherCondition: weatherCondition || undefined,
      weatherSun: weatherSun || undefined
    };

    try {
      const memory = await API.post('/memories', payload);
      
      // Upload photos / video / voice notes
      const formData = new FormData();
      selectedPhotos.forEach(b64 => {
        // Form Data expects Blob for file uploads if hitting server, otherwise LocalDB processes B64 directly
        formData.append('photos', b64); 
      });
      if (videoInput.files[0]) {
        formData.append('video', videoInput.files[0]);
      }
      if (voiceBlobB64) {
        formData.append('voiceNote', voiceBlobB64);
      }

      // Trigger media upload endpoint
      await API.post(`/memories/${memory._id}/upload`, formData);

      // Trigger expense manager sync if offline
      for (const exp of memoryExpenses) {
        await API.post(`/memories/${memory._id}/expense`, exp);
      }

      alert('Travel memory log created successfully!');
      if (trip) {
        window.location.href = `trip-detail.html?id=${trip}`;
      } else {
        window.location.href = 'dashboard.html';
      }
    } catch (err) {
      console.error(err);
      alert(err.message || 'Failed to save travel memory.');
    }
  });
});
