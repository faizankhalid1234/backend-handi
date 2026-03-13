const express = require('express');
const cors = require('cors');
const { MongoClient } = require('mongodb');
const axios = require('axios');

const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Configuration
const MONGODB_URI = "mongodb+srv://fk5095129_db_user:Vq8NcvPswZwsM5L7@cluster0.582prmq.mongodb.net/";
const DATABASE_NAME = "handi_api_db";
const COLLECTION_NAME = "card_data";

// Handi API Configuration
const HANDI_API_KEY = 'PUB-0YNm2r8MDXYc3JWVNQg7GLx6Uz9';
const HANDI_API_URL = 'https://data.handyapi.com/bin';

// MongoDB connection
let db;
let collection;
let mongoClient;

async function connectToMongoDB() {
  try {
    console.log('🔄 Connecting to MongoDB...');
    mongoClient = new MongoClient(MONGODB_URI);
    await mongoClient.connect();
    db = mongoClient.db(DATABASE_NAME);
    collection = db.collection(COLLECTION_NAME);
    
    // Test connection
    await db.admin().ping();
    console.log('✅ Connected to MongoDB successfully');
    console.log(`📊 Database: ${DATABASE_NAME}, Collection: ${COLLECTION_NAME}`);
    return true;
  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message);
    console.error('Full error:', error);
    return false;
  }
}

