// Resolve base URL for local file hosting vs. Node server serving
const API_BASE = window.location.protocol.startsWith('file') 
  ? 'http://localhost:5000/api' 
  : '/api';

let useLocalStorageDb = false;

// // Helper to convert File to Base64 with in-browser image compression to save storage quota
const fileToBase64 = (file, maxW = 600, maxH = 600) => {
  return new Promise((resolve) => {
    if (!file) return resolve('');
    
    // Non-images are resolved directly to standard Base64
    if (!file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve('');
      return;
    }
    
    // Compress image
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxW) {
            height = Math.round((height * maxW) / width);
            width = maxW;
          }
        } else {
          if (height > maxH) {
            width = Math.round((width * maxH) / height);
            height = maxH;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.65)); // 65% quality jpeg compression
      };
      img.onerror = () => resolve('');
    };
    reader.onerror = () => resolve('');
  });
};

// Initialise LocalStorage mock tables
const initLocalStorageDb = () => {
  if (!localStorage.getItem('ls_users')) {
    const dummyUser = {
      _id: 'usr_default',
      username: 'Traveler',
      email: 'traveler@tripvault.com',
      profilePhoto: '',
      coverPhoto: '',
      bio: 'Adventures fill my soul.',
      homeTown: 'New York',
      currentCity: 'Paris',
      favoriteDestination: 'Kyoto, Japan',
      bucketList: ['Climb Fuji', 'See Northern Lights', 'Visit Taj Mahal'],
      travelGoals: { target: 10, current: 2 },
      themeSettings: 'theme-coral',
      privacySettings: { publicProfile: true, allowSharing: true },
      notificationSettings: { anniversaries: true, achievements: true },
      loginHistory: [
        { date: new Date().toISOString(), device: 'Chrome / Windows', ip: '192.168.1.45' }
      ],
      securityAlerts: [],
      createdAt: new Date().toISOString()
    };
    localStorage.setItem('ls_users', JSON.stringify([dummyUser]));
    localStorage.setItem('user', JSON.stringify(dummyUser));
    localStorage.setItem('token', 'mock_jwt_token_usr_default');
  }
  if (!localStorage.getItem('ls_trips')) localStorage.setItem('ls_trips', JSON.stringify([]));
  if (!localStorage.getItem('ls_memories')) localStorage.setItem('ls_memories', JSON.stringify([]));
  if (!localStorage.getItem('ls_notifications')) {
    const defaultNotifs = [
      { id: 'n1', title: 'Welcome to TripVault!', text: 'Start logging your memories now.', time: new Date().toISOString(), read: false },
      { id: 'n2', title: 'Achievement Unlocked', text: 'You joined the TripVault explorer community.', time: new Date().toISOString(), read: false }
    ];
    localStorage.setItem('ls_notifications', JSON.stringify(defaultNotifs));
  }
};
initLocalStorageDb();

// Floating Sync Indicator
const showStorageModeBadge = () => {
  let badge = document.getElementById('db-mode-badge');
  if (!badge) {
    badge = document.createElement('div');
    badge.id = 'db-mode-badge';
    badge.style.cssText = `
      position: fixed;
      bottom: 20px;
      right: 20px;
      padding: 0.6rem 1.2rem;
      border-radius: 30px;
      font-size: 0.85rem;
      font-weight: 600;
      box-shadow: 0 4px 20px rgba(29, 43, 58, 0.15);
      z-index: 9999;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      transition: all 0.3s ease;
      font-family: 'Inter', sans-serif;
    `;
    document.body.appendChild(badge);
  }
  if (useLocalStorageDb) {
    badge.style.backgroundColor = '#ffeeba';
    badge.style.color = '#856404';
    badge.style.border = '1px solid #ffeeba';
    badge.innerHTML = `🟡 Offline Browser Database`;
  } else {
    badge.style.backgroundColor = '#d4edda';
    badge.style.color = '#155724';
    badge.style.border = '1px solid #c3e6cb';
    badge.innerHTML = `🟢 Live Server Database`;
  }
};

const getHeaders = (isFormData = false) => {
  const headers = {};
  const token = localStorage.getItem('token');
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
};

const handleResponse = async (response) => {
  if (response.status === 401) {
    const currentPage = window.location.pathname;
    const isAuthPage = currentPage.endsWith('login.html') || currentPage.endsWith('signup.html') || currentPage.endsWith('index.html') || currentPage === '/' || currentPage === '';
    
    if (!isAuthPage) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = 'login.html';
    }
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.message || 'Session expired. Please log in.');
  }

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.message || `Error occurred: ${response.status}`);
  }

  return response.json();
};

