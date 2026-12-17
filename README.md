# QuizLib

A static, serverless quiz application. The dropdown is driven by `quizzes/index.json`, so no Python, server, or backend is needed.

## Project files

- `index.html` — page structure
- `style.css` — all styling
- `script.js` — quiz and command-line logic
- `manifest.json` — PWA install metadata
- `sw.js` — service worker that caches the app and quizzes for offline use
- `icons/` — app icons
- `fonts/` — self-hosted Open Sans font
- `quizzes/index.json` — quiz catalogue used by the dropdown
- `quizzes/*.json` — individual quiz data files

### Current quizzes

| File | Items | Format |
| --- | --- | --- |
| `infosec_80_item_quiz.json` | 80 | `options` + `correct_index` (legacy string options) |
| `operating_systems_80_item_quiz.json` | 80 | `answerOptions` + `isCorrect` (per-answer rationales) |
| `theory_of_computation_80_item_quiz.json` | 80 | `answerOptions` + `isCorrect` (per-answer rationales) |
| `net_tech_1_80_item_quiz.json` | 80 | `answerOptions` + `isCorrect` (per-answer rationales) |
| `professional_issues_80_item_quiz.json` | 80 | `answerOptions` + `isCorrect` (per-answer rationales) |

## Install and use offline (PWA)

The site is a PWA. Visit it once while online, then:

- **Chrome/Edge desktop:** click the install icon in the address bar, or use *More tools → Install page as app*.
- **Android:** *Menu → Install app / Add to Home screen*.
- **iPhone/iPad:** Safari *Share → Add to Home Screen*.

After the first load, the app shell (HTML, CSS, JS, font, icons) and every quiz listed in `quizzes/index.json` are cached, so the app opens and runs with no network connection. Quiz data is fetched network-first, so newly added quizzes appear when online and fall back to the cached copy offline.

If you change `style.css`, `script.js`, `index.html`, or the icons, bump `CACHE_VERSION` in `sw.js` so returning visitors get the update. Quiz JSON files update automatically without a version bump.

## How to add another quiz

1. Put the new `.json` file inside `quizzes/`.

2. Add an entry for it in `quizzes/index.json`, following this format:

   ```json
   {
     "filename": "new_quiz.json",
     "title": "New Quiz",
     "questionCount": 50
   }
   ```

3. Deploy the updated folder to GitHub Pages (or any static host, such as Cloudflare Pages).

The dropdown reads `index.json`, so newly catalogued quizzes appear after deployment. No Python, server, or backend is needed.

## Quiz commands

While taking a quiz, a command line appears at the bottom of the page. Type a command and press Enter:

| Command | What it does |
| --- | --- |
| `end` | Ends the quiz with your current score. |
| `end -p` | Ends the quiz with a perfect score. |
| `do half` | Cuts the quiz length in half (never below the number of questions already answered). |
| `help` | Shows the command list in the terminal. |

Press `/` anywhere on the quiz screen to jump straight to the command input, and use `↑` / `↓` inside it to recall previously used commands. The command line is only shown during a quiz and disappears on the results screen.

## Quiz JSON format

Each quiz file must be **valid UTF-8 JSON** with a `title` and a non-empty `questions` array. Two question formats are supported — pick one and use it consistently for every question in the file.

### Format A (recommended): `options` + `correct_index`

Each option can carry its **own explanation**, so both correct and incorrect choices get useful feedback. This is the recommended format for new quizzes.

```json
{
  "title": "My First Quiz",
  "total_items": 2,
  "questions": [
    {
      "id": 1,
      "handout": "H1",
      "topic": "Basics",
      "question": "Which protocol secures web browsing?",
      "options": [
        { "text": "HTTP", "rationale": "HTTP sends data in plain text, without TLS." },
        { "text": "HTTPS", "rationale": "HTTPS adds TLS encryption on top of HTTP." },
        { "text": "FTP", "rationale": "FTP is for file transfer, not secure web browsing." },
        { "text": "SMTP", "rationale": "SMTP is used to send email." }
      ],
      "correct_index": 1,
      "correct_answer": "HTTPS",
      "hint": "Look for the protocol with TLS."
    },
    {
      "id": 2,
      "topic": "Networking",
      "question": "What does DNS stand for?",
      "options": [
        { "text": "Domain Name System", "rationale": "DNS maps hostnames to IP addresses." },
        { "text": "Data Network Service", "rationale": "That is not the name of a standard protocol." },
        { "text": "Digital Name Server", "rationale": "That is not the name of a standard protocol." }
      ],
      "correct_index": 0,
      "explanation": "DNS maps human-readable hostnames to IP addresses."
    }
  ]
}
```

