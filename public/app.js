// Utility function to display results
function displayResult(elementId, data, isError = false) {
    const element = document.getElementById(elementId);
    if (typeof data === 'object') {
        element.textContent = JSON.stringify(data, null, 2);
    } else {
        element.textContent = data;
    }
    element.className = isError ? 'output error' : 'output success';
}

// Navigation
function showSection(sectionId) {
    const sections = document.querySelectorAll('.vuln-section');
    sections.forEach(section => section.style.display = 'none');
    document.getElementById(sectionId).style.display = 'block';

    // Update active button
    const buttons = document.querySelectorAll('.nav-btn');
    buttons.forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
}

// Check current user
async function checkCurrentUser() {
    try {
        const response = await fetch('/api/current-user');
        if (response.ok) {
            const user = await response.json();
            document.getElementById('user-info').innerHTML = `
                <span>Logged in as: <strong>${user.username}</strong> (${user.role})</span>
                <button onclick="logout()" class="logout-btn">Logout</button>
            `;
        }
    } catch (error) {
        console.log('Not logged in');
    }
}

async function logout() {
    await fetch('/api/logout');
    document.getElementById('user-info').innerHTML = '';
    alert('Logged out successfully');
}

// A01: Broken Access Control
async function getUserData() {
    const userId = document.getElementById('userId').value;
    try {
        const response = await fetch(`/api/user/${userId}`);
        const data = await response.json();
        displayResult('userData', data, !response.ok);
    } catch (error) {
        displayResult('userData', error.message, true);
    }
}

async function getAdminUsers() {
    try {
        const response = await fetch('/api/admin/users');
        const data = await response.json();
        displayResult('adminUsers', data, !response.ok);
    } catch (error) {
        displayResult('adminUsers', error.message, true);
    }
}

async function readFile() {
    const filename = document.getElementById('filename').value;
    try {
        const response = await fetch(`/api/file?name=${encodeURIComponent(filename)}`);
        const data = await response.text();
        displayResult('fileContent', data, !response.ok);
    } catch (error) {
        displayResult('fileContent', error.message, true);
    }
}

// A02: Cryptographic Failures
async function processPayment() {
    const creditCard = document.getElementById('creditCard').value;
    const cvv = document.getElementById('cvv').value;
    const amount = document.getElementById('amount').value;

    try {
        const response = await fetch('/api/payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ creditCard, cvv, amount })
        });
        const data = await response.json();
        displayResult('paymentResult', data, !response.ok);
    } catch (error) {
        displayResult('paymentResult', error.message, true);
    }
}

async function generateToken() {
    const username = document.getElementById('tokenUsername').value;
    try {
        const response = await fetch(`/api/generate-token?username=${encodeURIComponent(username)}`);
        const data = await response.json();
        displayResult('tokenResult', data, !response.ok);
    } catch (error) {
        displayResult('tokenResult', error.message, true);
    }
}

// A03: Injection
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
        if (response.ok) {
            checkCurrentUser();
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
    } catch (error) {
        displayResult('xmlResult', error.message, true);
    }
}

// A04: Insecure Design
async function resetPassword() {
    const email = document.getElementById('resetEmail').value;

    try {
        const response = await fetch('/api/reset-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
        });
        const data = await response.json();
        displayResult('resetResult', data, !response.ok);
    } catch (error) {
        displayResult('resetResult', error.message, true);
    }
}

async function recoverAccount() {
    const username = document.getElementById('recoverUsername').value;
    const mothersMaidenName = document.getElementById('maidenName').value;

    try {
        const response = await fetch('/api/recover-account', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, mothersMaidenName })
        });
        const data = await response.json();
        displayResult('recoverResult', data, !response.ok);
    } catch (error) {
        displayResult('recoverResult', error.message, true);
    }
}

// A05: Security Misconfiguration
async function debugQuery() {
    const query = document.getElementById('debugQuery').value;

    try {
        const response = await fetch(`/api/debug?query=${encodeURIComponent(query)}`);
        const data = await response.json();
        displayResult('debugResult', data, !response.ok);
    } catch (error) {
        displayResult('debugResult', error.message, true);
    }
}