// ===================================================
// BROWSER DATABASE ENGINE (OFFLINE MODE EMULATION)
// ===================================================
const LocalDB = {
  getCurrentUserId: () => {
    const userString = localStorage.getItem('user');
    if (!userString) return 'usr_default';
    try {
      return JSON.parse(userString)._id || 'usr_default';
    } catch(e) {
      return 'usr_default';
    }
  },

  get: async (endpoint) => {
    // 1. Get Profile /me
    if (endpoint === '/auth/me') {
      const user = JSON.parse(localStorage.getItem('user'));
      if (!user) throw { status: 401, message: 'Unauthorized' };
      return user;
    }

    // 2. Get Trips
    if (endpoint === '/trips') {
      const trips = JSON.parse(localStorage.getItem('ls_trips') || '[]');
      const userId = LocalDB.getCurrentUserId();
      return trips.filter(t => t.user === userId);
    }

    // 3. Get Single Trip
    if (endpoint.startsWith('/trips/')) {
      const id = endpoint.split('/')[2];
      const trips = JSON.parse(localStorage.getItem('ls_trips') || '[]');
      const found = trips.find(t => t._id === id);
      if (!found) throw { status: 404, message: 'Trip not found' };
      return found;
    }

    // 4. Get Memories (with advanced query support)
    if (endpoint.startsWith('/memories')) {
      const memories = JSON.parse(localStorage.getItem('ls_memories') || '[]');
      const userId = LocalDB.getCurrentUserId();
      let results = memories.filter(m => m.user === userId);

      // Parse queries manually
      const url = new URL(endpoint, 'http://localhost');
      const trip = url.searchParams.get('trip');
      const mood = url.searchParams.get('mood');
      const tag = url.searchParams.get('tag');
      const search = url.searchParams.get('search');
      const category = url.searchParams.get('category');
      const companion = url.searchParams.get('companion');
      const minRating = url.searchParams.get('minRating');
      const isArchived = url.searchParams.get('archived');

      if (trip) results = results.filter(m => m.trip === trip);
      if (mood) results = results.filter(m => m.mood === mood);
      if (tag) results = results.filter(m => m.tags && m.tags.includes(tag));
      if (category) results = results.filter(m => m.category === category);
      if (companion) results = results.filter(m => m.companions && m.companions.includes(companion));
      if (minRating) results = results.filter(m => m.ratings && m.ratings.overall >= parseFloat(minRating));
      if (isArchived === 'true') {
        results = results.filter(m => m.isArchived === true);
      } else {
        results = results.filter(m => m.isArchived !== true);
      }

      if (search) {
        const regex = new RegExp(search, 'i');
        results = results.filter(m => 
          (m.placeName && regex.test(m.placeName)) || 
          (m.notes && regex.test(m.notes)) ||
          (m.country && regex.test(m.country)) ||
          (m.city && regex.test(m.city)) ||
          (m.storyJournal && m.storyJournal.travelStory && regex.test(m.storyJournal.travelStory))
        );
      }

      // Check capsule locking status
      const now = new Date();
      results = results.map(m => {
        if (m.timeCapsuleUnlockDate && new Date(m.timeCapsuleUnlockDate) > now) {
          return {
            ...m,
            locked: true,
            notes: '🔒 This memory is locked inside a Time Capsule until ' + new Date(m.timeCapsuleUnlockDate).toLocaleDateString(),
            photos: [],
            video: '',
            voiceNote: '',
            expenses: [],
            storyJournal: { travelStory: '🔒 Locked Capsule' }
          };
        }
        return m;
      });

      return results;
    }

    // 5. Get Single Memory
    if (endpoint.startsWith('/memories/')) {
      const id = endpoint.split('/')[2];
      const memories = JSON.parse(localStorage.getItem('ls_memories') || '[]');
      const found = memories.find(m => m._id === id);
      if (!found) throw { status: 404, message: 'Memory not found' };

      // Censor details if capsule locked
      const now = new Date();
      if (found.timeCapsuleUnlockDate && new Date(found.timeCapsuleUnlockDate) > now) {
        return {
          ...found,
          locked: true,
          notes: '🔒 Locked Capsule.',
          photos: [],
          video: '',
          voiceNote: '',
          expenses: [],
          storyJournal: { travelStory: '🔒 Locked Capsule' }
        };
      }
      return found;
    }

    // 6. Notifications
    if (endpoint === '/notifications') {
      return JSON.parse(localStorage.getItem('ls_notifications') || '[]');
    }

    // 7. Stats endpoint (Advanced analytics)
    if (endpoint === '/stats') {
      const userId = LocalDB.getCurrentUserId();
      const trips = JSON.parse(localStorage.getItem('ls_trips') || '[]');
      const userTrips = trips.filter(t => t.user === userId);
      const memories = JSON.parse(localStorage.getItem('ls_memories') || '[]');
      const userMemories = memories.filter(m => m.user === userId);

      let totalSpend = 0;
      const moodCounts = {};
      const categorySpend = { breakfast: 0, lunch: 0, dinner: 0, snack: 0, other: 0 };
      const categorySpendExtended = { Food: 0, Travel: 0, Shopping: 0, Hotel: 0, Fuel: 0, Entertainment: 0, Miscellaneous: 0 };
      const companionCounts = {};
      const monthlySpendMap = {};
      const countrySet = new Set();
      const citySet = new Set();
      let totalRatingSum = 0;
      let ratedCount = 0;

      userMemories.forEach(mem => {
        // Spend
        if (mem.expenses) {
          mem.expenses.forEach(e => {
            totalSpend += e.cost;
            
            // Map legacy and new categories
            const cat = e.category || 'other';
            if (categorySpend[cat] !== undefined) {
              categorySpend[cat] += e.cost;
            } else {
              categorySpend.other += e.cost;
            }

            // Extended categorizer
            if (cat === 'breakfast' || cat === 'lunch' || cat === 'dinner' || cat === 'snack') {
              categorySpendExtended.Food += e.cost;
            } else if (cat.toLowerCase() === 'travel' || cat.toLowerCase() === 'fuel') {
              categorySpendExtended.Travel += e.cost;
            } else if (cat.toLowerCase() === 'hotel') {
              categorySpendExtended.Hotel += e.cost;
            } else if (cat.toLowerCase() === 'shopping') {
              categorySpendExtended.Shopping += e.cost;
            } else if (cat.toLowerCase() === 'entertainment') {
              categorySpendExtended.Entertainment += e.cost;
            } else {
              categorySpendExtended.Miscellaneous += e.cost;
            }
          });
        }

        // Moods
        if (mem.mood) {
          moodCounts[mem.mood] = (moodCounts[mem.mood] || 0) + 1;
        }

        // Companions
        if (mem.companions) {
          mem.companions.forEach(c => {
            companionCounts[c] = (companionCounts[c] || 0) + 1;
          });
        }

        // Geography
        if (mem.country) countrySet.add(mem.country);
        if (mem.city) citySet.add(mem.city);

        // Ratings
        if (mem.ratings && mem.ratings.overall) {
          totalRatingSum += mem.ratings.overall;
          ratedCount++;
        }

        // Monthly trends
        if (mem.dateVisited) {
          const mKey = mem.dateVisited.substring(0, 7); // YYYY-MM
          const mSpend = mem.expenses ? mem.expenses.reduce((s, e) => s + e.cost, 0) : 0;
          monthlySpendMap[mKey] = (monthlySpendMap[mKey] || 0) + mSpend;
        }
      });

      let mostCommonMood = 'None';
      let maxCount = 0;
      Object.keys(moodCounts).forEach(m => {
        if (moodCounts[m] > maxCount) {
          maxCount = moodCounts[m];
          mostCommonMood = m;
        }
      });

      // Find Favorite Companion
      let favPartner = 'None';
      let maxPartnerCount = 0;
      Object.keys(companionCounts).forEach(p => {
        if (companionCounts[p] > maxPartnerCount) {
          maxPartnerCount = companionCounts[p];
          favPartner = p;
        }
      });

      // Format monthly spending
      const monthlySpending = Object.keys(monthlySpendMap).sort().map(k => ({
        month: k,
        amount: monthlySpendMap[k]
      }));

      // Calculate distance based on memory locations (simulated route steps)
      let distanceTravelled = 0;
      let prevLatLng = null;
      userMemories.sort((a,b) => new Date(a.dateVisited) - new Date(b.dateVisited)).forEach(m => {
        if (m.lat && m.lng) {
          if (prevLatLng) {
            // Simulated simplified step distance
            const d = Math.sqrt(Math.pow(m.lat - prevLatLng.lat, 2) + Math.pow(m.lng - prevLatLng.lng, 2)) * 111;
            distanceTravelled += d;
          }
          prevLatLng = { lat: m.lat, lng: m.lng };
        }
      });

      // Achievements badges list
      const badges = [
        { id: 'first_trip', title: 'First Trip Explorer', description: 'Log your first travel memory.', unlocked: userMemories.length >= 1, icon: '🗺️' },
        { id: 'explorer', title: 'Frequent Flyer', description: 'Create 3 or more trips.', unlocked: userTrips.length >= 3, icon: '✈️' },
        { id: 'world_traveller', title: 'World Traveller', description: 'Visit 2 or more countries.', unlocked: countrySet.size >= 2, icon: '🌍' },
        { id: 'food_explorer', title: 'Food Explorer', description: 'Log 3 or more restaurant/food memories.', unlocked: userMemories.filter(m => m.category === 'Restaurant').length >= 3, icon: '🍜' },
        { id: 'memory_master', title: 'Memory Master', description: 'Log 5 or more travel memories.', unlocked: userMemories.length >= 5, icon: '🧠' },
        { id: 'adventure_king', title: 'Adventure King', description: 'Log an Adventure category memory.', unlocked: userMemories.some(m => m.category === 'Adventure'), icon: '🌋' },
        { id: 'beach_lover', title: 'Beach Lover', description: 'Log a Beach category memory.', unlocked: userMemories.some(m => m.category === 'Beach'), icon: '🏖️' },
        { id: 'mountain_explorer', title: 'Mountain Explorer', description: 'Log a Mountain memory.', unlocked: userMemories.some(m => m.category === 'Mountain'), icon: '🏔️' }
      ];

      return {
        totalTrips: userTrips.length,
        totalPlaces: userMemories.length,
        totalSpend,
        mostCommonMood,
        categorySpend,
        categorySpendExtended,
        companionCounts,
        monthlySpending,
        countriesVisited: countrySet.size,
        citiesVisited: citySet.size,
        distanceTravelled: Math.round(distanceTravelled),
        favoriteDestination: citySet.size > 0 ? Array.from(citySet)[0] : 'None',
        longestTrip: userTrips.length > 0 ? '7 Days' : '0 Days',
        mostTravelledFriend: favPartner,
        happiestYear: userMemories.length > 0 ? userMemories[0].dateVisited.substring(0, 4) : '2026',
        averageRating: ratedCount > 0 ? Math.round((totalRatingSum / ratedCount) * 10) / 10 : 0,
        badges
      };
    }

    throw { status: 404, message: 'Endpoint not emulated' };
  },

  post: async (endpoint, body) => {
    // 1. Auth Signup
    if (endpoint === '/auth/signup') {
      const users = JSON.parse(localStorage.getItem('ls_users') || '[]');
      const username = body.get('username');
      const email = body.get('email');
      const photoFile = body.get('profilePhoto');

      const emailExists = users.some(u => u.email === email);
      if (emailExists) throw new Error('Email already registered');

      let photoB64 = '';
      if (photoFile && photoFile.size > 0) {
        photoB64 = await fileToBase64(photoFile);
      }

      const newUser = {
        _id: 'usr_' + Date.now(),
        username,
        email,
        profilePhoto: photoB64,
        coverPhoto: '',
        bio: 'Hello, I am ' + username,
        homeTown: '',
        currentCity: '',
        favoriteDestination: '',
        bucketList: [],
        travelGoals: { target: 5, current: 0 },
        themeSettings: 'theme-coral',
        privacySettings: { publicProfile: true, allowSharing: true },
        notificationSettings: { anniversaries: true, achievements: true },
        loginHistory: [
          { date: new Date().toISOString(), device: 'Browser Session', ip: '127.0.0.1' }
        ],
        securityAlerts: [],
        createdAt: new Date().toISOString()
      };
      users.push(newUser);
      localStorage.setItem('ls_users', JSON.stringify(users));

      localStorage.setItem('token', 'mock_jwt_token_' + newUser._id);
      localStorage.setItem('user', JSON.stringify(newUser));
      return newUser;
    }

    // 2. Auth Login
    if (endpoint === '/auth/login') {
      const users = JSON.parse(localStorage.getItem('ls_users') || '[]');
      const user = users.find(u => u.email === body.email);
      if (!user) throw new Error('Invalid credentials');

      // Log login session
      user.loginHistory = user.loginHistory || [];
      user.loginHistory.unshift({
        date: new Date().toISOString(),
        device: navigator.userAgent.substring(0, 40),
        ip: '192.168.1.' + Math.floor(Math.random() * 255)
      });
      localStorage.setItem('ls_users', JSON.stringify(users));

      localStorage.setItem('token', 'mock_jwt_token_' + user._id);
      localStorage.setItem('user', JSON.stringify(user));
      return user;
    }

    // Forgot Password Simulation
    if (endpoint === '/auth/forgot-password') {
      return { message: 'OTP sent to email successfully.' };
    }
    if (endpoint === '/auth/verify-otp') {
      return { message: 'OTP verified. Passcode unlocked.' };
    }

    // 3. Create Trip
    if (endpoint === '/trips') {
      const trips = JSON.parse(localStorage.getItem('ls_trips') || '[]');
      const title = body.get('title');
      const startDate = body.get('startDate');
      const endDate = body.get('endDate');
      const budget = body.get('budget') ? parseFloat(body.get('budget')) : 0;
      const companionsVal = body.get('companions') ? body.get('companions').split(',').map(s=>s.trim()).filter(Boolean) : [];
      const coverFile = body.get('coverPhoto');
      const galleryFiles = body.getAll('photos');

      let coverB64 = '';
      if (coverFile && coverFile.size > 0) {
        coverB64 = await fileToBase64(coverFile);
      }

      const photosB64 = [];
      for (const file of galleryFiles) {
        if (file && file.size > 0) {
          photosB64.push(await fileToBase64(file));
        }
      }

      const newTrip = {
        _id: 'trip_' + Date.now(),
        user: LocalDB.getCurrentUserId(),
        title,
        startDate,
        endDate,
        budget,
        companions: companionsVal,
        coverPhoto: coverB64,
        photos: photosB64,
        createdAt: new Date().toISOString()
      };
      trips.push(newTrip);
      localStorage.setItem('ls_trips', JSON.stringify(trips));
      return newTrip;
    }

    // 4. Create Memory
    if (endpoint === '/memories') {
      const memories = JSON.parse(localStorage.getItem('ls_memories') || '[]');
      const newMemory = {
        _id: 'mem_' + Date.now(),
        user: LocalDB.getCurrentUserId(),
        trip: body.trip || null,
        placeName: body.placeName,
        dateVisited: body.dateVisited,
        visitTime: body.visitTime || '12:00',
        duration: body.duration || '2 hours',
        category: body.category || 'Beach',
        address: body.address || '',
        country: body.country || '',
        state: body.state || '',
        city: body.city || '',
        season: body.season || 'Summer',
        notes: body.notes || '',
        mood: body.mood || '😊',
        tags: body.tags ? body.tags.split(',').map(t => t.trim()).filter(t => t) : [],
        companions: body.companions ? body.companions.split(',').map(c => c.trim()).filter(c => c) : [],
        ratings: body.ratings || { place: 5, food: 5, safety: 5, service: 5, cleanliness: 5, overall: 5 },
        storyJournal: body.storyJournal || { travelStory: '', quotes: '', plans: '', surprise: '', funny: '', emotional: '' },
        timeCapsuleUnlockDate: body.timeCapsuleUnlockDate || '',
        lat: body.lat ? parseFloat(body.lat) : undefined,
        lng: body.lng ? parseFloat(body.lng) : undefined,
        photos: [],
        video: '',
        voiceNote: '',
        expenses: [],
        isArchived: false,
        isPinned: false,
        isFavorite: false,
        weather: body.weather || { temp: 24, condition: 'Sunny' },
        createdAt: new Date().toISOString()
      };
      
      memories.push(newMemory);
      localStorage.setItem('ls_memories', JSON.stringify(memories));
      return newMemory;
    }

    // Duplicate Memory Action
    if (endpoint.includes('/duplicate')) {
      const memoryId = endpoint.split('/')[2];
      const memories = JSON.parse(localStorage.getItem('ls_memories') || '[]');
      const found = memories.find(m => m._id === memoryId);
      if (found) {
        const copy = {
          ...found,
          _id: 'mem_' + Date.now(),
          placeName: `Copy of ${found.placeName}`,
          createdAt: new Date().toISOString()
        };
        memories.push(copy);
        localStorage.setItem('ls_memories', JSON.stringify(memories));
        return copy;
      }
      throw new Error('Memory not found');
    }

    // Template Cloning Action
    if (endpoint.includes('/clone-template')) {
      const memoryId = endpoint.split('/')[2];
      const memories = JSON.parse(localStorage.getItem('ls_memories') || '[]');
      const found = memories.find(m => m._id === memoryId);
      if (found) {
        const copy = {
          ...found,
          _id: 'mem_' + Date.now(),
          placeName: `Template - ${found.placeName}`,
          photos: [],
          video: '',
          voiceNote: '',
          expenses: [],
          notes: 'Write your story here based on template details...',
          storyJournal: { travelStory: '', quotes: '', plans: '', surprise: '', funny: '', emotional: '' },
          createdAt: new Date().toISOString()
        };
        memories.push(copy);
        localStorage.setItem('ls_memories', JSON.stringify(memories));
        return copy;
      }
      throw new Error('Memory not found');
    }

    // AI Simulated endpoints
    if (endpoint === '/ai/caption') {
      const place = body.place || 'this beautiful destination';
      const captions = [
        `Lost in the beauty of ${place} ✨`,
        `Chasing sunsets and making memories at ${place} 🌅`,
        `Exploring the hidden gems of ${place} 🚶‍♂️`,
        `Current status: happy traveler in ${place} 🤩`,
        `Collecting moments, not things, here in ${place} 🗺️`
      ];
      return { caption: captions[Math.floor(Math.random() * captions.length)] };
    }
    if (endpoint === '/ai/detect-mood') {
      const text = (body.text || '').toLowerCase();
      let mood = '😊';
      if (text.includes('awesome') || text.includes('excited') || text.includes('thrill')) mood = '🤩';
      else if (text.includes('relax') || text.includes('quiet') || text.includes('peace')) mood = '😌';
      else if (text.includes('sad') || text.includes('bad') || text.includes('miss')) mood = '😢';
      else if (text.includes('tired') || text.includes('exhausted')) mood = '😴';
      else if (text.includes('party') || text.includes('celebrate') || text.includes('festival')) mood = '🥳';
      return { mood };
    }
    if (endpoint === '/ai/summary') {
      return { summary: `AI Summary: A wonderful visit to ${body.place}. Highlights included exploring local category gems, and tracking expenses carefully. A memorable travel log marked by positive emotions.` };
    }
    if (endpoint === '/ai/recommendations') {
      return {
        recommendations: [
          { name: 'Historical Old Town Tour', duration: '3h', cost: '$25' },
          { name: 'Scenic Coastline Trekking', duration: '5h', cost: 'Free' },
          { name: 'Locally Acclaimed Diner & Gastronomy', duration: '2h', cost: '$$' }
        ]
      };
    }

    // 5. Upload Media to memory
    if (endpoint.includes('/upload')) {
      const memoryId = endpoint.split('/')[2];
      const memories = JSON.parse(localStorage.getItem('ls_memories') || '[]');
      const idx = memories.findIndex(m => m._id === memoryId);
      if (idx !== -1) {
        const photos = body.getAll('photos');
        const video = body.get('video');
        const voiceNote = body.get('voiceNote');

        // Extract photo base64
        const photoB64s = [];
        for (const file of photos) {
          if (file.size > 0) {
            const b64 = await fileToBase64(file);
            photoB64s.push(b64);
          }
        }
        memories[idx].photos = [...(memories[idx].photos || []), ...photoB64s];

        if (video && video.size > 0) {
          // Standard placeholder video
          memories[idx].video = 'https://www.w3schools.com/html/mov_bbb.mp4';
        }

        if (voiceNote && voiceNote.size > 0) {
          memories[idx].voiceNote = await fileToBase64(voiceNote);
        }

        localStorage.setItem('ls_memories', JSON.stringify(memories));
        return memories[idx];
      }
    }

    // 6. Log Expense to memory
    if (endpoint.includes('/expense')) {
      const memoryId = endpoint.split('/')[2];
      const memories = JSON.parse(localStorage.getItem('ls_memories') || '[]');
      const idx = memories.findIndex(m => m._id === memoryId);
      if (idx !== -1) {
        memories[idx].expenses = memories[idx].expenses || [];
        memories[idx].expenses.push({
          _id: 'exp_' + Date.now() + Math.random().toString(36).substr(2, 5),
          name: body.name,
          cost: parseFloat(body.cost),
          category: body.category,
          costPerPerson: body.costPerPerson ? parseFloat(body.costPerPerson) : parseFloat(body.cost)
        });
        localStorage.setItem('ls_memories', JSON.stringify(memories));
        return memories[idx];
      }
    }

    throw { status: 404, message: 'Endpoint not emulated' };
  },

  put: async (endpoint, body) => {
    // 1. Update Profile info
    if (endpoint === '/auth/me') {
      const userId = LocalDB.getCurrentUserId();
      const users = JSON.parse(localStorage.getItem('ls_users') || '[]');
      const idx = users.findIndex(u => u._id === userId);
      if (idx !== -1) {
        const username = body.get('username');
        const bio = body.get('bio');
        const homeTown = body.get('homeTown');
        const currentCity = body.get('currentCity');
        const favoriteDestination = body.get('favoriteDestination');
        const themeSettings = body.get('themeSettings');
        const bucketListStr = body.get('bucketList');
        const travelGoalsTarget = body.get('travelGoalsTarget');
        const photoFile = body.get('profilePhoto');
        const coverFile = body.get('coverPhoto');

        users[idx].username = username || users[idx].username;
        if (bio !== null) users[idx].bio = bio;
        if (homeTown !== null) users[idx].homeTown = homeTown;
        if (currentCity !== null) users[idx].currentCity = currentCity;
        if (favoriteDestination !== null) users[idx].favoriteDestination = favoriteDestination;
        if (themeSettings !== null) users[idx].themeSettings = themeSettings;
        if (bucketListStr !== null) {
          users[idx].bucketList = bucketListStr.split(',').map(s=>s.trim()).filter(Boolean);
        }
        if (travelGoalsTarget) {
          users[idx].travelGoals = {
            target: parseInt(travelGoalsTarget),
            current: users[idx].travelGoals ? users[idx].travelGoals.current : 0
          };
        }

        if (photoFile && photoFile.size > 0) {
          users[idx].profilePhoto = await fileToBase64(photoFile);
        }
        localStorage.setItem('ls_users', JSON.stringify(users));

        const updated = {
          _id: users[idx]._id,
          username: users[idx].username,
          email: users[idx].email,
          profilePhoto: users[idx].profilePhoto
        };
        localStorage.setItem('user', JSON.stringify(updated));
        return updated;
      }
    }

    // 2. Edit Trip
    if (endpoint.startsWith('/trips/')) {
      const id = endpoint.split('/')[2];
      const trips = JSON.parse(localStorage.getItem('ls_trips') || '[]');
      const idx = trips.findIndex(t => t._id === id);
      if (idx !== -1) {
        trips[idx].title = body.get('title') || trips[idx].title;
        trips[idx].startDate = body.get('startDate') || trips[idx].startDate;
        trips[idx].endDate = body.get('endDate') || trips[idx].endDate;
        const file = body.get('coverPhoto');
        if (file && file.size > 0) {
          trips[idx].coverPhoto = await fileToBase64(file);
        }
        const galleryFiles = body.getAll('photos');
        const newPhotos = [];
        for (const f of galleryFiles) {
          if (f && f.size > 0) {
            newPhotos.push(await fileToBase64(f));
          }
        }
        if (newPhotos.length > 0) {
          trips[idx].photos = [...(trips[idx].photos || []), ...newPhotos];
        }
        localStorage.setItem('ls_trips', JSON.stringify(trips));
        return trips[idx];
      }
    }

    throw { status: 404, message: 'Endpoint not emulated' };
  },

  delete: async (endpoint) => {
    // 1. Delete Trip
    if (endpoint.startsWith('/trips/')) {
      const id = endpoint.split('/')[2];
      const trips = JSON.parse(localStorage.getItem('ls_trips') || '[]');
      const filteredTrips = trips.filter(t => t._id !== id);
      localStorage.setItem('ls_trips', JSON.stringify(filteredTrips));

      // Cascade delete memories
      const memories = JSON.parse(localStorage.getItem('ls_memories') || '[]');
      const filteredMemories = memories.filter(m => m.trip !== id);
      localStorage.setItem('ls_memories', JSON.stringify(filteredMemories));
      return { message: 'Trip deleted' };
    }

    // 2. Delete Memory
    if (endpoint.startsWith('/memories/')) {
      const id = endpoint.split('/')[2];
      const memories = JSON.parse(localStorage.getItem('ls_memories') || '[]');
      const filtered = memories.filter(m => m._id !== id);
      localStorage.setItem('ls_memories', JSON.stringify(filtered));
      return { message: 'Memory deleted' };
    }

    throw { status: 404, message: 'Endpoint not emulated' };
  }
};

