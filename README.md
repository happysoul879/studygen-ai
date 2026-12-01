# STUDYGEN AI

An AI-powered student learning workspace with an offline-first experience.

## Features

- AI Tutor powered by WebLLM (requires a supported browser/device and model download)
- Study notes and offline storage
- Quiz center, flashcards, math solver, study planner and progress tools
- Progressive Web App manifest and service worker

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Production build

```bash
npm run build
npm run preview
```

## Deployment

This project is configured as a Vite frontend. Connect the GitHub repository to Vercel or Netlify with the project root set to `/`, build command `npm run build`, and output directory `dist`.

## Notes

The AI Tutor uses an in-browser WebLLM model. Model downloads can be large and require WebGPU support; this is not a hosted server-side AI API. Browser storage is local to each device/browser unless a backend is added later.
