# Golub

A small Node.js messenger with WebSocket support.

## Run locally

Use Node.js 18 or newer, then run `npm install` and `npm start`.

## Deploy on Render

This repository includes `render.yaml` for a free web service. Render provides the `PORT` value. The deployment generates a private invite code using `GOLUB_CODE`.

The free service has no persistent disk configured. Accounts, messages, and uploaded files are stored under `data/` and can be lost when the service restarts or redeploys. Use a paid persistent disk or move storage to a durable database before relying on this for important conversations.

The `data/` folder is excluded from Git so local accounts, messages, and uploads are not published.
