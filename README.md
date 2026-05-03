# LifeLens AI

A decision intelligence tool I built because I got tired of going in circles whenever I had a big life or career decision to make. Instead of just chatting with a generic AI, this one actually gives you a full structured breakdown — risks, alternatives, a comparison table, action steps, the works.

It's powered by Groq's Llama 3 model on the backend and streams the response live so it doesn't feel like you're staring at a loading spinner forever.

---

## What it does

You describe a decision you're stuck on — career stuff, business choices, comparing two options, planning something — and it comes back with a 10-section report:

- What your situation actually is (restated clearly)
- A direct YES / NO / Conditional recommendation
- The reasoning behind it
- Risks, ranked by severity
- 2-3 alternative options you might not have considered
- A side-by-side comparison table
- A step-by-step action plan with timeframes
- How it all connects to *your* profile specifically
- A confidence score out of 10
- Any missing info it would need to give a better answer

You can also paste in documents or notes as extra context and it'll factor those into the analysis.

---

## Stack

- **Backend** — Node.js + Express, Groq SDK for streaming
- **Frontend** — Plain HTML, CSS, vanilla JS (no framework needed for this)
- **AI** — `llama-3.3-70b-versatile` via Groq API
- **Storage** — localStorage for profile and history, nothing saved server-side

---

## Getting started

You'll need Node.js and a Groq API key. Get one free at [console.groq.com](https://console.groq.com).

```bash
git clone <your-repo-url>
cd LifeLensAI
npm install
```

Open `.env` and drop your key in:

```
GROQ_API_KEY=your_key_here
```

Then start it:

```bash
node server.js
```

Open `http://localhost:3000` and you're good.

---

## How to use it

**Fill your profile first** (sidebar on the left). Name, role, skills, experience, goals. The AI uses this to personalize every answer — if you skip it, the advice will be more generic.

**Pick a mode** depending on what you need:
- *Analyze* — general decision or situation
- *Compare* — two options side by side
- *Plan* — you know what you want, need a roadmap
- *Clarify* — you're confused and need someone to just lay it out

**Optionally paste context** — job descriptions, research notes, financial data, whatever's relevant. Click "Add Context / Documents" to expand that section.

**Hit Analyze** and watch it stream in. Once done, you get the full report rendered out with sections, tables, and an animated confidence gauge.

Previous decisions are saved in the sidebar so you can go back to any of them.

---

## Project structure

```
LifeLensAI/
├── server.js               # Express server, Groq API call, streaming endpoint
├── index.html              # Full app layout
├── style.css               # Design system — dark theme, all the styling
├── app.js                  # Frontend logic, report renderer, profile/history manager
├── .env                    # Your API key goes here
├── package.json            # Dependencies
└── LifeLensAI_Official_Walkthrough.mp4  # Narrated walkthrough video
```

---

## Walkthrough Video

I've included a narrated walkthrough video (`LifeLensAI_Official_Walkthrough.mp4`) that explains:
- **The Code**: A breakdown of the Node.js backend and the CSS/JS design system.
- **The Demo**: A live walkthrough of setting up a profile and generating a decision intelligence report for a career change query.


The system prompt lives in `server.js` — it's pretty detailed and tells the model exactly what format to return and how to reason. If you want to tweak how the AI thinks, that's where to look.

---

## A few things to know

- The `.env` file is not committed anywhere — keep your API key there and don't share it
- Everything runs locally, no database, no accounts
- The Groq free tier is generous enough to use this heavily without worrying about costs
- If the port 3000 is already taken, change `PORT=3001` in `.env`

---

## Why I built this

Most AI chat tools give you a conversation. That's fine for quick questions but not great when you need to actually decide something important. I wanted something that forces structure — that makes you look at risks, alternatives, and a real action plan rather than just getting a paragraph of advice and moving on.

It's not perfect. The AI occasionally misses nuance or asks for info it should've inferred. But it's a solid starting point for thinking through decisions more clearly.

---

## License

MIT — use it however you want.
