document.addEventListener('DOMContentLoaded', () => {
  const profileForm = document.getElementById('profile-form');
  const errorEl = document.getElementById('error-message');
  const successEl = document.getElementById('success-message');

  const avatarImg = document.getElementById('profile-avatar-img');
  const coverBg = document.getElementById('profile-cover-bg');
  const displayName = document.getElementById('profile-display-name');
  const displayEmail = document.getElementById('profile-display-email');
  
  const usernameInput = document.getElementById('profile-username');
  const photoInput = document.getElementById('profile-photo');
  const coverInput = document.getElementById('profile-cover-input');
  const bioInput = document.getElementById('profile-bio');
  const hometownInput = document.getElementById('profile-hometown');
  const currentCityInput = document.getElementById('profile-currentcity');
  const favDestinationInput = document.getElementById('profile-favdestination');
  const bucketListInput = document.getElementById('profile-bucketlist');

  // Goal Inputs
  const goalsCurrentCount = document.getElementById('goals-current-count');
  const goalsProgressBar = document.getElementById('goals-progress-bar');
  const goalsTarget = document.getElementById('goals-target');

  // Theme presets & Toggles
  const themeSelect = document.getElementById('profile-theme-select');
  const darkModeToggle = document.getElementById('dark-mode-toggle');
  const logoutBtn = document.getElementById('profile-logout-btn');

  // Tab controller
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

  // Dark Mode Change listener
  darkModeToggle.addEventListener('change', () => {
    if (darkModeToggle.checked) {
      document.body.classList.add('dark');
      localStorage.setItem('darkMode', 'true');
    } else {
      document.body.classList.remove('dark');
      localStorage.setItem('darkMode', 'false');
    }
  });

  // Theme Select Presets change listener
  themeSelect.addEventListener('change', () => {
    // Remove old theme classes
    document.body.classList.remove('theme-coral', 'theme-ocean', 'theme-forest', 'theme-desert');
    const selected = themeSelect.value;
    document.body.classList.add(selected);
  });

  const loadProfile = async () => {
    try {
      const user = await API.get('/auth/me');
      
      displayName.textContent = user.username;
      displayEmail.textContent = user.email;
      usernameInput.value = user.username;
      bioInput.value = user.bio || '';
      hometownInput.value = user.homeTown || '';
      currentCityInput.value = user.currentCity || '';
      favDestinationInput.value = user.favoriteDestination || '';
      bucketListInput.value = user.bucketList ? user.bucketList.join(', ') : '';

      // Toggles
      darkModeToggle.checked = document.body.classList.contains('dark');
      themeSelect.value = user.themeSettings || 'theme-coral';
      document.getElementById('privacy-public').checked = user.privacySettings ? user.privacySettings.publicProfile : true;
      document.getElementById('notif-anniv').checked = user.notificationSettings ? user.notificationSettings.anniversaries : true;

      // Passcode Vault setup
      const hasVault = user.vaultPasscodeEnabled || false;
      document.getElementById('vault-passcode-toggle').checked = hasVault;
      document.getElementById('vault-passcode-setup').style.display = hasVault ? 'block' : 'none';
      if (user.vaultPin) {
        document.getElementById('vault-pin-val').value = user.vaultPin;
      }

      // Load Profile Avatar
      const serverRoot = API.baseUrl.endsWith('/api') ? API.baseUrl.slice(0, -4) : API.baseUrl;
      if (user.profilePhoto) {
        avatarImg.src = user.profilePhoto.startsWith('data:') ? user.profilePhoto : `${serverRoot}/uploads/${user.profilePhoto}`;
      } else {
        avatarImg.src = `https://api.dicebear.com/7.x/initials/svg?seed=${user.username}`;
      }

      // Load Cover Background
      if (user.coverPhoto) {
        const coverSrc = user.coverPhoto.startsWith('data:') ? user.coverPhoto : `${serverRoot}/uploads/${user.coverPhoto}`;
        coverBg.style.backgroundImage = `url('${coverSrc}')`;
      }

      // Load Session Logs
      renderSessionLogs(user.loginHistory || []);

      // Load Goals & Stats
      const stats = await API.get('/stats');
      const targetVal = user.travelGoals ? user.travelGoals.target : 10;
      goalsTarget.value = targetVal;
      goalsCurrentCount.textContent = stats.totalTrips;
      
      const pct = Math.min(100, Math.round((stats.totalTrips / targetVal) * 100));
      goalsProgressBar.style.width = `${pct}%`;

    } catch (err) {
      console.error(err);
      if (errorEl) {
        errorEl.textContent = 'Failed to load user profile.';
        errorEl.style.display = 'block';
      }
    }
  };

  // Render logins logs
  const renderSessionLogs = (logs) => {
    const list = document.getElementById('session-logs-list');
    if (!list) return;
    list.innerHTML = '';
    if (logs.length === 0) {
      list.innerHTML = '<tr><td colspan="3" style="text-align:center;">No sign-in records found.</td></tr>';
      return;
    }
    logs.forEach(log => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${new Date(log.date).toLocaleString()}</td>
        <td>${log.device || 'Unknown Client'}</td>
        <td>${log.ip || '127.0.0.1'}</td>
      `;
      list.appendChild(tr);
    });
  };

  // Disconnect other sessions logic
  const logoutDevicesBtn = document.getElementById('logout-devices-btn');
  if (logoutDevicesBtn) {
    logoutDevicesBtn.onclick = async () => {
      try {
        const confirmation = confirm('Disconnect all other devices?');
        if (!confirmation) return;
        
        const payload = new FormData();
        payload.append('disconnectOtherDevices', 'true');
        const user = await API.put('/auth/me', payload);
        renderSessionLogs(user.loginHistory || []);
        alert('Other sessions successfully disconnected.');
      } catch(e) {
        alert('Failed to disconnect other sessions.');
      }
    };
  }

  // Cover photo change triggers
  coverInput.addEventListener('change', async () => {
    const file = coverInput.files[0];
    if (!file) return;
    showSpinner();
    try {
      const compressedB64 = await fileToBase64(file, 900, 400);
      const payload = new FormData();
      payload.append('coverPhoto', file); // Sends file if live
      
      // Update locally immediately
      coverBg.style.backgroundImage = `url('${compressedB64}')`;
      
      await API.put('/auth/me', payload);
      hideSpinner();
      successEl.textContent = 'Cover photo updated!';
      successEl.style.display = 'block';
    } catch(e) {
      hideSpinner();
    }
  });

  // Vault Pin Toggle
  const vaultToggle = document.getElementById('vault-passcode-toggle');
  const vaultSetup = document.getElementById('vault-passcode-setup');
  vaultToggle.onchange = () => {
    vaultSetup.style.display = vaultToggle.checked ? 'block' : 'none';
  };

  // Submit profile settings
  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (errorEl) errorEl.style.display = 'none';
    if (successEl) successEl.style.display = 'none';

    const username = usernameInput.value.trim();
    const bio = bioInput.value.trim();
    const homeTown = hometownInput.value.trim();
    const currentCity = currentCityInput.value.trim();
    const favoriteDestination = favDestinationInput.value.trim();
    const bucketList = bucketListInput.value.trim();
    const themeSettings = themeSelect.value;
    const travelGoalsTarget = goalsTarget.value;
    const photoFile = photoInput.files[0];

    const formData = new FormData();
    formData.append('username', username);
    formData.append('bio', bio);
    formData.append('homeTown', homeTown);
    formData.append('currentCity', currentCity);
    formData.append('favoriteDestination', favoriteDestination);
    formData.append('bucketList', bucketList);
    formData.append('themeSettings', themeSettings);
    formData.append('travelGoalsTarget', travelGoalsTarget);
    
    // Privacy and notifications
    formData.append('publicProfile', document.getElementById('privacy-public').checked);
    formData.append('anniversaries', document.getElementById('notif-anniv').checked);

    // Passcode vault settings
    formData.append('vaultPasscodeEnabled', vaultToggle.checked);
    formData.append('vaultPin', document.getElementById('vault-pin-val').value);

    if (photoFile) {
      formData.append('profilePhoto', photoFile);
    }

    try {
      const response = await API.put('/auth/me', formData);
      
      // Update local storage session values
      localStorage.setItem('user', JSON.stringify(response));

      // Render updated fields
      displayName.textContent = response.username;
      
      const serverRoot = API.baseUrl.endsWith('/api') ? API.baseUrl.slice(0, -4) : API.baseUrl;
      if (response.profilePhoto) {
        avatarImg.src = response.profilePhoto.startsWith('data:') ? response.profilePhoto : `${serverRoot}/uploads/${response.profilePhoto}`;
        
        // Update navbar image
        const navImg = document.getElementById('nav-profile-photo');
        if (navImg) {
          navImg.src = avatarImg.src;
          navImg.style.display = 'inline-block';
        }
      }

      // Success feedback
      if (successEl) {
        successEl.textContent = 'Profile settings saved successfully!';
        successEl.style.display = 'block';
      }

      // Clear files upload
      photoInput.value = '';

      // Reload window to sync goals
      setTimeout(() => window.location.reload(), 800);

    } catch (err) {
      console.error(err);
      if (errorEl) {
        errorEl.textContent = err.message || 'Failed to update profile settings.';
        errorEl.style.display = 'block';
      }
    }
  });

  // Backup Download JSON
  document.getElementById('backup-download-btn').onclick = () => {
    const backupObj = {
      users: JSON.parse(localStorage.getItem('ls_users') || '[]'),
      trips: JSON.parse(localStorage.getItem('ls_trips') || '[]'),
      memories: JSON.parse(localStorage.getItem('ls_memories') || '[]')
    };
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backupObj, null, 2));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = `tripvault-backup-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    alert('Local database backup JSON downloaded successfully!');
  };

  // Backup Upload Trigger
  const restoreFile = document.getElementById('backup-restore-file');
  document.getElementById('backup-restore-trigger').onclick = () => restoreFile.click();
  
  restoreFile.onchange = () => {
    const file = restoreFile.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (data.users && data.trips && data.memories) {
          localStorage.setItem('ls_users', JSON.stringify(data.users));
          localStorage.setItem('ls_trips', JSON.stringify(data.trips));
          localStorage.setItem('ls_memories', JSON.stringify(data.memories));
          alert('Database restored successfully! Reloading...');
          window.location.reload();
        } else {
          alert('Invalid backup file format.');
        }
      } catch(err) {
        alert('Failed to parse backup JSON file.');
      }
    };
    reader.readAsText(file);
  };

  // Wire up Logout
  const logoutBtnProfile = document.getElementById('profile-logout-btn');
  if (logoutBtnProfile) {
    logoutBtnProfile.addEventListener('click', (e) => {
      e.preventDefault();
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = 'index.html';
    });
  }

  loadProfile();
});
