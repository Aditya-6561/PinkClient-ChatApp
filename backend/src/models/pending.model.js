import mongoose from "mongoose";

const schema = new mongoose.Schema({
  email: { type: String, unique: true, required: true },
  fullName: String,
  password: String,
  challenge: { type: String, unique: true },
  digest: String,
  attempts: Number,
  expiresAt: { type: Date, expires: 0 },
});
export default mongoose.model("PendingSignup", schema);
