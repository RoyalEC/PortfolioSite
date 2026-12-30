# Portfolio Web App

This is my portfolio web app.  
It showcases my projects, skills, and contact information.

Feel free to explore and reach out!
Thanks!

## Live demo launcher

The portfolio includes a visitor-initiated launch page for the six Railway demos and Labyrinth Sprint on Render. The launch page asks its same-origin `/api/demo-ready/:id` endpoint to check the fixed destination, waits for a successful HTTP response, then opens it. The check never accepts caller-supplied URLs or follows cross-origin redirects. No background warmup runs when visitors aren't opening demos. A timeout offers retry and a direct link rather than falsely claiming the demo is ready.

Production: `npm run build` then `npm start` (Node 22, port 8080 by default). The server serves the existing compiled SPA and its public assets, with the small readiness route on the same origin; there is no additional hosted service. `npm test` runs the local readiness and static-route tests.