**Legacy form still works:** options may be plain strings, with a single question-level `explanation` (used for the correct answer). `infosec_80_item_quiz.json` uses this form; the two newer quizzes use Format B below.

```json
{
  "question": "What does DNS stand for?",
  "options": ["Domain Name System", "Data Network Service", "Digital Name Server"],
  "correct_index": 0,
  "explanation": "DNS maps human-readable hostnames to IP addresses."
}
```

| Field | Required | Description |
| --- | --- | --- |
| `title` | Yes (top level) | Quiz name. Also becomes the browser tab title. |
| `questions` | Yes (top level) | Non-empty array of question objects. |
| `id`, `handout`, `total_items` | No | Ignored by the app; useful for bookkeeping. |
| `topic` | No | Small grey label shown above the question. |
| `question` | No | The question text. Defaults to `Question N` if missing. |
| `options` | Yes (this format) | Array of either answer strings or `{ "text", "rationale" }` objects. Displayed in shuffled order when shuffling is on. `explanation` is accepted as an alias for `rationale`. |
| `correct_index` | Yes (this format) | **Zero-based** index of the correct option (`0` = first option). |
| `correct_answer` | No | Overrides the correct-answer text shown in the results review. |
| `explanation` | No | Question-level explanation used only when options are plain strings (legacy). Ignored when options provide their own `rationale`. |
| `hint` | No | Adds a "Need a hint?" button below the question. |

After an answer, the app shows that option's explanation. For a wrong answer it also shows the correct option and its explanation.

### Format B (alternative): `answerOptions` + `isCorrect`

Use this when you want a different explanation for each choice. `operating_systems_80_item_quiz.json` and `theory_of_computation_80_item_quiz.json` use this format: each of their four options has its own `rationale`, so a wrong answer explains why that particular choice is wrong.

```json
{
  "title": "My Second Quiz",
  "questions": [
    {
      "question": "Which layer of the OSI model handles routing?",
      "topic": "Networking",
      "answerOptions": [
        {
          "text": "Network",
          "isCorrect": true,
          "rationale": "Routers operate at the Network layer (Layer 3)."
        },
        {
          "text": "Transport",
          "isCorrect": false,
          "rationale": "The Transport layer handles end-to-end delivery, not routing."
        }
      ]
    }
  ]
}
```

| Field | Required | Description |
| --- | --- | --- |
| `answerOptions` | Yes (this format) | Array of objects with `text`, `isCorrect`, and optional `rationale`. |
| `text` | Yes | Answer text. |
| `isCorrect` | Yes | `true` for the correct answer. Set it on **exactly one** option. |
| `rationale` | No | Feedback shown after the answer. Put one on every option if you want feedback for wrong answers too. |
| `question`, `topic`, `hint` | No | Same meaning as in Format A. |

### Rules for reliable display

- `questions` must be a **non-empty array**. An empty or missing array makes the quiz fail to load.
- Each question must have **either** `options` **or** `answerOptions`. A question with neither is rejected.
- Formats are handled per question, so you can mix them in the same file while converting gradually.
- `correct_index` is **zero-based** — `1` means the second option.
- Mark **exactly one** answer as correct in either format.
- Keep `questionCount` in `quizzes/index.json` equal to the real number of questions in the file. It is only the dropdown label, so a mismatch won't break the app, but it will mislead users.
- Escape quotes inside strings (`\"`) and avoid trailing commas — one syntax error makes the whole file unreadable.
- Validate before uploading with: `python3 -m json.tool quizzes/new_quiz.json > /dev/null`
