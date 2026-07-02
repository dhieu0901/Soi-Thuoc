# Soi Thuoc

Soi Thuoc is a mobile-first AI reading assistant for Vietnamese seniors. It helps users turn a photo of a medication label, bill, form, or official document into plain Vietnamese, then reads the explanation aloud and supports follow-up questions by voice or text.

The product is designed for people who may struggle with small text, formal wording, or complex instructions. The interface prioritizes large typography, high contrast, clear actions, and a voice-first workflow.

## Problem

Many older adults can photograph or zoom into a document, but still need help understanding what it means. Medication labels, utility bills, administrative forms, and official notices often contain small text, abbreviations, or formal language.

Soi Thuoc focuses on comprehension, not just OCR. It extracts the visible text, explains it in everyday Vietnamese, highlights the most important points, and reminds users to consult a doctor or pharmacist when health information is involved.

## Features

- Mobile camera capture through native file input with `capture="environment"`.
- Image compression before upload to improve speed while keeping text readable for OCR.
- AI document understanding with OCR, document type detection, plain-language explanation, and key points.
- Vietnamese text-to-speech through OpenAI TTS with Web Speech fallback.
- Voice and text follow-up questions grounded in the scanned document.
- Optional server-side speech-to-text route for browsers without native speech recognition support.
- Medical safety reminders for medication-related content.
- PWA support with web app manifest, installable icons, and a service worker that does not cache private API responses.
- Friendly Vietnamese error messages, timeouts, retries, request limits, and request IDs on API routes.
- Built-in sample demo flow so reviewers can try the core UI without an API key.

## User Flow

1. The user takes or uploads a photo.
2. The client compresses the image in the browser.
3. `/api/understand` extracts text and explains it in simple Vietnamese.
4. The app displays the explanation, key points, and optional raw OCR text.
5. The explanation is read aloud.
6. The user can ask follow-up questions by voice or by typing.
7. `/api/ask` answers from the captured document and adds safe general knowledge only when appropriate.

## Architecture

```mermaid
flowchart TD
    subgraph Client["Mobile-first browser"]
        CAM["CameraCapture"]
        UI["ResultDisplay + VoiceChat"]
        LIB["imageUtils, api, speech, PWA"]
    end

    subgraph Server["Next.js API routes"]
        UND["POST /api/understand"]
        ASK["POST /api/ask"]
        TTS["POST /api/tts"]
        STT["POST /api/stt"]
    end

    subgraph AI["OpenAI"]
        V["Vision + Q&A model"]
        T["TTS model"]
        S["Transcription model"]
    end

    CAM --> LIB --> UND --> V
    UI --> ASK --> V
    UI --> TTS --> T
    UI --> STT --> S
    UND --> UI
    ASK --> UI
```

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 App Router, React 19, JavaScript |
| AI | OpenAI vision/Q&A, text-to-speech, and transcription APIs |
| Voice fallback | Web Speech API and MediaRecorder |
| UI | Vanilla CSS, accessibility-focused mobile layout, `lucide-react` icons |
| PWA | Web App Manifest and custom service worker |
| Deployment | Vercel-compatible Next.js app |

## Project Structure

```text
public/
  icons/                 PWA icons
  manifest.json          Web app manifest
  sw.js                  Service worker
src/
  app/
    api/
      understand/        Image -> OCR text and explanation
      ask/               Grounded follow-up Q&A
      tts/               Text -> MP3 speech
      stt/               Audio -> text transcription
    layout.js            Root metadata and shell
    page.js              Main capture, result, and voice flow
    globals.css          App-wide design system
  components/
    CameraCapture.js
    ErrorMessage.js
    LoadingState.js
    ResultDisplay.js
    VoiceChat.js
  lib/
    api.js               Client API wrapper
    imageUtils.js        Browser-side image compression
    registerPwa.js       Service worker registration
    speech.js            TTS, Web Speech, and recording helpers
```

## API Routes

| Route | Method | Input | Output |
| --- | --- | --- | --- |
| `/api/understand` | `POST` | `{ image: base64 }` | `{ raw_text, type, explanation, key_points }` |
| `/api/ask` | `POST` | `{ question, raw_text }` | `{ answer }` |
| `/api/tts` | `POST` | `{ text, voice? }` | `audio/mpeg` |
| `/api/stt` | `POST` | `FormData { audio }` | `{ text }` |

## Getting Started

Requirements:

- Node.js 18 or newer
- An OpenAI API key for AI-backed routes

Install dependencies:

```bash
npm install
```

Create a local environment file:

```bash
cp .env.example .env.local
```

Add your key:

```bash
OPENAI_API_KEY=sk-your-key-here
```

Run the development server:

```bash
npm run dev
```

Open `http://localhost:3000`.

The sample demo flow on the first screen works without an API key. Real image analysis, OpenAI TTS, and server-side transcription require `OPENAI_API_KEY`.

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `OPENAI_API_KEY` | Yes | none | Server-side OpenAI API key |
| `OPENAI_MODEL` | No | `gpt-4o` | Model used by document understanding and follow-up Q&A |
| `OPENAI_TTS_MODEL` | No | `gpt-4o-mini-tts` | Model used by `/api/tts` |
| `OPENAI_STT_MODEL` | No | `gpt-4o-transcribe` | Model used by `/api/stt` |

Each API route also supports optional timeout, rate-limit, and payload-size environment variables. The defaults are set in the route files and are suitable for local development.

## Scripts

```bash
npm run dev      # Start the local dev server
npm run lint     # Run ESLint
npm run build    # Build the production app
npm run start    # Start the production server after build
```

## Voice Notes

Browser microphone access requires `localhost` or HTTPS. Voice input may use native Web Speech Recognition when available. On browsers without native recognition, the app can record audio with `MediaRecorder` and send it to `/api/stt`.

## Privacy and Safety

- API keys stay on the server in Next.js API routes.
- Uploaded images and recordings are processed in memory and are not stored by this app.
- The service worker intentionally avoids caching `/api/*` responses.
- The app is not a medical device and does not provide medical advice.
- Medication-related answers include reminders to ask a doctor or pharmacist when unsure.

## Deployment

Deploy as a standard Next.js project on Vercel or any compatible Node hosting platform.

Minimum production setup:

1. Connect the repository.
2. Add `OPENAI_API_KEY` as a server-side environment variable.
3. Build with `npm run build`.
4. Serve with the hosting provider's Next.js runtime.

## Validation Checklist

Before presenting or deploying:

- `npm run lint`
- `npm run build`
- Test the sample demo flow.
- Test a real image with `OPENAI_API_KEY` configured.
- Test microphone input on `localhost` or HTTPS.
