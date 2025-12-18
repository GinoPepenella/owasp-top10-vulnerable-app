#!/bin/bash

echo "
╔═══════════════════════════════════════════════════════════╗
║  OWASP Top 10 Penetration Testing Lab Setup              ║
║  OSCP-Style Training Environment                          ║
╚═══════════════════════════════════════════════════════════╝
"

# Check Node.js version
echo "[1/5] Checking Node.js version..."
if ! command -v node &> /dev/null; then
    echo "❌ Node.js not found. Please install Node.js 14+ first."
    echo "   Visit: https://nodejs.org/"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 14 ]; then
    echo "❌ Node.js version 14+ required. Current: $(node -v)"
    exit 1
fi

echo "✅ Node.js $(node -v) detected"

# Check npm
echo "[2/5] Checking npm..."
if ! command -v npm &> /dev/null; then
    echo "❌ npm not found."
    exit 1
fi
echo "✅ npm $(npm -v) detected"

# Install dependencies
echo "[3/5] Installing dependencies..."
npm install
if [ $? -ne 0 ]; then
    echo "❌ npm install failed. Trying without node-pty..."
    npm install --no-optional
fi

echo "✅ Dependencies installed"

# Create directories
echo "[4/5] Creating required directories..."
mkdir -p uploads files flags logs

echo "✅ Directories created"

# Check if enhanced or original
echo "[5/5] Setup complete!"
echo ""
echo "═════════════════════════════════════════════════════════"
echo "  Available Versions:"
echo "═════════════════════════════════════════════════════════"
echo ""
echo "  🎯 ENHANCED (OSCP-Style) - RECOMMENDED"
echo "     node app-enhanced.js"
echo ""
echo "     Features:"
echo "     • Interactive web terminal"
echo "     • Flag capture system (10 flags)"
echo "     • Secure code comparison"
echo "     • Progress tracking"
echo "     • Modern hacker UI"
echo ""
echo "  📚 ORIGINAL (Simple)"
echo "     node app.js"
echo ""
echo "     Features:"
echo "     • Basic web interface"
echo "     • All vulnerabilities"
echo "     • Simple demos"
echo ""
echo "═════════════════════════════════════════════════════════"
echo ""

# Ask which version to start
read -p "Which version do you want to start? (1=Enhanced, 2=Original, 0=Exit): " choice

case $choice in
    1)
        echo ""
        echo "Starting Enhanced OSCP-Style Lab..."
        echo "Open your browser to: http://localhost:3000"
        echo ""
        node app-enhanced.js
        ;;
    2)
        echo ""
        echo "Starting Original Lab..."
        echo "Open your browser to: http://localhost:3000"
        echo ""
        node app.js
        ;;
    0)
        echo ""
        echo "Setup complete! Start manually with:"
        echo "  node app-enhanced.js (OSCP-style)"
        echo "  node app.js (Original)"
        echo ""
        ;;
    *)
        echo "Invalid choice. Start manually with:"
        echo "  node app-enhanced.js (OSCP-style)"
        echo "  node app.js (Original)"
        ;;
esac
