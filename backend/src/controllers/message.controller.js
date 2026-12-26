import Message from "../models/message.model.js";
import User from "../models/user.model.js";
import List from "../models/list.model.js";
import { io, room, online } from "../lib/socket.js";
import { emailOf, clean, fail, upload, person } from "../lib/utils.js";

const between = (a, b) => ({
  $or: [
    { senderId: a, receiverId: b },
    { senderId: b, receiverId: a },
  ],
});
const changed = (msg) => io.to(room(msg.senderId)).to(room(msg.receiverId)).emit("message", msg);
const requireMessage = (msg) => {
  if (!msg) fail(404, "Message unavailable.");
  return msg;
};

export async function contacts({ user }, res) {
  const list = await List.findOne({ userId: user.id })
    .populate("contacts", "fullName email profilePic")
    .lean();
  if (!list?.contacts.length) return res.json([]);
  const me = user._id;
  const ids = list.contacts.map((c) => c._id);
  const summaries = await Message.aggregate([
    { $match: between(me, { $in: ids }) },
    { $sort: { _id: -1 } },
    {
      $group: {
        _id: { $cond: [{ $eq: ["$senderId", me] }, "$receiverId", "$senderId"] },
        latest: { $first: "$$ROOT" },
        unread: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$receiverId", me] },
                  { $not: [{ $ifNull: ["$readAt", false] }] },
                  { $not: [{ $ifNull: ["$deletedAt", false] }] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);
  const byId = new Map(summaries.map((s) => [String(s._id), s]));
  res.json(
    list.contacts.map((c) => {
      const id = String(c._id);
      const { latest, unread = 0 } = byId.get(id) || {};
      return { ...person(c), online: online(id), latest, unread };
    }),
  );
}

async function add(userId, contact) {
  await List.updateOne({ userId }, { $addToSet: { contacts: contact } }, { upsert: true });
}
export async function addContact({ body, user }, res) {
  const contact = await User.findOne({ email: emailOf(body.email) });
  if (!contact) fail(404, "No account for that email.");
  if (contact.id === user.id) fail(400, "Choose someone other than yourself.");
  await add(user.id, contact._id);
  io.to(room(user.id)).emit("contacts");
  res.json(person(contact));
}
export async function removeContact({ params, user }, res) {
  await List.updateOne({ userId: user.id }, { $pull: { contacts: params.id } });
  io.to(room(user.id)).emit("contacts");
  res.sendStatus(204);
}

export async function history({ params, user }, res) {
  res.json(await Message.find(between(user.id, params.id)).sort({ _id: 1 }).lean());
}
export async function send({ params, user, body }, res) {
  const peer = params.id;
  if (peer === user.id || !(await List.exists({ userId: user.id, contacts: peer })))
    fail(403, "Add this contact first.");
  const text = clean(body.text);
  if ((!text && !body.image) || text.length > 4000)
    fail(400, "Use 1–4000 characters or attach a photo.");
  const replyTo = clean(body.replyTo);
  if (
    replyTo &&
    (!/^[a-f0-9]{24}$/.test(replyTo) ||
      !(await Message.exists({ ...between(user.id, peer), _id: replyTo, deletedAt: null })))
  )
    fail(400, "The original message is unavailable.");
  const image = body.image ? await upload(body.image) : undefined;
  const msg = await Message.create({
    senderId: user._id,
    receiverId: peer,
    text,
    image,
    replyTo: replyTo || undefined,
  });
  // A new inbound message opens the conversation on the other side, too.
  await add(peer, user._id);
  changed(msg);
  res.status(201).json(msg);
}

export async function edit({ params, user, body }, res) {
  const text = clean(body.text);
  if (!text || text.length > 4000) fail(400, "Use 1–4000 characters.");
  const msg = requireMessage(
    await Message.findOneAndUpdate(
      { _id: params.id, senderId: user.id, deletedAt: null },
      { $set: { text, editedAt: new Date() } },
      { returnDocument: "after" },
    ),
  );
  changed(msg);
  res.json(msg);
}

export async function remove({ params, user }, res) {
  const msg = requireMessage(
    await Message.findOneAndUpdate(
      { _id: params.id, senderId: user.id, deletedAt: null },
      {
        $set: { deletedAt: new Date(), text: "" },
        $unset: { image: 1, replyTo: 1, reactions: 1, editedAt: 1 },
      },
      { returnDocument: "after" },
    ),
  );
  changed(msg);
  res.json(msg);
}

export async function react({ params, user, body }, res) {
  if (!["❤️", "😂", "🔥", "👍", "😍", "🎉", null].includes(body.emoji))
    fail(400, "Unsupported reaction.");
  const key = "reactions." + user.id;
  const msg = requireMessage(
    await Message.findOneAndUpdate(
      { _id: params.id, deletedAt: null, $or: [{ senderId: user.id }, { receiverId: user.id }] },
      body.emoji ? { $set: { [key]: body.emoji } } : { $unset: { [key]: 1 } },
      { returnDocument: "after" },
    ),
  );
  changed(msg);
  res.json(msg);
}

export async function saved({ body, user }, res) {
  const ids = body.ids;
  if (
    !Array.isArray(ids) ||
    ids.length > 500 ||
    !ids.every((id) => typeof id === "string" && /^[0-9a-f]{24}$/.test(id))
  )
    fail(400, "Invalid bookmark list.");
  res.json(
    await Message.find({
      _id: { $in: ids },
      deletedAt: null,
      $or: [{ senderId: user.id }, { receiverId: user.id }],
    }).lean(),
  );
}
