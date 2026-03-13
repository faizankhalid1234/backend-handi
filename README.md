# Handi API Backend Server (Node.js)

Node.js Express backend with MongoDB integration for card BIN lookup.

## Features

- ✅ MongoDB database integration
- ✅ Check database first, then call Handi API if not found
- ✅ Auto-save Handi API responses to MongoDB
- ✅ CORS enabled for frontend
- ✅ Express.js server

## Setup

1. Install dependencies:
```bash
cd backend
npm install
```

2. Run the server:
```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

Server will run on `http://localhost:5000`

## API Endpoints

### GET `/api/card/:bin`
Get card information by BIN (6 digits)

**Example:**
```
GET http://localhost:5000/api/card/535316
```

**Response:**
```json
{
  "scheme": "MASTERCARD",
  "type": "CREDIT",
  "tier": "PLATINUM MASTERCARD",
  "luhn": true,
  "issuer": "COMMONWEALTH BANK OF AUSTRALIA",
  "country": "Australia",
  "source": "database"
}
```

### GET `/health`
Health check endpoint

## Database Structure

Collection: `card_data`

Document structure:
```json
{
  "bin": "535316",
  "scheme": "MASTERCARD",
  "type": "CREDIT",
  "tier": "PLATINUM MASTERCARD",
  "luhn": true,
  "issuer": "COMMONWEALTH BANK OF AUSTRALIA",
  "country": "Australia",
  "created_at": "2026-02-16T10:30:00.000Z"
}
```

## Logic Flow

1. User requests card info with BIN
2. Backend checks MongoDB database
3. If found → return from database
4. If not found → call Handi API
5. Save response to MongoDB
6. Return formatted response
