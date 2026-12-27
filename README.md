# Snap Quiz

Take a photo of a worksheet or your notes and get a practice quiz of up to 20 questions.
Answer it, see your score, read a short "why" for each miss, then retry the ones
you missed.

**Try it:** https://snap-quiz-one.vercel.app/

- **From your notes:** each miss shows the line in your notes that the question came
  from, so you can check the AI against your own page.
- **Learn next:** when you finish, you get up to 3 new topics to learn, with links to
  search for them on Khan Academy (and Google from age 16).
- **Print it:** make a paper copy, with the answers on a separate page.
- **Under 13:** a sample quiz that needs no photo and sends nothing to the AI.

Made for Cosmo Hacks (theme: Tech for Student & Community Life).

## Files

| File | What it is |
| --- | --- |
| `index.html` | The whole page: layout, style and browser code |
| `caveat-brush.woff2` | The handwriting font for the notes and score, [Caveat Brush](https://github.com/google/fonts/tree/main/ofl/caveatbrush), under the SIL Open Font License |
| `api/quiz.mjs` | The one server function. It talks to the AI |
| `local.mjs` | Runs the app on your own computer. Vercel does not need it |
| `quiz.test.mjs` | Tests |
| `EXPLAIN.md` | How it all works, in plain words |

There is nothing to install except [Node.js](https://nodejs.org) (built and tested on version 25).

## Try it on your computer (mock mode)

```
cd ~/Desktop/worksheet-quiz
node local.mjs
```

Open http://localhost:3000. Press Ctrl+C in the terminal to stop.

With no API key set, you always get the same 5 sample questions and the page says
so. Nothing goes to the AI and it costs nothing.

## Run the tests

```
node --test
```

The tests use a fake AI, so they need no key and no internet.

## Putting it online (a parent does this part)

The accounts and the bill should belong to an adult. Do the steps in this order, so
that the spending limits exist before the key does.

1. **Anthropic account.** Sign up at https://platform.claude.com with your own
   account. On the Billing page, buy a small amount of prepaid credit and make sure
   **auto-reload is off**.
2. **Monthly limit.** Set a low limit at https://platform.claude.com/spending/spend-limits.
3. **Vercel account.** Sign up at https://vercel.com. The free Hobby plan is for
   personal, non-commercial use only.
4. **Opt out of AI training.** Vercel's terms let it train AI on Hobby users' content
   unless you opt out in the team account settings.
5. **Import the project** into Vercel. No framework and no build command.
6. **API key.** Create a key in the Anthropic Console and paste it straight into
   Vercel's Environment Variables as `ANTHROPIC_API_KEY`. Do not put it in a file,
   a chat, an email or the code. Redeploy so that it takes effect.
7. **Firewall rule (recommended).** Hobby allows one rate limit rule. Use it on the
   path `/api/quiz`, for example 10 requests per 10 minutes for each IP address.
8. **Test it** with a clear worksheet, a blurry photo and a photo that is not
   schoolwork, before sharing the link.

To turn the AI off, delete the key in the Anthropic Console. The app will show an
error. If you also remove it from Vercel and redeploy, the app goes back to samples.

**Cost.** On 2026-12-23 the listed price for Claude Haiku 5.5 was $0.10 per million
input tokens and $0.50 per million output tokens (prompts up to 100,000 tokens).
The code caps each reply at 16,000 tokens, so one quiz should cost about one cent at most.

**Before sharing it with students.** Anthropic publishes
[guidelines for organizations serving minors](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors).
They ask for safety features, telling users that they are using AI, and following
child privacy laws. Read them first. Nobody has checked this app for legal
compliance, and it does not claim any.

**Reporting bad questions.** `REPORT_LINK` near the top of the script in `index.html`
opens a Google Form. It asks for no name or email. If you empty it, the page says to
tell the person who shared the app.

## Limits

- The AI can write wrong questions, wrong answers or wrong explanations. The code
  checks the shape of a quiz, not whether it is true.
- It can also copy a line from your notes wrongly, or suggest a topic that does not fit.
- The age question trusts whatever is typed. Reloading the page asks again.
- The app asks people not to include names and faces, but it cannot detect them.
- The built-in usage cap (10 quizzes an hour per visitor, 100 a day in total) can be
  got around. See `EXPLAIN.md`. Prepaid credit with auto-reload off is the real cap.
- Everyone on one school network can look like one visitor and share those 10.
- Some browsers cannot open HEIC photos. JPG and PNG work.
- The real AI has been tried by hand, but nobody has measured how often its questions
  are right. The automatic tests use fake replies.

## How AI was used

- **Building it:** Claude Code (an AI coding tool by Anthropic) researched, wrote and
  tested the code and these documents, working from the student's design.
- **Inside the app:** Claude Haiku 5.5 reads the photo and writes the questions.

### My part

I got the idea when I was looking for hackathons that I would enjoy and I came upon
Cosmo Hacks. I remembered all the times when I was studying for a math or science test
and I just had a bunch of notes lying around, not knowing what to do with them. I
wanted a way to help students that have struggles with the same issues as me, because
rereading notes simply cannot test what you know and what you don't, leaving students
like me helpless.

I planned what the app does: students take pictures of their worksheets or notes, get
up to 20 questions at a time, see why they missed any, and retry only the ones they
missed. I also decided that the photos wouldn't be saved to our servers because of
privacy issues.

One problem was that the first few designs didn't work and looked very bland (AI Slop).
I chose to implement a more bold design, one that would actually look like a student's
workspace.

I tested it by giving the software some of my own notes and worksheets and then going
through the questions, getting some answers wrong on purpose, and noticed retrying the
missed questions was faster and more effective than starting over.