async function adminLogin() {
    const username = document.getElementById('adminUsername').value;
    const password = document.getElementById('adminPassword').value;

    try {
        const response = await fetch('/api/admin-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await response.json();
        displayResult('adminLoginResult', data, !response.ok);
    } catch (error) {
        displayResult('adminLoginResult', error.message, true);
    }
}

async function listFiles() {
    try {
        const response = await fetch('/api/list-files');
        const data = await response.json();
        displayResult('filesList', data, !response.ok);
    } catch (error) {
        displayResult('filesList', error.message, true);
    }
}

// A06: Vulnerable and Outdated Components
async function getComponentInfo() {
    try {
        const response = await fetch('/api/component-info');
        const data = await response.json();
        displayResult('componentInfo', data, !response.ok);
    } catch (error) {
        displayResult('componentInfo', error.message, true);
    }
}

// A07: Identification and Authentication Failures
async function register() {
    const username = document.getElementById('regUsername').value;
    const password = document.getElementById('regPassword').value;
    const email = document.getElementById('regEmail').value;

    try {
        const response = await fetch('/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, email })
        });
        const data = await response.json();
        displayResult('regResult', data, !response.ok);
    } catch (error) {
        displayResult('regResult', error.message, true);
    }
}

async function getSessionId() {
    try {
        const response = await fetch('/api/get-session-id');
        const data = await response.json();
        displayResult('sessionId', data, !response.ok);
    } catch (error) {
        displayResult('sessionId', error.message, true);
    }
}

async function attemptLogin() {
    const username = document.getElementById('bruteUsername').value;
    const password = document.getElementById('brutePassword').value;

    try {
        const response = await fetch('/api/login-unsafe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await response.json();
        displayResult('bruteResult', data, !response.ok);
    } catch (error) {
        displayResult('bruteResult', error.message, true);
    }
}

// A08: Software and Data Integrity Failures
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
    } catch (error) {
        displayResult('updateResult', error.message, true);
    }
}

async function checkUpdate() {
    try {
        const response = await fetch('/api/update-check');
        const data = await response.json();
        displayResult('updateCheck', data, !response.ok);
    } catch (error) {
        displayResult('updateCheck', error.message, true);
    }
}

// A09: Security Logging and Monitoring Failures
async function deleteUser() {
    const userId = document.getElementById('deleteUserId').value;

    if (!confirm(`Are you sure you want to delete user ${userId}?`)) {
        return;
    }

    try {
        const response = await fetch('/api/delete-user', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId })
        });
        const data = await response.json();
        displayResult('deleteResult', data, !response.ok);
    } catch (error) {
        displayResult('deleteResult', error.message, true);
    }
}

async function performAdminAction() {
    const action = document.getElementById('adminActionType').value;
    const target = document.getElementById('adminActionTarget').value;

    try {
        const response = await fetch('/api/admin-action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, target })
        });
        const data = await response.json();
        displayResult('adminActionResult', data, !response.ok);
    } catch (error) {
        displayResult('adminActionResult', error.message, true);
    }
}

// A10: Server-Side Request Forgery (SSRF)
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
    } catch (error) {
        displayResult('fetchResult', error.message, true);
    }
}

async function proxyRequest() {
    const target = document.getElementById('proxyTarget').value;

    try {
        const response = await fetch(`/api/proxy?target=${encodeURIComponent(target)}`);
        const data = await response.text();
        displayResult('proxyResult', data, false);
    } catch (error) {
        displayResult('proxyResult', error.message, true);
    }
}

async function triggerWebhook() {
    const callbackUrl = document.getElementById('callbackUrl').value;
    const data = document.getElementById('webhookData').value;

    try {
        const response = await fetch('/api/webhook', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ callbackUrl, data: JSON.parse(data) })
        });
        const result = await response.json();
        displayResult('webhookResult', result, !response.ok);
    } catch (error) {
        displayResult('webhookResult', error.message, true);
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    checkCurrentUser();
    showSection('a01');
});
