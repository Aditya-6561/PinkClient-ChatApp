# PinkClient web client

The React client uses Vite, Zustand, Tailwind CSS and daisyUI. Follow the [project setup](../README.md#run-locally) to configure MongoDB and start the API.

From this directory, run `npm ci` and then `npm run dev -- --port 5173 --strictPort`. Open [localhost:5173](http://localhost:5173) with the backend running on port 5001.

- [Pages](src/pages) contains account, chat, profile and settings views.
- [Components](src/components) contains the contact list, conversation and message composer.
- [Stores](src/store) manages authentication, socket events, chat data and theme preferences.
- [API client](src/lib/axios.js) configures the API URL and cookie handling.

Run `npm run build` to generate `dist/`.
