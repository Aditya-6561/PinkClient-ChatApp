# PinkClient

PinkClient is a one-to-one chat app built with React, Express, MongoDB and Socket.IO. Add a contact by email, see when they come online, and pick up the conversation after closing the browser.

![PinkClient showing a live conversation between two demo accounts](docs/chat.png)

## How messaging works

The React client posts each message to Express. The server stores it in MongoDB and sends a `newMessage` event to the recipient's connected socket. Opening a conversation loads its history from MongoDB, including messages sent while the recipient was offline.

- **Accounts** use a four-digit signup code, bcrypt password hashing and a JWT session in an HTTP-only cookie.
- **Contacts** are personal to each account. Add or remove people in Settings and filter the sidebar by online status.
- **Images** use Cloudinary for profile photos and message attachments. Text chat works without a Cloudinary account.
- **Appearance** includes 32 daisyUI themes. Zustand manages chat and account state, and the browser remembers the selected theme.

## Run locally

Use Node.js 22 or 24, npm and a running MongoDB server. The default connection uses `mongodb://127.0.0.1:27017/pinkclient`. Run the commands below from the project root.

### 1. Install the dependencies

```sh
git clone https://github.com/Aditya-6561/PinkClient-ChatApp.git
cd PinkClient-ChatApp
npm ci --prefix backend
npm ci --prefix frontend
```

On Windows PowerShell, use `npm.cmd` in place of `npm` if script execution is disabled.

### 2. Set up the backend

Copy [backend/.env.example](backend/.env.example) to `backend/.env`. Generate a private signing secret with the command below and paste the output after `JWT_SECRET=` in the copy.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Leave the mail and Cloudinary fields blank for a local text chat. If you already have a configured `backend/.env`, keep that file. Git ignores it.

### 3. Start both servers

Start the API in the first terminal.

```sh
npm run dev --prefix backend
```

Wait for `MongoDB connected`. Open a second terminal in the project root and start Vite.

```sh
npm run dev --prefix frontend -- --port 5173 --strictPort
```

Open [localhost:5173](http://localhost:5173). The development client connects to port `5001`, and the API allows requests from `http://localhost:5173`.

## Try a conversation

1. Create a test account in a regular browser window. With `NODE_ENV=development` and `User_nodemailer` blank, the signup code appears in the **backend terminal**. Enter it within five minutes.
2. Open a private window and register a second account with a different email.
3. In each window, go to **Settings → Add Contacts** and enter the other account's email. Click **PinkClient** to return to the chat.
4. Select each other in the sidebar. Send a message in each direction, then reload and reopen the conversation to check saved history.

## Optional services

| Feature | Variables in `backend/.env` |
| --- | --- |
| Email delivery | Set `User_nodemailer` to the Gmail address and `Pass_nodemailer` to its app password. `MAIL_user` defaults to the same sender address. |
| Photo uploads | Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`. The API accepts JSON bodies up to 500 KB, including image encoding. |

Restart the backend after changing the environment. To build the web client, run `npm run build --prefix frontend`. Vite writes the output to `frontend/dist`.

## Development scope

This setup is for local testing with sample accounts. Before public deployment, review the dependency audit, move pending verification data to the server, and authenticate socket connections against the user's session.
