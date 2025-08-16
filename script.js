// Global variables
let currentUser = null;
let messagesRef = null;
let usersRef = null;
let connectionRef = null;
let messageListener = null;
let userListener = null;

// DOM elements
const loginScreen = document.getElementById('loginScreen');
const chatScreen = document.getElementById('chatScreen');
const loadingScreen = document.getElementById('loadingScreen');
const errorScreen = document.getElementById('errorScreen');
const usernameInput = document.getElementById('usernameInput');
const joinButton = document.getElementById('joinButton');
const leaveButton = document.getElementById('leaveButton');
const messageInput = document.getElementById('messageInput');
const sendButton = document.getElementById('sendButton');
const messagesArea = document.getElementById('messagesArea');
const onlineCount = document.getElementById('onlineCount');
const errorMessage = document.getElementById('errorMessage');
const retryButton = document.getElementById('retryButton');

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

// Initialize the application
function initializeApp() {
    // Check if Firebase is initialized
    if (!window.firebaseDatabase) {
        showError('Firebase bağlantısı kurulamadı. Lütfen sayfayı yenileyin.');
        return;
    }

    setupEventListeners();
    
    // Focus on username input
    usernameInput.focus();
}

// Setup event listeners
function setupEventListeners() {
    // Join button click
    joinButton.addEventListener('click', joinChat);
    
    // Enter key in username input
    usernameInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            joinChat();
        }
    });
    
    // Leave button click
    leaveButton.addEventListener('click', leaveChat);
    
    // Send button click
    sendButton.addEventListener('click', sendMessage);
    
    // Enter key in message input
    messageInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });
    
    // Message input changes
    messageInput.addEventListener('input', function() {
        sendButton.disabled = this.value.trim() === '';
    });
    
    // Retry button click
    retryButton.addEventListener('click', function() {
        hideError();
        initializeApp();
    });
    
    // Handle page visibility changes
    document.addEventListener('visibilitychange', function() {
        if (currentUser && !document.hidden) {
            updateUserStatus(true);
        }
    });
    
    // Handle page unload
    window.addEventListener('beforeunload', function() {
        if (currentUser) {
            updateUserStatus(false);
        }
    });
}

// Join chat function
async function joinChat() {
    const username = usernameInput.value.trim();
    
    if (!username) {
        usernameInput.focus();
        return;
    }
    
    if (username.length < 2) {
        alert('Kullanıcı adı en az 2 karakter olmalıdır.');
        usernameInput.focus();
        return;
    }
    
    showLoading();
    
    try {
        // Check if username is already taken
        const usersSnapshot = await window.firebaseDatabase.ref('users').once('value');
        const users = usersSnapshot.val() || {};
        
        const isUsernameTaken = Object.values(users).some(user => 
            user.username.toLowerCase() === username.toLowerCase() && user.online
        );
        
        if (isUsernameTaken) {
            hideLoading();
            alert('Bu kullanıcı adı zaten kullanılıyor. Lütfen başka bir ad seçin.');
            usernameInput.focus();
            return;
        }
        
        // Create user object
        currentUser = {
            id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
            username: username,
            joinedAt: firebase.database.ServerValue.TIMESTAMP,
            online: true
        };
        
        // Initialize Firebase references
        messagesRef = window.firebaseDatabase.ref('messages');
        usersRef = window.firebaseDatabase.ref('users');
        
        // Add user to online users
        await usersRef.child(currentUser.id).set(currentUser);
        
        // Setup connection monitoring
        setupConnectionMonitoring();
        
        // Setup message listener
        setupMessageListener();
        
        // Setup users listener
        setupUsersListener();
        
        // Switch to chat screen
        hideLoading();
        showChatScreen();
        
        // Focus on message input
        messageInput.focus();
        
        // Send welcome message
        setTimeout(() => {
            addSystemMessage(`${username} sohbete katıldı! 👋`);
        }, 500);
        
    } catch (error) {
        console.error('Join chat error:', error);
        hideLoading();
        showError('Sohbete katılırken hata oluştu: ' + error.message);
    }
}

// Leave chat function
async function leaveChat() {
    if (!currentUser) return;
    
    try {
        showLoading();
        
        // Remove message listener
        if (messageListener) {
            messagesRef.off('child_added', messageListener);
        }
        
        // Remove user listener
        if (userListener) {
            usersRef.off('value', userListener);
        }
        
        // Remove user from online users
        await usersRef.child(currentUser.id).remove();
        
        // Send leave message
        addSystemMessage(`${currentUser.username} sohbeti terk etti! 👋`);
        
        // Reset variables
        currentUser = null;
        messagesRef = null;
        usersRef = null;
        messageListener = null;
        userListener = null;
        
        // Clear messages
        messagesArea.innerHTML = '<div class="welcome-message"><i class="fas fa-comments"></i><h3>TıkMesaj\'a Hoş Geldiniz!</h3><p>Gerçek zamanlı mesajlaşmaya başlayın</p></div>';
        
        // Reset form
        usernameInput.value = '';
        messageInput.value = '';
        sendButton.disabled = true;
        
        hideLoading();
        showLoginScreen();
        usernameInput.focus();
        
    } catch (error) {
        console.error('Leave chat error:', error);
        hideLoading();
        showError('Çıkış yaparken hata oluştu: ' + error.message);
    }
}

