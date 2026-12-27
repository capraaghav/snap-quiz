// Run with: node --test
// fetch is replaced with a fake, so these tests never contact the real AI.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import quiz from './api/quiz.mjs';

const JPEG = '/9j/4AAQSkZJRgAB';
const goodQuestions = () =>
  [1, 2, 3, 4, 5].map((n) => ({ question: `Q${n}?`, choices: ['a', 'b', 'c', 'd'], answer: 2, why: 'Because.' }));

let aiCalls;
let visitor = 0;

beforeEach(() => {
  process.env.ANTHROPIC_API_KEY = 'fake-key-for-tests';
  aiCalls = [];
  console.error = () => {};
});

function fakeAi(status, body) {
  globalThis.fetch = async (url, options) => {
    aiCalls.push(JSON.parse(options.body));
    return Response.json(body, { status });
  };
}
const aiSays = (quizJson, stop_reason = 'end_turn') =>
  fakeAi(200, {
    stop_reason,
    content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(quizJson) }],
  });

// Each call is a new visitor unless a test names one.
async function send(body, { method = 'POST', ip = `visitor-${visitor++}` } = {}) {
  const request = new Request('http://test/api/quiz', {
    method,
    headers: { 'x-forwarded-for': ip },
    body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });
  const response = await quiz.fetch(request);
  return { status: response.status, ...(await response.json()) };
}

test('bad input is rejected before any AI call', async () => {
  aiSays({ readable: true, questions: goodQuestions() });
  assert.equal((await send(null, { method: 'PUT' })).status, 405);
  for (const body of ['not json', 'null', {}, { image: 5 }, { image: '' }, { image: 'iVBORw0KGgoAAAAN' },
    { image: JPEG, count: 21 }, { image: JPEG, count: '10' }, { image: JPEG, count: 1000 },
    { image: 'data:image/jpeg;base64,' + JPEG }, { image: '/9j/<script>' }]) {
    assert.deepEqual(await send(body), { status: 400, error: 'bad_request' });
  }
  assert.equal((await send({ image: '/9j/' + 'A'.repeat(4_000_000) })).status, 413);
  assert.equal(aiCalls.length, 0);
});

test('the under-13 sample quiz never calls the AI, even with a key set', async () => {
  aiSays({ readable: true, questions: goodQuestions() });
  const reply = await send(null, { method: 'GET' });
  assert.equal(reply.status, 200);
  assert.equal(reply.mock, true);
  assert.equal(reply.questions.length, 5);
  assert.equal(reply.next.length, 3);
  assert.equal(aiCalls.length, 0);
});

test('no key gives 5 sample questions and no AI call', async () => {
  delete process.env.ANTHROPIC_API_KEY;
  fakeAi(200, {});
  const reply = await send({ image: JPEG });
  assert.equal(reply.mock, true);
  assert.equal(aiCalls.length, 0);
  // The samples must pass the same checks as real AI questions.
  process.env.ANTHROPIC_API_KEY = 'fake-key-for-tests';
  aiSays({ readable: true, questions: reply.questions });
  assert.deepEqual((await send({ image: JPEG })).questions, reply.questions);
});

test('a good AI reply is passed on', async () => {
  aiSays({ readable: true, questions: goodQuestions() });
  assert.deepEqual(await send({ image: JPEG }), { status: 200, mock: false, questions: goodQuestions(), next: [] });
  assert.equal(aiCalls[0].model, 'claude-haiku-5-5');
  assert.equal(aiCalls[0].messages[0].content[0].source.data, JPEG);
});

test('quizzes can have up to 20 questions, or fewer if the photo is short', async () => {
  const twenty = [1, 2, 3, 4].flatMap(goodQuestions);
  aiSays({ readable: true, questions: twenty });
  assert.equal((await send({ image: JPEG, count: 20 })).questions.length, 20);
  assert.match(aiCalls[0].messages[0].content[1].text, /20-question/);
  assert.equal((await send({ image: JPEG, count: 10 })).error, 'ai_error'); // more than asked for
  aiSays({ readable: true, questions: goodQuestions() });
  assert.equal((await send({ image: JPEG, count: 20 })).questions.length, 5);
});