// ===================================================
// HYBRID NETWORK WRAPPER
// ===================================================
const API = {
  baseUrl: API_BASE,
  
  get: async (endpoint) => {
    showSpinner();
    try {
      if (useLocalStorageDb) {
        return await LocalDB.get(endpoint);
      }
      const response = await fetch(`${API_BASE}${endpoint}`, {
        method: 'GET',
        headers: getHeaders()
      });
      return await handleResponse(response);
    } catch (err) {
      if (useLocalStorageDb) throw err;
      // Fallback if network fails during operation
      console.warn("API Connection failed. Falling back to offline DB.");
      useLocalStorageDb = true;
      showStorageModeBadge();
      return await LocalDB.get(endpoint);
    } finally {
      hideSpinner();
    }
  },

  post: async (endpoint, body) => {
    showSpinner();
    const isFormData = body instanceof FormData;
    try {
      if (useLocalStorageDb) {
        return await LocalDB.post(endpoint, body);
      }
      const response = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: getHeaders(isFormData),
        body: isFormData ? body : JSON.stringify(body)
      });
      return await handleResponse(response);
    } catch (err) {
      if (useLocalStorageDb) throw err;
      console.warn("API Connection failed. Falling back to offline DB.");
      useLocalStorageDb = true;
      showStorageModeBadge();
      return await LocalDB.post(endpoint, body);
    } finally {
      hideSpinner();
    }
  },

  put: async (endpoint, body) => {
    showSpinner();
    const isFormData = body instanceof FormData;
    try {
      if (useLocalStorageDb) {
        return await LocalDB.put(endpoint, body);
      }
      const response = await fetch(`${API_BASE}${endpoint}`, {
        method: 'PUT',
        headers: getHeaders(isFormData),
        body: isFormData ? body : JSON.stringify(body)
      });
      return await handleResponse(response);
    } catch (err) {
      if (useLocalStorageDb) throw err;
      console.warn("API Connection failed. Falling back to offline DB.");
      useLocalStorageDb = true;
      showStorageModeBadge();
      return await LocalDB.put(endpoint, body);
    } finally {
      hideSpinner();
    }
  },

  delete: async (endpoint) => {
    showSpinner();
    try {
      if (useLocalStorageDb) {
        return await LocalDB.delete(endpoint);
      }
      const response = await fetch(`${API_BASE}${endpoint}`, {
        method: 'DELETE',
        headers: getHeaders()
      });
      return await handleResponse(response);
    } catch (err) {
      if (useLocalStorageDb) throw err;
      console.warn("API Connection failed. Falling back to offline DB.");
      useLocalStorageDb = true;
      showStorageModeBadge();
      return await LocalDB.delete(endpoint);
    } finally {
      hideSpinner();
    }
  }
};