// Send message function
async function sendMessage() {
    const messageText = messageInput.value.trim();
    
    if (!messageText || !currentUser) return;
    
    try {
        sendButton.disabled = true;
        
        const message = {
            id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
            username: currentUser.username,
            userId: currentUser.id,
            text: messageText,
            timestamp: firebase.database.ServerValue.TIMESTAMP
        };
        
        // Add message to Firebase
        await messagesRef.push(message);
        
        // Clear input
        messageInput.value = '';
        messageInput.focus();
        
    } catch (error) {
        console.error('Send message error:', error);
        alert('Mesaj gönderilirken hata oluştu: ' + error.message);
    } finally {
        sendButton.disabled = false;
    }
}

// Setup message listener
function setupMessageListener() {
    if (!messagesRef) return;
    
    // Clear welcome message when first real message arrives
    let firstMessage = true;
    
    messageListener = messagesRef.limitToLast(50).on('child_added', function(snapshot) {
        const message = snapshot.val();
        if (message && message.username && message.text) {
            if (firstMessage) {
                // Clear welcome message
                const welcomeMsg = messagesArea.querySelector('.welcome-message');
                if (welcomeMsg) {
                    welcomeMsg.remove();
                }
                firstMessage = false;
            }
            
            addMessageToUI(message);
        }
    });
}

// Setup users listener
function setupUsersListener() {
    if (!usersRef) return;
    
    userListener = usersRef.on('value', function(snapshot) {
        const users = snapshot.val() || {};
        const onlineUsers = Object.values(users).filter(user => user.online);
        onlineCount.textContent = onlineUsers.length;
    });
}

// Setup connection monitoring
function setupConnectionMonitoring() {
    if (!currentUser) return;
    
    connectionRef = window.firebaseDatabase.ref('.info/connected');
    connectionRef.on('value', function(snapshot) {
        if (snapshot.val() === true) {
            // Update user status to online
            updateUserStatus(true);
            
            // Set up disconnect handler
            usersRef.child(currentUser.id).onDisconnect().remove();
        }
    });
}

// Update user status
async function updateUserStatus(online) {
    if (!currentUser || !usersRef) return;
    
    try {
        await usersRef.child(currentUser.id).update({
            online: online,
            lastSeen: firebase.database.ServerValue.TIMESTAMP
        });
    } catch (error) {
        console.error('Update user status error:', error);
    }
}

// Add message to UI
function addMessageToUI(message) {
    const messageElement = document.createElement('div');
    messageElement.className = `message ${message.userId === currentUser?.id ? 'own' : ''}`;
    
    const timestamp = typeof message.timestamp === 'number' ? 
        new Date(message.timestamp) : new Date();
    
    const timeString = timestamp.toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit'
    });
    
    messageElement.innerHTML = `
        <div class="message-info">
            <span class="message-username">${escapeHtml(message.username)}</span>
            <span class="message-time">${timeString}</span>
        </div>
        <div class="message-bubble">
            <div class="message-text">${escapeHtml(message.text)}</div>
        </div>
    `;
    
    messagesArea.appendChild(messageElement);
    
    // Scroll to bottom
    messagesArea.scrollTop = messagesArea.scrollHeight;
}

// Add system message
function addSystemMessage(text) {
    const messageElement = document.createElement('div');
    messageElement.className = 'message system';
    messageElement.style.textAlign = 'center';
    messageElement.style.margin = '1rem 0';
    messageElement.style.color = '#718096';
    messageElement.style.fontStyle = 'italic';
    messageElement.style.fontSize = '0.9rem';
    
    messageElement.textContent = text;
    messagesArea.appendChild(messageElement);
    
    // Scroll to bottom
    messagesArea.scrollTop = messagesArea.scrollHeight;
}

// Utility function to escape HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Screen management functions
function showLoginScreen() {
    loginScreen.classList.remove('hidden');
    chatScreen.classList.add('hidden');
    loadingScreen.classList.add('hidden');
    errorScreen.classList.add('hidden');
}

function showChatScreen() {
    loginScreen.classList.add('hidden');
    chatScreen.classList.remove('hidden');
    loadingScreen.classList.add('hidden');
    errorScreen.classList.add('hidden');
}

function showLoading() {
    loadingScreen.classList.remove('hidden');
}

function hideLoading() {
    loadingScreen.classList.add('hidden');
}

function showError(message) {
    errorMessage.textContent = message;
    errorScreen.classList.remove('hidden');
    loadingScreen.classList.add('hidden');
}

function hideError() {
    errorScreen.classList.add('hidden');
}

// Initialize send button as disabled
document.addEventListener('DOMContentLoaded', function() {
    if (sendButton) {
        sendButton.disabled = true;
    }
});