# 🚀 START HERE - OSCP-Style Pentest Lab

## Quick Setup (2 Minutes)

### Step 1: Install Dependencies

```bash
cd /home/gino.pepenella.adm/Projects/owasp-top10-vulnerable-app
npm install
```

**Note:** If you have issues with `node-pty` (terminal support), you can still use the app without it.

### Step 2: Start the Lab

**Option A: Enhanced OSCP-Style Version (RECOMMENDED)**
```bash
node app-enhanced.js
```

**Option B: Original Version**
```bash
node app.js
```

### Step 3: Open Browser

Navigate to: **http://localhost:3000**

You should see:
- 🖥️ Interactive terminal
- 🎯 10 objectives (flags)
- ✅ Secure code viewer
- 📊 Progress tracker

---

## 🎯 Your First Flag in 2 Minutes

### Quick Win: SQL Injection

1. Click the **"Vulnerabilities"** tab
2. Find **"A03: Injection"**
3. In the SQL Injection demo:
   - Username: `admin' OR '1'='1`
   - Password: `anything`
4. Click **Login**
5. **Flag appears! 🚩**

6. Go to **"Flags"** tab
7. Copy the flag (starts with `FLAG{...}`)
8. Paste and click **Submit**

**Congrats! First flag captured! 🎉**

---

## 📚 What to Do Next

### 1. Read the Mission Briefing
See **README-OSCP-LAB.md** for:
- All 10 flag locations
- Detailed exploitation guides
- Hints and solutions
- Learning objectives

### 2. Use the Terminal
Click **"Terminal"** tab and try:
```bash
help
hints
flags
```

### 3. Learn from Secure Code
Click **"✅ View Secure Code"** buttons to see:
- Vulnerable code vs. Secure code
- Side-by-side comparison
- Best practices
- Real fixes

### 4. Track Your Progress
Watch your progress bar fill up as you capture flags!

---

## 🐛 Troubleshooting

### Terminal Shows "node-pty not available"

**Solution:** Limited terminal mode still works, but for full terminal:

```bash
# Linux/Ubuntu:
sudo apt-get install -y build-essential python3

# macOS:
xcode-select --install

# Then reinstall:
npm install node-pty
```

### Port 3000 Already in Use

```bash
# Option 1: Kill the process
lsof -ti:3000 | xargs kill -9

# Option 2: Change port in app-enhanced.js
# Line 25: const PORT = 3001;
```

### Can't Find Flags

Check these hints:
- Look in server responses
- Check terminal output
- Try reading files in `/flags/` directory
- Some flags require chaining exploits

---

## 🎓 Two Versions Available

### 1. Enhanced OSCP-Style (`app-enhanced.js`) ⭐ RECOMMENDED

**Features:**
- Interactive web terminal
- Flag capture system
- Secure code comparison
- Progress tracking
- Modern hacker-themed UI

**Use this for:** Learning and practice like OSCP exam

### 2. Original Version (`app.js`)

**Features:**
- Simple web interface
- All vulnerabilities present
- Basic demos
- Original documentation

**Use this for:** Quick demos or teaching

---

## 📖 Documentation Guide

| File | Purpose |
|------|---------|
| **START-HERE.md** | This file - quick start |
| **README-OSCP-LAB.md** | Complete OSCP-style guide |
| **WALKTHROUGH.md** | Detailed exploitation steps |
| **README.md** | Original documentation |

---

## 🎯 Challenge Yourself

Try to capture all 10 flags in:
- ⭐ 8 hours (Beginner)
- ⭐⭐ 4 hours (Intermediate)
- ⭐⭐⭐ 2 hours (Advanced)
- ⭐⭐⭐⭐ 1 hour (Expert/OSCP-level)

---

## ⚠️ Remember

**THIS IS INTENTIONALLY VULNERABLE**
- Only use locally
- Never deploy to production
- Never expose to public networks
- Use for education only

---

## 🚀 Ready?

```bash
# Start the lab
node app-enhanced.js
```

**Then open:** http://localhost:3000

**Good luck, hacker! May the flags be with you! 🎯🔐**
