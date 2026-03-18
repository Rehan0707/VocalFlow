# VoiceOS - AI Voice-First Computer Interface

VoiceOS is a modern, Apple-style AI-powered voice assistant system that allows users to control apps and workflows using natural voice commands.

## Features
- **Voice Input**: Captures live audio and transcribes it (using OpenAI Whisper or a fallback mock).
- **AI Intent Understanding**: Processes commands with OpenAI GPT (or fallback) to extract structured intents (e.g., `send_email`, `open_app`).
- **Action Engine**: Executes specific actions based on the inferred intent.
- **Voice Output**: Speaks back responses (using OpenAI TTS or a fallback).
- **Modern UI**: Clean, glassmorphic design featuring dark/light mode and Framer Motion animations.

## Architecture
- **Frontend**: React, TypeScript, Vite, Tailwind CSS, Framer Motion
- **Backend**: Node.js, Express, Multer
- **AI Integrations**: OpenAI (Whisper, GPT-4, TTS)

## Project Structure
- `/voiceos-backend`: The Express server and AI integration layer.
- `/voiceos-frontend`: The React application with a modern VoiceOS UI.

## Getting Started

### 1. Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd voiceos-backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set your API keys. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   Add your `OPENAI_API_KEY`. (If none is provided, the backend falls back to mock responses so you can still test the UI).
4. Start the server:
   ```bash
   npm start
   ```
   *(Or just run `node server.js`)*

### 2. Frontend Setup
1. Navigate to the frontend directory:
   ```bash
   cd voiceos-frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
4. Open your browser to `http://localhost:5173`. Make sure to allow microphone permissions!

## Usage
1. Click the Mic button.
2. Say something like: *"Summarize this document and send it to my team."*
3. The UI will display your transcribed text, the inferred semantic intent (in JSON format), and play back the system's verbal response via synthesized speech.
