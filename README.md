# PinkClient

PinkClient is a real-time, one-to-one messenger built with React, Zustand, Express, Socket.IO and MongoDB. Try a conversation in the **interactive demo** or create an account to chat with another person.

![PinkClient desktop demo with a conversation, unread chats and shared photos](docs/chat.webp)

[Mobile conversation](docs/mobile.webp) · [Sign-in screen](docs/login.webp) · [Photo credits](docs/photos.md)

## Try it in a minute

With the app running, open the home page while signed out. Send a message to Maya, react to the lake photo, then save it and find it again under **Saved**. Choose **Contact info** to browse the shared photos or pin the chat. On a phone, use the back arrow to return to the conversation list.

Demo contacts are fictional. Replies and receipts are simulated locally. Refreshing resets the sample conversations. The demo never sends messages or photos to another person.

## Features

- Find chats by name or email, filter by unread or online, and search inside a conversation.
- Reply to a specific message, jump to the original, add a reaction, or edit and delete your own messages.
- See when a contact is typing, when a message reaches their browser, and when they open the conversation.
- Share photos and view them in a gallery. Pins and saved message IDs stay in the current browser, scoped to the account.
- Switch between the PinkClient design, night mode and other themes. The desktop layout adapts to a single conversation on phones.

## Run locally

Use Node.js 22.13 or later in the 22.x line, or Node.js 24. Start MongoDB locally on port 27017.

~~~sh
git clone https://github.com/Aditya-6561/PinkClient-ChatApp.git
cd PinkClient-ChatApp
npm ci --prefix backend
npm ci --prefix frontend
~~~

In Windows PowerShell, use `npm.cmd` in place of `npm` if script execution is disabled.

Copy [backend/.env.example](backend/.env.example) to `backend/.env`. If you already have a local configuration, keep your private values. Generate a new signing secret if needed and paste the output after `JWT_SECRET=` in that file.

~~~sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
~~~

Keep the default MongoDB URI, development mode and port 5001 for local use. Leave mail and Cloudinary settings empty to try text chat. Never commit the private environment file.

Start the API from the project root.

~~~sh
npm run dev --prefix backend
~~~

Wait for MongoDB to connect. In a second terminal at the project root, start the web client.

~~~sh
npm run dev --prefix frontend -- --port 5173 --strictPort
~~~

Open [localhost:5173](http://localhost:5173). To explore only the demo you can run the web client on its own. Account features require the API.

### Test with two people

1. Select **Sign in** and create an account. In development with mail unconfigured, the six-digit code appears in the backend terminal. It expires after five minutes.
2. Open a private browser window and create a second account using another email.
3. In the first account, click **New chat**, enter the second email and send a message. The conversation appears automatically for the recipient.
4. Leave the second account on the chat list to see the unread count. Open the conversation and focus its window to see the sender's read receipt. Reply and reload to verify the history.

## How messages move

1. The [authentication controller](backend/src/controllers/auth.controllers.js) keeps a temporary signup record in MongoDB. The browser receives a random challenge ID. The server checks a keyed digest of the code, limits attempts and consumes a successful challenge once. Passwords are hashed with bcrypt.
2. HTTP requests and [Socket.IO connections](backend/src/lib/socket.js) use the same signed, HTTP-only session cookie. All tabs for an account join its room. Closing one tab leaves the user online while another remains connected.
3. The [message controller](backend/src/controllers/message.controller.js) saves each message in MongoDB and broadcasts it to both users. The [client store](frontend/src/store/useChatStore.js) merges messages by ID so a socket event and the HTTP response produce one bubble.
4. The recipient's browser acknowledges delivery. A separate read acknowledgement is sent for the active conversation when the window is focused and the user is near the latest message. MongoDB stores both timestamps. On reconnect the client reloads the chat list and active conversation.

## Checks

~~~sh
npm test
npm run lint --prefix frontend
npm run build --prefix frontend
~~~

The [integration test](tests/chat.test.mjs) starts an isolated API with a temporary database on local MongoDB and removes the test database afterward. It exercises three accounts, code verification and replay, socket authentication, receipts, replies, reactions, access restrictions, logout and offline history. Use `TEST_MONGO_PORT` for a different local MongoDB port.

## Hosting and optional services

Run `npm run build` and `npm start` from the repository root. In production, Express serves the built client and API on the same origin. Use HTTPS with WebSocket support. Check `/api/health` after startup.

| Setting | Purpose |
| --- | --- |
| `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` | Enable secure cookies and connect the service to a persistent database. Use a private signing secret. |
| `CLIENT_ORIGIN` | Set the exact HTTPS URL of the app without a trailing slash. Remove the local development value. |
| `TRUST_PROXY_HOPS` | Set only if the reverse proxy chain is known, so rate limits use the correct client address. |
| `User_nodemailer`, `Pass_nodemailer`, `MAIL_user` | Use a Gmail sender and app password for production signup. The optional sender address defaults to the Gmail account. Development terminal codes are disabled in production. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Enable real profile photos and attachments. JPG, PNG and WebP files up to 2 MB are supported. |

### Current limits

The app runs as one Node process with in-memory presence and rate limits. Conversation history loads in full. A larger deployment would need pagination and shared state across instances. Messages are stored on the server without end-to-end encryption. Deleting a message removes its image reference from the conversation, but the uploaded asset may remain in Cloudinary.