test('broken AI questions are never shown', async () => {
  const breakIt = [
    (q) => (q.length = 0),
    (q) => q.push(q[0]),
    (q) => (q[0].choices = ['a', 'b', 'c']),
    (q) => (q[0].choices = ['a', 'a ', 'c', 'd']),
    (q) => (q[0].choices = ['a', 'b', 'c', '']),
    (q) => (q[0].answer = 4),
    (q) => (q[0].answer = '2'),
    (q) => (q[0].why = '  '),
    (q) => delete q[0].question,
    (q) => (q[0] = null),
  ];
  for (const change of breakIt) {
    const questions = goodQuestions();
    change(questions);
    aiSays({ readable: true, questions });
    assert.deepEqual(await send({ image: JPEG }), { status: 502, error: 'ai_error' }, String(change));
  }
});

test('the line from the notes is passed on, and a missing one is fine', async () => {
  const questions = goodQuestions();
  questions[0].source = ' 3/4 = 0.75 ';
  questions[1].source = '';
  questions[2].source = 7;
  aiSays({ readable: true, questions });
  const reply = await send({ image: JPEG });
  assert.equal(reply.status, 200);
  assert.deepEqual(reply.questions.map((q) => q.source), ['3/4 = 0.75', undefined, undefined, undefined, undefined]);
});

test('at most 3 topics to learn next, and bad ones never break the quiz', async () => {
  const good = { topic: ' Cellular respiration ', why: 'It uses the sugar.' };
  const clean = { topic: 'Cellular respiration', why: 'It uses the sugar.' };
  for (const [next, expected] of [
    [[good, good, good, good], [clean, clean, clean]],
    [[null, { topic: '', why: 'x' }, { topic: 'x' }, { topic: 'x'.repeat(81), why: 'x' }, good], [clean]],
    ['nope', []],
    [undefined, []],
  ]) {
    aiSays({ readable: true, questions: goodQuestions(), next });
    const reply = await send({ image: JPEG });
    assert.equal(reply.status, 200);
    assert.deepEqual(reply.next, expected);
  }
});

test('unreadable, refused and cut-off replies get their own codes', async () => {
  aiSays({ readable: false, questions: [] });
  assert.equal((await send({ image: JPEG })).error, 'unreadable');
  fakeAi(200, { stop_reason: 'refusal', content: [] });
  assert.equal((await send({ image: JPEG })).error, 'refused');
  aiSays({ readable: true, questions: goodQuestions() }, 'max_tokens');
  assert.equal((await send({ image: JPEG })).error, 'ai_error');
  fakeAi(200, { stop_reason: 'end_turn', content: [{ type: 'text', text: '{"readable": tr' }] });
  assert.equal((await send({ image: JPEG })).error, 'ai_error');
});

test('API errors become short codes with no raw text', async () => {
  const cases = [
    [429, 'SECRET', 'limit'],
    [402, 'SECRET', 'limit'],
    [400, 'You have reached your specified API usage limits. SECRET', 'limit'],
    [400, 'Your credit balance is too low SECRET', 'limit'],
    [400, 'SECRET', 'ai_error'],
    [401, 'SECRET', 'ai_error'],
    [504, 'SECRET', 'timeout'],
    [529, 'SECRET', 'ai_error'],
  ];
  for (const [status, message, expected] of cases) {
    fakeAi(status, { type: 'error', error: { type: 'x', message } });
    const reply = await send({ image: JPEG });
    assert.equal(reply.error, expected, `${status} ${message}`);
    assert.ok(!JSON.stringify(reply).includes('SECRET'));
  }
});

test('timeouts and lost connections are handled', async () => {
  globalThis.fetch = async () => { throw new DOMException('slow', 'TimeoutError'); };
  assert.deepEqual(await send({ image: JPEG }), { status: 504, error: 'timeout' });
  globalThis.fetch = async () => { throw new TypeError('no network'); };
  assert.deepEqual(await send({ image: JPEG }), { status: 502, error: 'ai_error' });
});

// Keep this test last: it uses up the daily total.
test('one visitor is stopped after 10 calls, everyone after 100', async () => {
  aiSays({ readable: true, questions: goodQuestions() });
  for (let i = 0; i < 10; i++) assert.equal((await send({ image: JPEG }, { ip: 'same' })).status, 200);
  assert.deepEqual(await send({ image: JPEG }, { ip: 'same' }), { status: 429, error: 'limit' });
  assert.equal(aiCalls.length, 10);
  assert.equal((await send({ image: JPEG })).status, 200);
  let last;
  for (let i = 0; i < 100; i++) last = await send({ image: JPEG });
  assert.equal(last.error, 'limit');
  assert.ok(aiCalls.length < 100);
});