// Spinner controllers
function showSpinner() {
  const spinner = document.getElementById('global-spinner');
  if (spinner) spinner.style.display = 'flex';
}

function hideSpinner() {
  const spinner = document.getElementById('global-spinner');
  if (spinner) spinner.style.display = 'none';
}

// Global Dark Mode bootstrap & Offline Status Check
(async function() {
  const darkMode = localStorage.getItem('darkMode') === 'true';
  if (darkMode) {
    document.body.classList.add('dark');
  }

  // Load custom color theme preset on start
  const userStr = localStorage.getItem('user');
  if (userStr) {
    try {
      const u = JSON.parse(userStr);
      if (u.themeSettings) {
        document.body.classList.add(u.themeSettings);
      }
    } catch(e) {}
  }

  // Ping backend to check status
  try {
    const res = await fetch(`${API_BASE.replace('/api', '')}/uploads/.gitkeep`, { method: 'HEAD' });
    useLocalStorageDb = false;
  } catch (e) {
    useLocalStorageDb = true;
  }
  
  showStorageModeBadge();
  
  // Verify token status for pages requiring auth
  const token = localStorage.getItem('token');
  const path = window.location.pathname;
  const isProtected = path.endsWith('dashboard.html') || 
                      path.endsWith('trips.html') || 
                      path.endsWith('trip-detail.html') || 
                      path.endsWith('memory-new.html') || 
                      path.endsWith('memory-detail.html') || 
                      path.endsWith('stats.html') || 
                      path.endsWith('profile.html');
                      
  if (isProtected && !token) {
    window.location.href = 'login.html';
  }
})();

