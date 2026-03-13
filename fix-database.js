const { MongoClient } = require('mongodb');

const MONGODB_URI = "mongodb+srv://fk5095129_db_user:Vq8NcvPswZwsM5L7@cluster0.582prmq.mongodb.net/";
const DATABASE_NAME = "handi_api_db";
const COLLECTION_NAME = "card_data";

async function fixDatabase() {
  try {
    console.log('🔄 Connecting to MongoDB...');
    const client = new MongoClient(MONGODB_URI);
    await client.connect();
    const db = client.db(DATABASE_NAME);
    const collection = db.collection(COLLECTION_NAME);
    
    console.log('✅ Connected to MongoDB');
    
    // Find all documents with country as object
    const cursor = collection.find({});
    let count = 0;
    
    for await (const doc of cursor) {
      let needsUpdate = false;
      const updateData = {};
      
      // Fix country if it's an object
      if (doc.country && typeof doc.country === 'object') {
        const countryValue = doc.country;
        updateData.country = countryValue.name || countryValue.Name || countryValue.NAME ||
                            countryValue.code || countryValue.Code || countryValue.CODE ||
                            countryValue.country || countryValue.Country ||
                            JSON.stringify(countryValue);
        needsUpdate = true;
      }
      
      // Ensure all fields are strings
      if (doc.scheme && typeof doc.scheme !== 'string') {
        updateData.scheme = String(doc.scheme);
        needsUpdate = true;
      }
      if (doc.type && typeof doc.type !== 'string') {
        updateData.type = String(doc.type);
        needsUpdate = true;
      }
      if (doc.tier && typeof doc.tier !== 'string') {
        updateData.tier = String(doc.tier);
        needsUpdate = true;
      }
      if (doc.issuer && typeof doc.issuer !== 'string') {
        updateData.issuer = String(doc.issuer);
        needsUpdate = true;
      }
      
      if (needsUpdate) {
        await collection.updateOne(
          { _id: doc._id },
          { $set: updateData }
        );
        count++;
        console.log(`✅ Fixed document: ${doc.bin}`);
      }
    }
    
    console.log(`\n✅ Fixed ${count} documents`);
    await client.close();
    console.log('✅ Database fix completed');
    
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

fixDatabase();
