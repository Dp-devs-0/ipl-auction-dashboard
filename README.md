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