// Ensure MongoDB connection before starting server
async function startServer() {
  const connected = await connectToMongoDB();
  
  if (!connected) {
    console.log('⚠️ Starting server without MongoDB connection. Some features may not work.');
  }
  
  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📡 MongoDB Status: ${connected ? 'Connected' : 'Disconnected'}`);
  });
}

// Start server with MongoDB connection
startServer();

// Routes
app.get('/', (req, res) => {
  res.json({
    message: 'Handi API Backend Server',
    status: 'running',
    endpoints: {
      '/api/card/:bin': 'GET - Get card information by BIN'
    }
  });
});

app.get('/api/card/:bin', async (req, res) => {
  try {
    const bin = req.params.bin;

    // Validate BIN length
    if (!bin || bin.length !== 6) {
      return res.status(400).json({
        error: 'BIN must be exactly 6 digits'
      });
    }

    // Check if MongoDB is connected and card exists in database
    if (collection) {
      try {
        const cardData = await collection.findOne({ bin: bin });
        
        if (cardData) {
          // Remove MongoDB _id field
          delete cardData._id;
          console.log(`✅ Found card ${bin} in database`);
          
          // Helper function to convert country to string
          const getCountryString = (country) => {
            if (!country) return '';
            if (typeof country === 'string') return country;
            if (typeof country === 'object') {
              // If country is an object, try to get name or code
              return country.name || country.Name || country.NAME || 
                     country.code || country.Code || country.CODE ||
                     country.country || country.Country || 
                     JSON.stringify(country);
            }
            return String(country);
          };
          
          return res.json({
            scheme: String(cardData.scheme || ''),
            type: String(cardData.type || ''),
            tier: String(cardData.tier || ''),
            luhn: Boolean(cardData.luhn || false),
            issuer: String(cardData.issuer || ''),
            country: getCountryString(cardData.country),
            source: 'database'
          });
        }
      } catch (dbError) {
        console.error('⚠️ Database query error:', dbError.message);
      }
    } else {
      console.log('⚠️ MongoDB not connected, skipping database check');
    }

    // Card not in database, call Handi API
    console.log(`🔍 Card ${bin} not in database, calling Handi API...`);

    try {
      const response = await axios.get(`${HANDI_API_URL}/${bin}`, {
        headers: {
          'x-api-key': HANDI_API_KEY,
          'Accept': 'application/json'
        },
        timeout: 10000
      });

      const data = response.data;
      console.log(`📦 Raw Handi API Response:`, JSON.stringify(data, null, 2));
      console.log(`📋 Response keys:`, Object.keys(data || {}));

      // Format response based on Handi API structure
      const formattedData = {
        bin: bin,
        scheme: '',
        type: '',
        tier: '',
        luhn: false,
        issuer: '',
        country: '',
        created_at: new Date().toISOString()
      };

      // Handle different response formats - check all possible field names
      if (typeof data === 'object' && data !== null) {
        // Map all possible field variations
        formattedData.scheme = String(
          data.Scheme || data.scheme || data.SCHEME || 
          data.card?.scheme || data.Card?.Scheme || ''
        );
        
        formattedData.type = String(
          data.Type || data.type || data.TYPE || 
          data.card?.type || data.Card?.Type || ''
        );
        
        // Handle tier - check multiple possible fields
        formattedData.tier = String(
          data.Tier || data.tier || data.TIER || 
          data.card?.tier || data.Card?.Tier ||
          data.level || data.Level || data.LEVEL ||
          data.card_level || data.Card_Level ||
          ''
        );
        
        // Luhn can be boolean or string
        if (data.Luhn !== undefined) {
          formattedData.luhn = Boolean(data.Luhn);
        } else if (data.luhn !== undefined) {
          formattedData.luhn = Boolean(data.luhn);
        } else if (data.LUHN !== undefined) {
          formattedData.luhn = Boolean(data.LUHN);
        } else {
          formattedData.luhn = false;
        }
        
        formattedData.issuer = String(
          data.Name || data.name || data.NAME ||
          data.ISD || data.isd || data.ISD ||
          data.Issuer || data.issuer || data.ISSUER ||
          data.Bank || data.bank || data.BANK ||
          data['Issuer/Bank'] || data['issuer/bank'] ||
          data.card?.issuer || data.Card?.Issuer ||
          data.card?.bank || data.Card?.Bank || ''
        );
        
        // Handle country - can be string or object
        const countryValue = data.Cont || data.cont || data.CONT ||
                            data.Country || data.country || data.COUNTRY ||
                            data.A2 || data.a2 || data.A2 ||
                            data.country_name || data.Country_Name ||
                            data.card?.country || data.Card?.Country;
        
        if (typeof countryValue === 'object' && countryValue !== null) {
          // If country is an object, extract name or code
          formattedData.country = String(
            countryValue.name || countryValue.Name || countryValue.NAME ||
            countryValue.code || countryValue.Code || countryValue.CODE ||
            countryValue.country || countryValue.Country ||
            JSON.stringify(countryValue)
          );
        } else {
          formattedData.country = String(countryValue || '');
        }
        
        console.log(`✅ Formatted Data:`, formattedData);
      }

      // Save to MongoDB
      if (collection) {
        try {
          await collection.insertOne(formattedData);
          console.log(`💾 Saved card ${bin} to database`);
        } catch (dbError) {
          console.error(`⚠️ Warning: Could not save to database:`, dbError.message);
        }
      } else {
        console.log('⚠️ MongoDB not connected, skipping save to database');
      }

      // Log what we're returning
      const responseData = {
        scheme: formattedData.scheme || '-',
        type: formattedData.type || '-',
        tier: formattedData.tier || '-',
        luhn: formattedData.luhn,
        issuer: formattedData.issuer || '-',
        country: formattedData.country || '-',
        source: 'handi_api'
      };
      
      console.log(`📤 Returning response:`, responseData);
      
      // Return formatted response
      return res.json(responseData);

    } catch (apiError) {
      console.error('❌ Handi API Error:', apiError.response?.status, apiError.message);
      
      if (apiError.response?.status === 404) {
        return res.status(404).json({
          error: 'Card information not found'
        });
      }

      return res.status(apiError.response?.status || 500).json({
        error: `Handi API Error: ${apiError.response?.status || 'Unknown'}`,
        details: apiError.message
      });
    }

  } catch (error) {
    console.error('❌ Server Error:', error);
    console.error('Error stack:', error.stack);
    return res.status(500).json({
      error: 'Internal server error',
      message: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

// Debug endpoint to see raw API response
app.get('/api/debug/:bin', async (req, res) => {
  try {
    const bin = req.params.bin;
    const response = await axios.get(`${HANDI_API_URL}/${bin}`, {
      headers: {
        'x-api-key': HANDI_API_KEY,
        'Accept': 'application/json'
      },
      timeout: 10000
    });
    
    return res.json({
      raw_response: response.data,
      response_keys: Object.keys(response.data || {}),
      status: 'success'
    });
  } catch (error) {
    return res.json({
      error: error.message,
      status: 'error'
    });
  }
});

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    let dbStatus = 'disconnected';
    if (db) {
      try {
        await db.admin().ping();
        dbStatus = 'connected';
      } catch (error) {
        dbStatus = 'disconnected';
      }
    }
    
    return res.json({
      status: 'ok',
      database: dbStatus,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    return res.json({
      status: 'ok',
      database: 'disconnected',
      timestamp: new Date().toISOString()
    });
  }
});

// Server startup is now handled by startServer() function above
