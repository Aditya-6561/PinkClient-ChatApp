import mongoose from "mongoose";
const ref = { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true };
const messageSchema = new mongoose.Schema(
  {
    senderId: ref,
    receiverId: ref,
    text: { type: String, maxlength: 4000 },
    image: String,
    replyTo: { type: mongoose.Schema.Types.ObjectId, ref: "Message" },
    deliveredAt: Date,
    readAt: Date,
    editedAt: Date,
    deletedAt: Date,
    reactions: { type: Map, of: String, default: () => ({}) },
  },
  { timestamps: true },
);
messageSchema.index({ senderId: 1, receiverId: 1, _id: -1 });
messageSchema.index({ receiverId: 1, readAt: 1, senderId: 1 });
export default mongoose.model("Message", messageSchema);
