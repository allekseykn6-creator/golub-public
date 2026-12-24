# Golub

## Постоянная база Supabase (бесплатный план)

1. Создайте проект Supabase на Free плане.
2. Откройте SQL Editor и выполните содержимое `supabase.sql`.
3. В настройках Render у сервиса добавьте переменные `SUPABASE_URL` (Project URL) и `SUPABASE_SERVICE_KEY` (секретный service role key). Ключ храните только в Render, не добавляйте его в GitHub.
4. Перезапустите сервис. При запуске Golub проверит базу и сохранит в ней аккаунты, чаты, сообщения и сессии.

Free-проект Supabase включает базу 500 MB и может автоматически приостанавливаться после недели бездействия. Файлы и картинки пока хранятся на файловой системе Render, поэтому они могут исчезнуть при перезапуске бесплатного сервиса.

## Golub Premium

Premium сейчас выдаётся владельцем вручную из профиля пользователя. Он включает бейдж, цветную рамку аватара и анимированный баннер профиля. Платёжной системы нет.

A small Node.js messenger with WebSocket support.

## Run locally

Use Node.js 18 or newer, then run `npm install` and `npm start`.

## Deploy on Render

This repository includes `render.yaml` for a Render web service with a 1 GB persistent disk mounted at `data/`. Render provides the `PORT` value. New users can register directly from the site.

Accounts, sessions, messages, and uploaded files are stored under `data/` and persist across deploys while the disk remains attached.

The `data/` folder is excluded from Git so local accounts, messages, and uploads are not published.
