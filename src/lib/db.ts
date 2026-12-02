import mongoose from "mongoose";
import { getEnvStatus, getRawEnv } from "./env";

interface CachedMongoose {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

const g = globalThis as { __obsidraxMongoose?: CachedMongoose };
const cached: CachedMongoose = g.__obsidraxMongoose ?? { conn: null, promise: null };
g.__obsidraxMongoose = cached;

/**
 * Connect to MongoDB Atlas only when MONGODB_URI passes the database isolation guard.
 * Returns null in sandbox mode so unrelated project databases (e.g., gss_collection) are never touched.
 */
export async function connectMongo(): Promise<typeof mongoose | null> {
  const status = getEnvStatus();
  if (status.storageMode !== "mongodb") {
    return null;
  }

  if (cached.conn) return cached.conn;

  const uri = getRawEnv().MONGODB_URI!.trim();
  if (!cached.promise) {
    cached.promise = mongoose.connect(uri, {
      bufferCommands: false,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
    });
  }

  try {
    cached.conn = await cached.promise;
    return cached.conn;
  } catch (err) {
    cached.promise = null;
    throw err;
  }
}
