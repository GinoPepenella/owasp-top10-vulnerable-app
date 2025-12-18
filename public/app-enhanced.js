// Initialize XTerm.js terminal
let term;
let socket;
let fitAddon;

// Initialize when page loads
document.addEventListener('DOMContentLoaded', () => {
    initTerminal();
    loadProgress();
    checkCurrentUser();
    updateObjectives();
});

// ========================================
// Terminal Management
// ========================================

function initTerminal() {
    term = new Terminal({
        cursorBlink: true,
        fontSize: 14,
        fontFamily: 'Menlo, Monaco, "Courier New", monospace',
        theme: {
            background: '#1e1e1e',
            foreground: '#d4d4d4',
            cursor: '#00ff00',
            selection: '#3a3a3a'
        },
        rows: 30,
        cols: 100
    });

    fitAddon = new FitAddon.FitAddon();
    term.loadAddon(fitAddon);

    const terminalElement = document.getElementById('terminal');
    term.open(terminalElement);
    fitAddon.fit();

    connectTerminal();

    // Handle window resize
    window.addEventListener('resize', () => {
        fitAddon.fit();
    });
}

function connectTerminal() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/terminal`;

    socket = new WebSocket(wsUrl);

    socket.onopen = () => {
        console.log('Terminal connected');
        term.write('\r\n');
    };

    socket.onmessage = (event) => {
        term.write(event.data);
    };

    socket.onerror = (error) => {
        term.write('\r\n[Error] Terminal connection failed\r\n');
        console.error('WebSocket error:', error);
    };

    socket.onclose = () => {
        term.write('\r\n[Disconnected] Connection closed\r\n');
    };

    // Send input from terminal to server
    term.onData((data) => {
        if (socket.readyState === WebSocket.OPEN) {
            socket.send(data);
        }
    });
}

function clearTerminal() {
    term.clear();
}

function reconnectTerminal() {
    if (socket) {
        socket.close();
    }
    setTimeout(() => {
        connectTerminal();
    }, 100);
}

// ========================================
// Tab Management
// ========================================

function switchTab(tabName) {
    // Hide all tabs
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    // Show selected tab
    document.getElementById(`${tabName}-tab`).classList.add('active');
    event.target.classList.add('active');

    // Fit terminal when switching to terminal tab
    if (tabName === 'terminal' && fitAddon) {
        setTimeout(() => fitAddon.fit(), 100);
    }
}

// ========================================
// Progress Tracking
// ========================================

async function loadProgress() {
    try {
        const response = await fetch('/api/progress');
        const data = await response.json();

        // Update stats
        document.getElementById('flags-captured').textContent = `${data.capturedFlags}/${data.totalFlags}`;
        document.getElementById('progress-percent').textContent = `${data.progress}%`;

        // Update progress bar
        const progressBar = document.getElementById('progress-bar');
        progressBar.style.width = `${data.progress}%`;

        // Update captured flags list
        updateCapturedFlagsList(data.flags);

        // Update objectives
        updateObjectives(data.flags);
    } catch (error) {
        console.error('Failed to load progress:', error);
    }
}

function updateCapturedFlagsList(flags) {
    const container = document.getElementById('capturedFlagsList');
    if (!flags || flags.length === 0) {
        container.innerHTML = '<p class="no-flags">No flags captured yet. Start hacking!</p>';
        return;
    }

    container.innerHTML = flags.map(flag => `
        <div class="captured-flag-item">
            <span class="flag-icon">🚩</span>
            <div class="flag-info">
                <strong>${flag.flag_name}</strong>
                <div class="flag-value">${flag.flag_value}</div>
                <small>${new Date(flag.captured_at).toLocaleString()}</small>
            </div>
        </div>
    `).join('');
}

function updateObjectives(capturedFlags = []) {
    const capturedNames = capturedFlags.map(f => f.flag_name);

    document.querySelectorAll('.objective-item').forEach(item => {
        const flagName = item.dataset.flag;
        if (capturedNames.includes(flagName)) {
            item.classList.add('completed');
            item.querySelector('.objective-icon').textContent = '✓';
        }
    });
}

// ========================================
// Flag Submission
// ========================================

async function submitFlag() {
    const flagInput = document.getElementById('flagInput');
    const flag = flagInput.value.trim();
    const messageDiv = document.getElementById('flagMessage');

    if (!flag) {
        showFlagMessage('Please enter a flag', 'error');
        return;
    }

    try {
        const response = await fetch('/api/submit-flag', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ flag })
        });

        const data = await response.json();

        if (data.success) {
            showFlagMessage(`✅ ${data.message} (${data.totalCaptured}/${data.totalFlags})`, 'success');
            flagInput.value = '';
            loadProgress(); // Refresh progress
            playSuccessSound();
        } else {
            showFlagMessage(`❌ ${data.message}`, 'error');
        }
    } catch (error) {
        showFlagMessage('❌ Submission failed', 'error');
        console.error(error);
    }
}

function showFlagMessage(message, type) {
    const messageDiv = document.getElementById('flagMessage');
    messageDiv.textContent = message;
    messageDiv.className = `flag-message ${type}`;
    messageDiv.style.display = 'block';

    setTimeout(() => {
        messageDiv.style.display = 'none';
    }, 5000);
}

function playSuccessSound() {
    // Optional: Add sound effect
}

// ========================================
// Secure Code Viewer
// ========================================

async function showSecureCode(vulnerability) {
    try {
        const response = await fetch(`/api/secure-code/${vulnerability}`);
        const data = await response.json();

        if (data) {
            document.getElementById('modalTitle').textContent = data.title;
            document.getElementById('vulnerableCode').textContent = data.vulnerable;
            document.getElementById('secureCode').textContent = data.secure;
            document.getElementById('explanation').textContent = data.explanation;

            document.getElementById('secureCodeModal').style.display = 'block';
        }
    } catch (error) {
        console.error('Failed to load secure code:', error);
    }
}

function closeSecureCodeModal() {
    document.getElementById('secureCodeModal').style.display = 'none';
}

function switchCodeTab(tabName) {
    document.querySelectorAll('.code-tab-content').forEach(tab => {
        tab.classList.remove('active');
    });

    document.querySelectorAll('.code-tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    document.getElementById(`${tabName}Tab`).classList.add('active');
    event.target.classList.add('active');
}

async function loadSecureCode() {
    const select = document.getElementById('secureCodeSelect');
    const vulnerability = select.value;

    if (!vulnerability) return;

    try {
        const response = await fetch(`/api/secure-code/${vulnerability}`);
        const data = await response.json();

        const container = document.getElementById('secureCodeDisplay');
        container.innerHTML = `
            <h3>${data.title}</h3>

            <div class="code-comparison-grid">
                <div class="code-section vulnerable-section">
                    <h4>❌ Vulnerable Code</h4>
                    <pre><code>${escapeHtml(data.vulnerable)}</code></pre>
                </div>

                <div class="code-section secure-section">
                    <h4>✅ Secure Code</h4>
                    <pre><code>${escapeHtml(data.secure)}</code></pre>
                </div>
            </div>

            <div class="explanation-section">
                <h4>📚 Explanation & Best Practices</h4>
                <pre>${escapeHtml(data.explanation)}</pre>
            </div>
        `;
    } catch (error) {
        console.error('Failed to load secure code:', error);
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ========================================
// Vulnerability Exploits
// ========================================

async function getUserData() {
    const userId = document.getElementById('userId').value;
    try {
        const response = await fetch(`/api/user/${userId}`);
        const data = await response.json();
        displayResult('userData', data, !response.ok);

        // Check for flag
        if (data.flag) {
            showFlagMessage(`Flag found: ${data.flag}`, 'success');
        }
    } catch (error) {
        displayResult('userData', error.message, true);
    }
}

async function readFile() {
    const filename = document.getElementById('filename').value;
    try {
        const response = await fetch(`/api/file?name=${encodeURIComponent(filename)}`);
        const data = await response.text();
        displayResult('fileContent', data, !response.ok);

        // Check for flag
        if (data.includes('FLAG{')) {
            const flag = data.match(/FLAG\{[^}]+\}/);
            if (flag) {
                showFlagMessage(`Flag found: ${flag[0]}`, 'success');
            }
        }
    } catch (error) {
        displayResult('fileContent', error.message, true);
    }
}

async function login() {
    const username = document.getElementById('loginUsername').value;
    const password = document.getElementById('loginPassword').value;

    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();
        displayResult('loginResult', data, !response.ok);

        if (data.success) {
            checkCurrentUser();
        }

        if (data.flag) {
            showFlagMessage(`Flag captured: ${data.flag}`, 'success');
            loadProgress();
        }
    } catch (error) {
        displayResult('loginResult', error.message, true);
    }
}

async function pingHost() {
    const host = document.getElementById('pingHost').value;

    try {
        const response = await fetch('/api/ping', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ host })
        });

        const data = await response.json();
        displayResult('pingResult', data.output, !response.ok);

        if (data.output && data.output.includes('FLAG{')) {
            const flag = data.output.match(/FLAG\{[^}]+\}/);
            if (flag) {
                showFlagMessage(`Flag found: ${flag[0]}`, 'success');
            }
        }
    } catch (error) {
        displayResult('pingResult', error.message, true);
    }
}

async function parseXML() {
    const xml = document.getElementById('xmlInput').value;

    try {
        const response = await fetch('/api/parse-xml', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ xml })
        });

        const data = await response.json();
        displayResult('xmlResult', data, !response.ok);

        if (data.flag) {
            showFlagMessage(`Flag captured: ${data.flag}`, 'success');
            loadProgress();
        }
    } catch (error) {
        displayResult('xmlResult', error.message, true);
    }
}

async function deserialize() {
    const data = document.getElementById('deserializeData').value;

    try {
        const response = await fetch('/api/deserialize', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ data })
        });

        const result = await response.json();
        displayResult('deserializeResult', result, !response.ok);

        if (result.flag) {
            showFlagMessage(`Flag captured: ${result.flag}`, 'success');
            loadProgress();
        }
    } catch (error) {
        displayResult('deserializeResult', error.message, true);
    }
}

async function updateProfile() {
    const userId = document.getElementById('updateUserId').value;
    const role = document.getElementById('updateRole').value;
    const email = document.getElementById('updateEmail').value;

    try {
        const response = await fetch('/api/update-profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId, role, email })
        });

        const data = await response.json();
        displayResult('updateResult', data, !response.ok);

        if (data.flag) {
            showFlagMessage(`Flag captured: ${data.flag}`, 'success');
            loadProgress();
        }
    } catch (error) {
        displayResult('updateResult', error.message, true);
    }
}

async function fetchUrl() {
    const url = document.getElementById('fetchUrl').value;

    try {
        const response = await fetch('/api/fetch-url', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url })
        });

        const data = await response.json();
        displayResult('fetchResult', data, !response.ok);

        if (data.flag) {
            showFlagMessage(`Flag captured: ${data.flag}`, 'success');
            loadProgress();
        }
    } catch (error) {
        displayResult('fetchResult', error.message, true);
    }
}

// ========================================
// Helper Functions
// ========================================

function displayResult(elementId, data, isError = false) {
    const element = document.getElementById(elementId);
    if (typeof data === 'object') {
        element.textContent = JSON.stringify(data, null, 2);
    } else {
        element.textContent = data;
    }
    element.className = isError ? 'output error' : 'output success';
}

async function checkCurrentUser() {
    try {
        const response = await fetch('/api/current-user');
        if (response.ok) {
            const user = await response.json();
            document.getElementById('current-user').textContent = user.username;
        } else {
            document.getElementById('current-user').textContent = 'Guest';
        }
    } catch (error) {
        document.getElementById('current-user').textContent = 'Guest';
    }
}

function showHints() {
    alert(`
💡 Exploitation Hints:

SQL Injection:
  Username: admin' OR '1'='1
  Password: anything

Command Injection:
  Host: localhost; cat /etc/passwd
  Host: localhost && whoami

Path Traversal:
  File: ../flags/user_flag.txt
  File: ../app-enhanced.js

IDOR:
  Try User IDs: 1, 2, 3, 4

SSRF:
  URL: http://localhost:3000/api/admin/users

Deserialization:
  {"admin":true,"username":"hacker"}

Mass Assignment:
  Set role to "admin"

XXE:
  <!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>

Good luck hacker!
    `);
}

function resetProgress() {
    if (confirm('Are you sure you want to reset your progress? All captured flags will be lost.')) {
        // This would need a backend endpoint to reset progress
        location.reload();
    }
}

function generateReport() {
    window.open('/api/progress', '_blank');
}

// Close modal when clicking outside
window.onclick = function(event) {
    const modal = document.getElementById('secureCodeModal');
    if (event.target == modal) {
        closeSecureCodeModal();
    }
}

// Handle Enter key in flag input
document.addEventListener('DOMContentLoaded', () => {
    const flagInput = document.getElementById('flagInput');
    if (flagInput) {
        flagInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                submitFlag();
            }
        });
    }
});
