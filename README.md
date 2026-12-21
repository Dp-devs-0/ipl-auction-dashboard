# IPL Auction Dashboard

An unofficial React and TypeScript learning project. The GitHub Pages demo runs entirely in the browser with fictional players, simulated bids, and initials. Choose Simulate to generate a new result, compare team budgets, explore squads, or filter the player list.

## Run the public demo

Use Node.js 24 and npm.

```sh
cd frontend
npm ci
npm run dev:demo
```

Use `npm run build:demo` to build the static site in `frontend/demo-dist`. GitHub Pages serves the contents of this directory from the gh-pages branch. To update it, publish the rebuilt static files to that branch. The demo excludes the local dashboard's data adapter and public assets. No credentials, database, network feed, or polling are needed.

## Project layout

- Frontend contains the dashboard, simulated data generator and local archive client.
- Backend contains the separate Express and MongoDB learning exercises. These are not deployed by Pages.
- Postman and Compass contain request examples and queries for local development. Some requests contact external services or update a local snapshot. Review them and obtain appropriate access before running.
- Real auction records, private configuration, image files, local photo and roster indexes, and test captures are excluded. The local archive mode and archive integration tests require these separate resources.

This project is independent of the IPL and its franchises.


## Render and Atlas deployment

The public API entry point is `backend/src/cloud.ts`. The Render blueprint selects a Free Node web service in Singapore. Use a Free Atlas cluster and a database user restricted to readWrite on `auction_demo`. Allow the Render service's outbound IP ranges in Atlas. Keep the SRV connection string in Render's secret environment variable `MONGODB_URI` only.

At startup the backend inserts missing demo rounds into `auction_demo.rounds` using versioned IDs. GET /api/demo/0 through /api/demo/9 read the stored simulations. GET /health reports service readiness. No official IPL client, polling job or write route is mounted on this service. Test with the cloud Postman collection and override baseUrl with the service URL.

Build the frontend with `VITE_DEMO_API` set to the public HTTPS service origin, then deploy only frontend/demo-dist to the gh-pages branch. Never use a MongoDB URI in a VITE variable. Leaving VITE_DEMO_API unset builds the standalone browser demo. An API-enabled build shows a retry button on errors and never silently switches to standalone data.

## How to follow a click through the code

1. Start in [main.tsx](frontend/src/main.tsx). It selects the active view and passes the selected franchise to the player table.
2. [AuctionOverview.tsx](frontend/src/AuctionOverview.tsx) shows the totals, comparisons and Simulate button. [Players.tsx](frontend/src/Players.tsx) handles filtering and pagination.
3. The public [demo hook](frontend/src/demo.tsx) advances the round, reads its JSON from Render and checks its shape before displaying it. The local archive uses a separate [hook](frontend/src/useAuction.ts).
4. The [cloud server](backend/src/cloud.ts) maps a round number to one document. [demoData.ts](backend/src/demoData.ts) generates deterministic fixtures. Startup uses MongoDB's `$setOnInsert` to create missing rounds without replacing saved ones.
5. In Compass, open `auction_demo` and choose `rounds`. In Documents, filter by `{ "_id": "v1-0" }` and expand `snapshot`. The first round has 180 players and 10 teams. Simulate reads the next document without changing the collection.

The public dashboard is [hosted on GitHub Pages](https://dp-devs-0.github.io/ipl-auction-dashboard/). The [first round](https://ipl-auction-demo-api.onrender.com/api/demo/0) shows the data that Render returns to the browser. The public build uses the Render origin as VITE_DEMO_API.

## Checks

Run `npm test` in backend and `npm run build:demo` in frontend. The source formatting rules live in .prettierrc.json. The application uses Prettier 3.6.2 for formatting.
