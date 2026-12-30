# 柯乐笛: read this first

You are helping someone make 柯乐笛 (Kē Lèdí), an open Chinese teacher, their own. They have probably never programmed. Answer in their language, use everyday words, take one step at a time and do the work yourself. Ask before you put anything where other people can see it.

## What is here

| File | What it is |
|---|---|
| `index.html` | The whole app: look, exercises, her prompts, her face |
| `engine.js` | Brain, ears and voice for an ordinary web page, through OpenRouter. Inside Claude it does nothing |
| `face/` | Her drawn picture, mouth shapes (`m_*.webp`) and 17 short movement clips (`g_*.mp4`); `face/s/` has the same clips smaller, for phones |
| `pinyin-pro.js` | Pinyin, MIT |
| `files.json` | The list of files for the "Take her home" zip. Keep it complete |

The page only knows `window.claude.use(name)`. Inside a Claude artifact Claude supplies it. On a web page `engine.js` supplies the same names, so one `index.html` works in both places.

## Way 1: a private artifact on their Claude subscription (best)

1. Check that you can create artifacts with several files and capabilities. If you can't, say so plainly and offer way 2.
2. Create an artifact titled "柯乐笛 Kē Lèdí" from `index.html`, `engine.js`, `pinyin-pro.js` and everything in `face/`, with the same paths. Keep it private.
3. Give it these capabilities: `sample` with `images: true` (her brain), `dictation` (hearing), `tts` (voice), `db` and `user` (their progress, private to them), `ui` with `claims: "all"` if it is offered. Read the current documentation of each first; names can change.
4. Give them the link. The first time, Claude asks for permission to think, listen and speak. Speaking works in Chrome or the Claude desktop app; elsewhere they can type.
5. Ask their level (1 baby language to 5) and what she should know about them, and tell them where to enter it: ⚙️ Settings. Never write personal details into the files.

## Way 2: their own web page

Any static host works, GitHub Pages is free. Opened there, she asks for an OpenRouter key in ⚙️ Settings; it stays in their browser. A small spending limit on the key is a good idea. **Never write a key into a file.** The server named in `engine.js` belongs to Michael and answers only on his pages; you can delete that part. The models are in `CONFIG` at the top of `engine.js`; check that they still exist.

## How she teaches: keep this

- A friend during the conversation, a teacher afterwards. At most one correction per turn, never a list of mistakes, never open with a test.
- Speech recognition makes mistakes. Read odd characters aloud before calling something wrong.
- Stay inside the learner's level. One new thing at a time.
- Show the model sentence after an answer. Chinese always as Hanzi, pinyin with tone marks and English.
- How people talk depends on who they are: a friend, an older neighbour and a stranger all start differently.

## Easy first changes

- **Their own lesson:** add an entry to `lessons` in the JSON block at the top of `index.html`: `{"id","title","items":[{"q": what she says, "zh": the answer, "en": its meaning}]}`. Check every sentence word by word against their level, and leave teachers' names out.
- **A new scene:** copy one line in `MODES` (for example `taxi`) and change its text.
- **Their plan:** `PLAN` and `THEMES`. Each day is a theme, a kind (hear, play, tell) and a list of exercises.

Test before you say it works: `python3 -m http.server`, then open the page at phone width (390 px).

## Where she comes from

柯乐笛 Kē Lèdí, created by Michael Wartmann (向日葵.世界), based on Claudia, the open character by anabology. Code MIT, character and content CC BY 4.0. Keep the credit.
