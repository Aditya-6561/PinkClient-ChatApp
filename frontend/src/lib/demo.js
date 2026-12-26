// The visitor workspace lives in memory. No sample content enters the API.
const photo = (n) => "/demo/" + n + ".webp";
export const visitor = {
  _id: "demo",
  fullName: "Alex Morgan",
  email: "alex@example.com",
  profilePic: photo(12),
};
const directory = [
  ["Maya Chen", 1, true, "That's the plan! ✨"],
  ["Theo Jameson", 2, true, "Just sent you the updated designs", 2],
  ["Nina Patel", 8, false, "Dinner at 8? 🍜", 1],
  ["Ethan Brooks", 6, true, "That sounds perfect!"],
  ["Sofia Rivera", 7, false, "You have to try this place"],
  ["Arjun Mehta", 9, true, "See you at practice"],
  ["Lily Parker", 10, false, "Loved the playlist! 🎧"],
  ["Noah Wilson", 4, false, "Let's catch up this weekend"],
  ["Zoe Kim", 3, false, "Okay, thanks!"],
  ["Leo Martin", 5, false, "See you soon!"],
];

export function sample() {
  const threads = {};
  const now = Date.now();
  const users = directory.map(([fullName, n, online, preview, unread = 0], index) => {
    const id = "contact-" + n;
    const thread = [];
    const add = (mine, text, minutes, image, extras) => {
      const when = new Date(now - minutes * 60000).toISOString();
      thread.push({
        _id: id + "-" + thread.length,
        senderId: mine ? "demo" : id,
        receiverId: mine ? id : "demo",
        text,
        image: image && photo(image),
        createdAt: when,
        readAt: mine ? when : null,
        ...extras,
      });
    };
    if (!index) {
      [28, 19, 21, 13, 24].forEach((file, i) => add(i % 2 === 1, "", 1660 - i * 4, file));
      add(true, "I love the view from that boat!", 1515);
      add(false, "Can we get there by train?", 1512);
      add(true, "I’ll check the train times tonight", 1510);
      add(false, "Are we still on for the weekend trip? 👀", 8);
      add(true, "Absolutely! Did you find a spot?", 7);
      add(false, "How about this place? 🏔️", 5, 15, { reactions: { demo: "❤️" } });
      add(true, "Okay wow, I’m already packing 😍", 3);
      add(false, "I’ll bring the camera. You’re on snacks!", 1);
    } else {
      const time = [0, 13, 32, 67, 128, 206, 387, 1480, 1588, 2570][index];
      add(false, "Hey Alex! How’s your week going?", time + 98);
      add(true, "Busy but good! What’s up?", time + 82);
      if (unread === 2) add(false, "Got a minute?", time + 2);
      add([3, 5, 8].includes(index), preview, time);
    }
    threads[id] = thread;
    return {
      _id: id,
      fullName,
      profilePic: photo(n),
      online,
      unread,
      latest: thread.at(-1),
      email: fullName.toLowerCase().replace(" ", ".") + "@example.com",
    };
  });
  return { users, threads, active: users[0]._id };
}
