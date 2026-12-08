# Amazon Connect Agent Desktop

A React and Vite agent workspace for Amazon Connect. It embeds the Amazon Connect Contact Control Panel (CCP), displays the signed-in agent state, and shows details for the active voice or chat contact.

## Features

- Embedded Amazon Connect CCP login and softphone
- Agent name and availability state
- Incoming, connecting, connected, and after-call-work status
- Active contact ID and channel
- Caller phone number and assigned queue
- Contact attributes, including customer name and booking details

## Prerequisites

- Node.js 20.19+ or 22.12+
- npm
- An Amazon Connect instance
- An Amazon Connect user assigned to this instance
- CCP/Contact Control permissions enabled for the user
- Browser permission for microphone and pop-ups

## Project setup

1. Open a terminal in the project folder:

   ```sh
   cd "D:\Codes by V\Custom CCP\connect-agent-desktop"
   ```

2. Install dependencies:

   ```sh
   npm install
   ```

3. Configure the CCP URL.

   Create or update `.env.local` in the project root:

   ```dotenv
   VITE_CONNECT_CCP_URL="https://your-instance.my.connect.aws/ccp-v2/"
   ```

   Replace the example with the CCP URL for your Amazon Connect instance. Include the `/ccp-v2/` path.

   If `VITE_CONNECT_CCP_URL` is not set, the app uses the fallback URL in `src/context/ConnectContext.jsx`.

4. Start the development server:

   ```sh
   npm run dev
   ```

5. Open <http://localhost:7000/>.

   The configured port is fixed at `7000`. Vite will report an error instead of choosing another port if `7000` is already in use.

## Sign in and use the app

1. Allow pop-ups for `http://localhost:7000` if prompted.
2. Sign in to Amazon Connect in the embedded CCP panel.
3. Set the agent to **Available** in the CCP.
4. Accept or start a contact in Amazon Connect.
5. Review the contact status and attributes in the right-hand workspace panel.

For microphone-based calls, allow browser microphone access when prompted. Voice and chat contact attributes are both supported by the workspace.

## Amazon Connect configuration

The Amazon Connect CCP must allow this application to open in an iframe. Configure the approved origin under the instance security settings:

```text
http://localhost:7000
```

For a deployed build, also add the deployment origin instead of, or in addition to, the local origin.

Before using the app, ensure that:

- The Amazon Connect instance has an approved CCP origin.
- The signed-in user has agent, routing profile, and queue access.
- The routing profile includes the queues that should receive contacts.
- The voice softphone domain or origin is approved if required by the instance.

## Environment files

Vite loads environment variables during startup. Restart `npm run dev` after creating or changing `.env.local`.

Only `VITE_CONNECT_CCP_URL` is currently read by the React application.

The existing `.env` file may also contain values for an external chat integration or support phone number. Those values are not used by the current agent desktop source unless separate integration code is added.

Never place AWS access keys or Amazon Connect participant tokens in a Vite environment file.

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server on port 7000 |
| `npm run build` | Create a production build in `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |

## Production build

Build the application:

```sh
npm run build
```

Preview the output:

```sh
npm run preview
```

Deploy the contents of `dist/` to a static web host that supports HTTPS, and add the deployed HTTPS origin to the Amazon Connect approved origins.

## Troubleshooting

### The CCP does not appear

- Confirm the `VITE_CONNECT_CCP_URL` value ends with `/ccp-v2/`.
- Restart Vite after changing `.env.local`.
- Allow third-party cookies and pop-ups for the instance.
- Confirm the current origin is approved in Amazon Connect.
- Sign in with an Amazon Connect user that has CCP access.

### Pop-up login does not open

Allow pop-ups for the app origin and use the same browser session for the sign-in window.

### No contact appears

- Set the agent state to Available.
- Confirm the routing profile includes the contact queue.
- Ensure the contact is routing to the signed-in agent.
- Check the browser console for Amazon Connect initialization errors.

### Port 7000 is already in use

Stop the process using port 7000 or change `server.port` and `server.strictPort` in `vite.config.js`. The default README URL is based on the current fixed port of `7000`.
