# VP Hotel Concierge

A React and Vite chat widget for VP Hotel. It connects to a backend API for Amazon Connect chat and Chime voice calls.

## Requirements

- Node.js `^20.19.0` or `>=22.12.0`
- npm
- A running backend configured to connect to Amazon Connect and Amazon Chime

## Run locally

1. Open a terminal in the `hotel-concierge` directory.
2. Install dependencies:

   ```sh
   npm install
   ```

3. Create `.env.local` in the project root and set the backend URL and AWS region:

   ```dotenv
   VITE_API_BASE=https://your-backend.example.com
   VITE_CONNECT_REGION=us-east-1
   ```

   `VITE_API_BASE` should not end with a slash. The app calls `/start-chat` and `/start-webrtc` relative to this URL. These Vite variables are public to the browser; do not put AWS credentials or other secrets in them.

4. Start the development server:

   ```sh
   npm run dev
   ```

5. Open the local URL printed by Vite, usually `http://localhost:5173`.

The backend must provide `POST /start-chat` and `POST /start-webrtc`. The chat endpoint returns Amazon Connect participant details; the voice endpoint returns Chime meeting and attendee connection data. Keep AWS credentials and service-side configuration on the backend.

## Production build

```sh
npm run build
npm run preview
```

The production files are written to `dist/`. `npm run preview` serves that build locally for verification.
