document.addEventListener('DOMContentLoaded', () => {
  // Check if already authenticated
  if (localStorage.getItem('token')) {
    window.location.href = 'dashboard.html';
    return;
  }

  const signupForm = document.getElementById('signup-form');
  const loginForm = document.getElementById('login-form');
  const errorEl = document.getElementById('error-message');

  const showError = (msg) => {
    if (errorEl) {
      errorEl.textContent = msg;
      errorEl.style.display = 'block';
    }
  };

  if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (errorEl) errorEl.style.display = 'none';

      const username = document.getElementById('username').value.trim();
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;
      const photoFile = document.getElementById('profilePhoto').files[0];

      // Form Data is required for profile photo upload support
      const formData = new FormData();
      formData.append('username', username);
      formData.append('email', email);
      formData.append('password', password);
      if (photoFile) {
        formData.append('profilePhoto', photoFile);
      }

      try {
        const response = await API.post('/auth/signup', formData);
        
        // Save user session details
        localStorage.setItem('token', response.token);
        localStorage.setItem('user', JSON.stringify({
          _id: response._id,
          username: response.username,
          email: response.email,
          profilePhoto: response.profilePhoto
        }));
        
        window.location.href = 'dashboard.html';
      } catch (err) {
        showError(err.message || 'Signup encountered an error.');
      }
    });
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (errorEl) errorEl.style.display = 'none';

      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;

      try {
        const response = await API.post('/auth/login', { email, password });
        
        // Save user session details
        localStorage.setItem('token', response.token);
        localStorage.setItem('user', JSON.stringify({
          _id: response._id,
          username: response.username,
          email: response.email,
          profilePhoto: response.profilePhoto
        }));
        
        window.location.href = 'dashboard.html';
      } catch (err) {
        showError(err.message || 'Invalid email or password credentials.');
      }
    });
  }

  // Google Login Simulation
  const googleBtn = document.getElementById('google-login-btn');
  if (googleBtn) {
    googleBtn.addEventListener('click', async () => {
      showSpinner();
      setTimeout(async () => {
        try {
          // Register/Login a mock Google user
          const mockGoogleUser = {
            _id: 'usr_google_' + Date.now(),
            username: 'Google Explorer',
            email: 'google.explorer@gmail.com',
            profilePhoto: 'https://api.dicebear.com/7.x/initials/svg?seed=GoogleExplorer',
            coverPhoto: '',
            bio: 'Avid traveler. Google Sign-in enabled.',
            homeTown: 'Mountain View',
            currentCity: 'San Francisco',
            favoriteDestination: 'Kyoto, Japan',
            bucketList: ['Explore Rome', 'Climb Mount Fuji'],
            travelGoals: { target: 12, current: 1 },
            themeSettings: 'theme-ocean',
            privacySettings: { publicProfile: true, allowSharing: true },
            notificationSettings: { anniversaries: true, achievements: true },
            loginHistory: [{ date: new Date().toISOString(), device: 'Google Auth OAuth2', ip: '127.0.0.1' }],
            createdAt: new Date().toISOString()
          };

          // Save to local DB list so it persists offline
          const users = JSON.parse(localStorage.getItem('ls_users') || '[]');
          if (!users.some(u => u.email === mockGoogleUser.email)) {
            users.push(mockGoogleUser);
            localStorage.setItem('ls_users', JSON.stringify(users));
          }

          localStorage.setItem('token', 'mock_google_jwt_token');
          localStorage.setItem('user', JSON.stringify(mockGoogleUser));
          hideSpinner();
          window.location.href = 'dashboard.html';
        } catch(e) {
          hideSpinner();
          showError('Google Sign-in failed.');
        }
      }, 1000);
    });
  }

  // Forgot Password / OTP modal logic
  const forgotLink = document.getElementById('forgot-password-link');
  const forgotModal = document.getElementById('forgot-modal');
  const forgotClose = document.getElementById('forgot-close-btn');
  
  if (forgotLink && forgotModal) {
    forgotLink.addEventListener('click', (e) => {
      e.preventDefault();
      forgotModal.classList.add('active');
      document.getElementById('forgot-step-1').style.display = 'block';
      document.getElementById('forgot-step-2').style.display = 'none';
      if (errorEl) errorEl.style.display = 'none';
    });
  }

  if (forgotClose) {
    forgotClose.addEventListener('click', () => forgotModal.classList.remove('active'));
  }

  const sendOtpBtn = document.getElementById('send-otp-btn');
  if (sendOtpBtn) {
    sendOtpBtn.addEventListener('click', async () => {
      const email = document.getElementById('forgot-email').value.trim();
      if (!email) {
        alert('Please enter your email address.');
        return;
      }
      try {
        await API.post('/auth/forgot-password', { email });
        alert('Verification OTP sent to ' + email + '!\n(Simulated OTP is: 123456)');
        document.getElementById('forgot-step-1').style.display = 'none';
        document.getElementById('forgot-step-2').style.display = 'block';
      } catch (err) {
        alert('Failed to send OTP.');
      }
    });
  }

  const verifyOtpBtn = document.getElementById('verify-otp-btn');
  if (verifyOtpBtn) {
    verifyOtpBtn.addEventListener('click', async () => {
      const code = document.getElementById('otp-code').value.trim();
      const newPass = document.getElementById('forgot-new-pass').value;
      if (code !== '123456') {
        alert('Invalid OTP code. Please enter 123456.');
        return;
      }
      if (!newPass) {
        alert('Please enter a new password.');
        return;
      }
      try {
        await API.post('/auth/verify-otp', { code, newPass });
        alert('Password has been reset successfully! You can now log in.');
        forgotModal.classList.remove('active');
      } catch (err) {
        alert('Failed to verify OTP.');
      }
    });
  }
});
