# CarBuddy

Personal car management platform with AI-powered tuning advice and mod tracking.

## Stack

- **Frontend**: React + Tailwind CSS (Vite)
- **Backend**: FastAPI (Python)
- **Database**: PostgreSQL via Neon (serverless)
- **Auth**: JWT (python-jose + passlib/bcrypt)
- **AI**: Anthropic Claude API

## Setup

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your Neon database URL, secret key, and Anthropic API key
uvicorn main:app --port 8001
```

Backend runs at http://localhost:8001

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at http://localhost:5173 (proxies /api to backend)

Both servers must be running at the same time.

### Environment Variables

Create `backend/.env` from `.env.example`:

| Variable | Description |
|---|---|
| `DATABASE_URL` | Neon PostgreSQL connection string (must include `?sslmode=require`) |
| `SECRET_KEY` | Random string for JWT signing |
| `ANTHROPIC_API_KEY` | Anthropic API key for Claude |

## Features

- **Garage**: Add, edit, delete, and set an active car. View saved mods per car.
- **Tune Advisor**: AI-generated modification plans based on your car, goals, use case, and budget. Accounts for mods you've already saved.
- **Mod Tracking**: Select mods from AI recommendations to save them to your car. Toggle status between planned and installed.
- JWT auth with signup/login
- Dark theme UI
- Mobile responsive
