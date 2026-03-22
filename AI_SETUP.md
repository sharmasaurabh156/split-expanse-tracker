# AI Voice Assistant Setup Guide

## Overview
The Split Expense Tracker now includes an AI-powered voice assistant using Groq API and Llama model.

## Features
- 🎙️ Voice input recognition
- 🤖 AI-powered command processing
- 💰 Add expenses via voice
- 👥 Create groups with voice commands
- 📊 Manage finances hands-free
- 🔊 Audio feedback

## Setup Instructions

### 1. Get Groq API Keygit init
1. Visit https://console.groq.com/
2. Sign up for a free account
3. Navigate to API Keys section
4. Generate a new API key
5. Copy the API key

### 2. Configure Environment Variables
1. Open `.env` file in the project root
2. Replace `your_groq_api_key_here` with your actual Groq API key:
   ```
   GROQ_API_KEY=your_actual_api_key_here
   NODE_ENV=development
   PORT=3000
   ```

### 3. Install Dependencies
Dependencies are already installed:
- groq-sdk - For Groq API integration
- axios - For HTTP requests
- dotenv - For environment variables

### 4. Access AI Assistant
1. Start the application: `npm start`
2. Log in to your account
3. Click "🤖 AI Assistant" in the navbar
4. Allow microphone permissions when prompted

## Voice Commands

### Add Expenses
- "Add 500 rupees for groceries"
- "Add income of 50000"
- "Log an expense of 200 for books"
- "Record a payment of 1500 for utilities"

### Create Groups
- "Create a group called Trip"
- "Create group Party with Alice and Bob"
- "Make a new group for vacation expenses"

### Add Shared Expenses
- "Add shared expense of 3000 in Trip group"
- "Split 1500 among group members for dinner"

## How It Works

### Flow:
1. User clicks microphone button
2. Browser captures voice input (Web Speech API)
3. Text is sent to Groq Llama model for processing
4. AI determines the action (ADD_EXPENSE, CREATE_GROUP, etc.)
5. Backend executes the action
6. User gets audio + visual confirmation

### Supported Actions:
- **ADD_EXPENSE** - Add personal expenses or income
- **CREATE_GROUP** - Create expense sharing groups
- **ADD_GROUP_MEMBER** - Add members to groups
- **ADD_SHARED_EXPENSE** - Add expenses to groups for splitting

## Browser Compatibility
- Chrome/Edge: Full support ✅
- Firefox: Full support ✅
- Safari: Partial support ⚠️
- Requires HTTPS for production (HTTP works locally)

## Troubleshooting

### Microphone not working
- Check browser permissions (Settings > Privacy > Microphone)
- Ensure HTTPS is enabled in production
- Try a different browser

### AI not responding
- Verify Groq API key is correct in `.env`
- Check that you have API quota remaining
- Network connection must be active

### Commands not being recognized
- Speak clearly and distinctly
- Use natural English sentences
- Try simpler, shorter commands first
- Examples: "Add 500 for food" instead of "Please add a transaction of five hundred rupees for some groceries"

## Model Information
- **Model**: llama2-70b-4096 (Groq optimized)
- **Alternative**: llama2-70b-4096 (if llama 8.1b unavailable)
- **Temperature**: 0.3 (deterministic responses)
- **Max Tokens**: 500

## API Endpoints

### POST /api/ai/process-command
Process a voice command
```json
{
  "command": "Add 500 for groceries"
}
```

Response:
```json
{
  "success": true,
  "message": "Expense added: ₹500 for groceries",
  "actionResult": {...}
}
```

## Notes
- Commands are processed on the backend for security
- User authentication is required
- All transactions are attributed to the logged-in user
- Voice transcription is processed locally in the browser
- Only the text command is sent to Groq API

## Future Enhancements
- [ ] Multi-language support
- [ ] Custom voice command training
- [ ] Advanced financial insights via AI
- [ ] Natural language bill splitting instructions
- [ ] Scheduled expense reminders via voice

---

For more information or issues, contact support.