// Global DOM Content Loaded navbar controller
document.addEventListener('DOMContentLoaded', () => {
  const token = localStorage.getItem('token');
  const userString = localStorage.getItem('user');
  let user = {};
  try {
    if (userString) user = JSON.parse(userString);
  } catch(e) {
    console.error(e);
  }
  
  const authOnly = document.querySelectorAll('.auth-only');
  const guestOnly = document.querySelectorAll('.guest-only');
  
  if (token) {
    authOnly.forEach(el => el.style.display = 'inline-block');
    guestOnly.forEach(el => el.style.display = 'none');
    
    // Update navbar avatar
    const profileImg = document.getElementById('nav-profile-photo');
    if (profileImg) {
      if (user.profilePhoto) {
        // If profile photo is a base64 string, load directly. Otherwise load from server path
        if (user.profilePhoto.startsWith('data:image')) {
          profileImg.src = user.profilePhoto;
        } else {
          const uploadsBase = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE;
          profileImg.src = `${uploadsBase}/uploads/${user.profilePhoto}`;
        }
        profileImg.style.display = 'inline-block';
      } else {
        profileImg.src = '';
        profileImg.style.display = 'none';
      }
    }
  } else {
    authOnly.forEach(el => el.style.display = 'none');
    guestOnly.forEach(el => el.style.display = 'inline-block');
  }

  // Mark current page link as active
  const path = window.location.pathname;
  const links = document.querySelectorAll('nav a');
  links.forEach(link => {
    const href = link.getAttribute('href');
    if (href && path.endsWith(href)) {
      link.classList.add('active');
    }
  });

  // Attach logout handler
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = 'index.html';
    });
  }
});
