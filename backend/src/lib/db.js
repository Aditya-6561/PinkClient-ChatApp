import mongoose from "mongoose";
import "dotenv/config";
export async function connectDB() {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  console.log("MongoDB connected");
}
