#!/bin/bash

# Development script for Open Data Diff

set -e

echo "🚀 Starting Open Data Diff development environment..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js first."
    exit 1
fi

# Check if Rust is installed
if ! command -v cargo &> /dev/null; then
    echo "❌ Rust is not installed. Please install Rust first."
    exit 1
fi

# Install main dependencies
echo "📦 Installing main dependencies..."
npm install

# Install sidecar dependencies
echo "📦 Installing sidecar dependencies..."
cd sidecar
npm install
cd ..

# Build sidecar
echo "🔨 Building sidecar..."
npm run sidecar:build

# Check if Tauri CLI is installed
if ! command -v cargo tauri &> /dev/null; then
    echo "📦 Installing Tauri CLI..."
    cargo install tauri-cli
fi

echo "✅ Setup complete! Starting development server..."
echo ""
echo "🌐 Frontend will be available at: http://localhost:1420"
echo "🔧 Sidecar API will be available at: http://localhost:3001"
echo ""

# Start development
npm run tauri:dev
