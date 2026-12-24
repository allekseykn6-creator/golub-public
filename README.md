# Golub

A small Node.js messenger with WebSocket support.

## Run locally

Use Node.js 18 or newer, then run `npm install` and `npm start`.

## Deploy on Render

This repository includes `render.yaml` for a Render web service with a 1 GB persistent disk mounted at `data/`. Render provides the `PORT` value. The deployment generates a private invite code using `GOLUB_CODE`.

Accounts, sessions, messages, and uploaded files are stored under `data/` and persist across deploys while the disk remains attached.

The `data/` folder is excluded from Git so local accounts, messages, and uploads are not published.
