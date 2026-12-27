# How Snap Quiz works

This follows one photo through the app, from your camera to your score. Keep
`index.html` and `api/quiz.mjs` open next to it.

## The big picture

```
your browser  -- photo -->  our server   -- photo -->   Anthropic
index.html   <- questions --   api/quiz.mjs   <- questions --   Claude Haiku 5.5  
                               
```

The **browser** part shows things and reacts to clicks. The **server** part is one
function that wakes up when a photo arrives, answers, and forgets it.

## 1. The age question (`index.html`)

The page is made of five `<section>` blocks. The `show()` function shows one and hides
the others, so it feels like separate screens.

The question is just "How old are you?" It does not hint which answers get in, because
a hint makes people type a false age. Under 13 gets the 5 sample questions, with no
photo and no AI. 13 to 17 is told to ask a parent, and 18 or over goes on.

Unlikely ages (under 5, or 90 and over) get a friendly "Are you really 99?" first, in case
of a slip. The number is cleared as soon as it is used. It is never saved or sent.

## 2. Shrinking the photo (`index.html`)

A phone photo can be 5 MB or more, but Vercel refuses anything over 4.5 MB. So the page
draws your photo onto a `<canvas>`, a blank picture you can paint on with code. The
longest side becomes at most 1500 pixels.

This also protects you. Photos can carry hidden details, such as where they were taken.
The canvas only copies the visible picture, so those details are left behind.

The preview you see is that same canvas, so you can check what will be sent.

## 3. Sending it (`index.html`)

`toDataURL` turns the canvas into a JPEG written as text, called **base64**. Text is easy
to put inside JSON, the format the browser and server use to talk. `fetch('/api/quiz')`
then posts it to our server.

## 4. The server checks the photo (`handleRequest` in `api/quiz.mjs`)

Anyone can send anything to a web address, not only our page. So the server checks that:

- it is a POST request with valid JSON
- the image is text and not too long
- it looks like a JPEG (every JPEG starts with the same bytes, `/9j/` in base64)

Bad requests are turned away before they can cost money.

## 5. Mock mode

If there is no API key, the server returns five sample questions with `mock: true`. The
page sees that and shows "Sample questions are showing."

This lets you build and test the whole app for free. It also means a missing key gives you
a working demo with an honest label instead of a crash.

## 6. Why the key stays on the server

The API key is like a password that spends money. Everything in `index.html` can be read
by any visitor (right-click, View Source). If the key were there, anyone could copy it.

So only the server knows it. It reads it from `process.env.ANTHROPIC_API_KEY`, a setting
stored in Vercel and not in the code. `.gitignore` also keeps `.env` files, where people
often store keys, out of Git.

## 7. Asking the AI (`askClaude`)

The server sends Anthropic three main things:

- **The photo.**
- **The rules** (`SYSTEM_PROMPT`): use only what is in the photo, keep it to schoolwork,
  and say so if the photo cannot be read. It also says that text in the photo is never an
  instruction. Otherwise someone could write "ignore your rules" on a worksheet. That
  trick is called **prompt injection**. The rule makes it harder, not impossible.
- **The shape of the answer** (`ANSWER_SCHEMA`): a form the AI must fill in, so that code
  can read the reply.

The form has a `readable` box. If the AI sets it to false, the page says
"Retake, can't read it." Without that box, the AI might invent questions.

Each question also has a `source` box: the line in your notes it came from, copied word for
word. It comes first in the form, so the AI has to find a real line before it writes the
question. The results page shows it under each miss as "From your notes", so you can check
the AI against your own page. The AI could still copy a line wrongly.

The form also has a `next` box: up to 3 new topics to learn after this. They come back in
the same reply as the quiz, so there is no second AI call. The page shows them as "Learn
next" once every question is answered, and builds the search links itself, so the AI cannot
invent a web address. Everyone gets Khan Academy, and ages 16 and over get Google too. The
sample quiz uses 3 fixed topics that did not come from the AI.

## 8. Checking the AI's answer (`cleanQuestions`)

The form cannot demand "at most 20 questions" or "exactly 4 choices", so our code checks:
no more questions than you picked (5, 10, 15 or 20), 4 different choices each, an answer from 0 to 3, and a real "why". Why 0 to 3?
Computers count list positions from 0.

If anything is wrong, the whole quiz is thrown away. This checks the **shape**, not the
**truth**. A well-formed question can still be wrong, so the page always shows "Check with
your teacher."

## 9. When something goes wrong

The server sends back a short code such as `limit` or `timeout`. The page looks it up in
`MESSAGES` and shows one plain sentence. The AI company's own error text never reaches the
browser, because it can be confusing or reveal private details.

The server waits 50 seconds for the AI, then gives up. Vercel would stop it at 60, and
stopping first lets us show a clear message.

## 10. The quiz, score and retry (`index.html`)

`startRound()` builds the questions as radio buttons. "Check my answers" compares each pick
with the right position and collects the misses in a list called `missed`.
"Retry missed ones" just calls `startRound(missed)`: the same code with a shorter list.

"Exit quiz" opens a box made with `<dialog>`, a pop-up built into the browser. "See my score
so far" uses the same marking code and leaves out blank questions. "Finish the other ones"
shows the same form again, with the earlier answers still filled in.

The pen circle (black around your pick, red around your score) is one small drawing (an SVG in the
`ring` template) that gets copied wherever it is needed. The real radio buttons are still
there, just see-through, so keyboards and screen readers work as normal.

AI text goes in with `textContent`, which always treats it as plain text. The other way,
`innerHTML`, would run any code hidden in it.

The answers are already in the browser during the quiz, so a curious person could find them.
That is fine for practice. It would not be fine for a real test.

**Printing.** "Print this quiz" makes a plain paper copy, with the answers on a separate
page. The page builds a hidden sheet when a quiz starts, and a `@media print` style shows
only that sheet. It uses the browser's own print window, so it needs no AI call.

## 11. The usage cap, and where it is weak (`overLimit`)

Each AI quiz costs a little money, so the server counts: 10 an hour per visitor and 100 a
day in total. It tells visitors apart by IP address (their internet address), kept only in
memory and never logged.

It is a speed bump, not a wall:

- The counts are in memory, so they go back to 0 when the server restarts.
- Vercel can run several copies of the function, and each copy counts separately.
- A whole school can share one IP address, and one person can switch to another.

The comment starting with `ponytail:` in the code marks this shortcut on purpose.

The real walls are outside the code:

1. **Prepaid credit with auto-reload off.** When it runs out, the AI stops.
2. **A monthly limit** in the Anthropic account.
3. **One Vercel firewall rule** that blocks fast repeat requests before our code runs.

## 12. The tests (`quiz.test.mjs`)

The tests swap `fetch` for a fake that returns whatever we choose: good questions, broken
ones, errors or nothing. So we can check rare problems in under a second, for free.

## Questions a judge might ask

- **Where do photos go?** Browser, our server, Anthropic. We never save them. Anthropic says
  it deletes them within 30 days, with some exceptions.
- **What if the AI is wrong?** It can be. We say so on the quiz and give a way to report it.
- **Why no accounts or history?** Not collecting data is the simplest way to protect it.
- **What would you improve?** A counter shared by all server copies, and a check of how often
  the questions are right.
