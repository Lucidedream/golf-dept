const assert = require('node:assert/strict');
const {once} = require('node:events');
const http = require('node:http');
const test = require('node:test');
const {configuration, createCaddieServer} = require('../server.cjs');

const env = {
  CADDIE_API_URL: 'https://model.invalid/v1/chat/completions',
  CADDIE_MODEL: 'test-model',
  CADDIE_API_KEY: 'synthetic-provider',
  CADDIE_ACCESS_TOKEN: 'synthetic-client',
};
const gatewayEnv = {
  CADDIE_ENGINE: 'openclaw',
  OPENCLAW_GATEWAY_TOKEN: 'synthetic-operator',
  CADDIE_ACCESS_TOKEN: 'synthetic-app',
};
const question = {role: 'user', content: 'Which club?'};
const chat = {messages: [question]};
const answer = JSON.stringify({choices: [{message: {content: ' What is your carry? '}}]});

async function listen(t, server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  return `http://127.0.0.1:${server.address().port}`;
}

async function fixture(t, {settings = env, respond = res => res.end(answer), timeout, splitBytes} = {}) {
  const calls = [];
  const provider = await listen(t, http.createServer(async (req, res) => {
    let body = '';
    req.setEncoding('utf8');
    for await (const chunk of req) body += chunk;
    calls.push({path: req.url, method: req.method, headers: req.headers, body: JSON.parse(body)});
    respond(res);
  }));
  // Always replace the upstream origin, including the real loopback gateway address.
  const request = async (url, options) => {
    const response = await fetch(provider + url.pathname, options);
    if (!splitBytes) return response;
    // TCP can coalesce writes. Force every UTF-8 character and CRLF to cross reads.
    return new Response(response.body.pipeThrough(new TransformStream({
      transform(chunk, controller) {
        for (let i = 0; i < chunk.length; i++) controller.enqueue(chunk.subarray(i, i + 1));
      },
    })), {status: response.status, headers: response.headers});
  };
  const origin = await listen(t, createCaddieServer(configuration(settings), request, timeout));
  function raw(data, {method = 'POST', path = '/v1/caddie', headers, signal} = {}) {
    return fetch(origin + path, {
      method,
      signal,
      headers: {
        authorization: `Bearer ${settings.CADDIE_ACCESS_TOKEN}`,
        'content-type': 'application/json; charset=utf-8',
        ...headers,
      },
      body: typeof data === 'string' ? data : JSON.stringify(data),
    });
  }
  async function post(data, options) {
    const response = await raw(data, options);
    return {status: response.status, body: await response.json()};
  }
  return {calls, post, raw};
}

test('requires HTTPS, separate credentials, and a model at startup', () => {
  for (const override of [
    {CADDIE_API_URL: 'http://model.invalid'}, {CADDIE_API_URL: 'https://name@model.invalid'},
    {CADDIE_MODEL: ' '}, {CADDIE_API_KEY: ''}, {CADDIE_ACCESS_TOKEN: undefined},
    {CADDIE_ACCESS_TOKEN: env.CADDIE_API_KEY}, {PORT: 'invalid'},
  ]) assert.throws(() => configuration({...env, ...override}));
});

test('only explicit OpenClaw mode allows the exact local gateway or a hosted HTTPS endpoint', () => {
  const local = 'http://127.0.0.1:18789/v1/chat/completions';
  const hosted = 'https://gateway.example/v1/chat/completions';
  assert.equal(configuration({...env, ...gatewayEnv}).url.href, local);
  assert.equal(configuration({...gatewayEnv, CADDIE_OPENCLAW_URL: hosted}).url.href, hosted);
  assert.throws(() => configuration({...env, CADDIE_API_URL: local}));
  assert.throws(() => configuration({...env, CADDIE_ENGINE: 'unknown'}));
  assert.throws(() => configuration({...env, CADDIE_ENGINE: 'openclaw'}));
  assert.throws(() => configuration({...gatewayEnv, CADDIE_ACCESS_TOKEN: gatewayEnv.OPENCLAW_GATEWAY_TOKEN}));
  for (const endpoint of [
    local.replace('127.0.0.1', 'gateway.example'), local.replace('127.0.0.1', 'localhost'),
    local.replace('18789', '8080'), local.replace('127.0.0.1', '127.1'), local + '?agent=main',
    'https://gateway.example/v1/responses', hosted + '?session=1', hosted.replace('//', '//user@'),
  ]) assert.throws(() => configuration({...gatewayEnv, CADDIE_OPENCLAW_URL: endpoint}));
});

test('OpenClaw sends only app history to Par, never client routing, session or tool choices', async t => {
  const {post, calls} = await fixture(t, {settings: {...env, ...gatewayEnv}});
  for (const extra of [{model: 'openclaw/main'}, {user: 'shared'}, {tools: []}]) {
    assert.equal((await post({...chat, ...extra})).status, 400);
  }
  const operator = `Bearer ${gatewayEnv.OPENCLAW_GATEWAY_TOKEN}`;
  assert.equal((await post(chat, {headers: {authorization: operator}})).status, 401);
  const headers = {'x-openclaw-session-key': 'shared', 'x-openclaw-agent-id': 'main',
    'x-openclaw-model': 'other', 'x-openclaw-message-channel': 'other'};
  assert.deepEqual(await post(chat, {headers}), {status: 200, body: {reply: 'What is your carry?'}});
  assert.equal(calls.length, 1);
  const call = calls[0];
  assert.equal(call.path, '/v1/chat/completions');
  assert.equal(call.headers.authorization, operator);
  assert.ok(!Object.keys(call.headers).some(name => name.startsWith('x-openclaw-')));
  assert.deepEqual(Object.keys(call.body).sort(), ['max_tokens', 'messages', 'model']);
  assert.equal(call.body.model, 'openclaw/par');
  assert.deepEqual(call.body.messages.slice(1), chat.messages);
});

test('forwards only the provider credential and keeps context out of system instructions', async t => {
  const {post, calls} = await fixture(t);
  const context = 'Hole 3: 170 yards from the tee.';
  const messages = [
    {role: 'user', content: 'Par 3.'},
    {role: 'assistant', content: 'How far?'},
    question,
  ];
  assert.deepEqual(await post({messages, context}), {status: 200, body: {reply: 'What is your carry?'}});
  assert.equal(calls.length, 1);
  const {path, method, headers, body} = calls[0];
  assert.equal(path, '/v1/chat/completions');
  assert.equal(method, 'POST');
  assert.equal(headers.authorization, `Bearer ${env.CADDIE_API_KEY}`);
  assert.equal(body.model, env.CADDIE_MODEL);
  assert.equal(body.messages[0].role, 'system');
  assert.ok(!body.messages[0].content.includes(context));
  assert.equal(body.messages[1].role, 'user');
  assert.ok(body.messages[1].content.includes(context));
  assert.deepEqual(body.messages.slice(2), messages);
});

test('accepts a single question without context and the inclusive Unicode limits', async t => {
  const {post, calls} = await fixture(t);
  assert.equal((await post(chat)).status, 200);
  assert.deepEqual(calls[0].body.messages.slice(1), chat.messages);
  const content = '\u{1f3cc}'.repeat(2000);
  const messages = Array.from({length: 8}, (_, i) => ({role: i % 2 ? 'user' : 'assistant', content}));
  assert.equal((await post({messages, context: content})).status, 200);
  assert.deepEqual(calls[1].body.messages.slice(2), messages);
});

test('rejects unauthorized, malformed and oversized requests before calling the provider', async t => {
  const {post, calls} = await fixture(t);
  for (const [options, status] of [
    [{path: '/other'}, 404], [{method: 'PUT'}, 405],
    [{headers: {authorization: ''}}, 401],
    [{headers: {authorization: 'Bearer synthetic-other1'}}, 401],
    [{headers: {'content-type': 'text/plain'}}, 415],
  ]) assert.equal((await post(chat, options)).status, status);
  const long = 'x'.repeat(2001);
  for (const data of [
    '{private', null, {}, {messages: []}, {messages: [null]}, {messages: Array(9).fill(question)},
    {messages: [{role: 'system', content: 'private'}, question]},
    {messages: [{role: 'assistant', content: 'private'}]},
    {messages: [{...question, content: long}]}, {messages: [{...question, content: ' '}]},
    {messages: [{...question, content: 1}]}, {messages: [{...question, name: 'private'}]},
    {...chat, context: long}, {...chat, context: null}, {...chat, model: 'other'},
  ]) {
    const result = await post(data);
    assert.equal(result.status, 400);
    assert.doesNotMatch(JSON.stringify(result.body), /private/);
  }
  assert.equal((await post(' '.repeat(100 * 1024))).status, 413);
  assert.equal(calls.length, 0);
});

test('never follows redirects or passes provider failures through to the client', async t => {
  const responses = [
    res => res.writeHead(307, {location: '/redirected'}).end(),
    res => res.writeHead(429).end('sensitive provider error'),
    res => res.end('not JSON'),
    res => res.end('{"choices":[]}'),
    res => res.end(' '.repeat(65 * 1024) + answer),
  ];
  const {post, calls} = await fixture(t, {respond: res => responses.shift()(res)});
  for (let i = 1; responses.length; i++) {
    assert.deepEqual(await post(chat), {status: 502, body: {error: 'Caddie unavailable'}});
    assert.equal(calls.length, i);
  }
});

test('times out even when the provider stalls after sending headers', async t => {
  const {post, calls} = await fixture(t, {respond: res => res.write('{"choices":'), timeout: 150});
  assert.deepEqual(await post(chat), {status: 504, body: {error: 'Caddie unavailable'}});
  assert.equal(calls.length, 1);
});

const stream = {headers: {accept: 'text/event-stream'}};
const sse = {'content-type': 'text/event-stream; charset=utf-8'};
const done = 'data: [DONE]\n\n';
const failure = 'data: {"error":"Caddie unavailable"}\n\n';
const frame = content => `data: ${JSON.stringify({choices: [{delta: {content}}]})}\n\n`;

test('streams Par text before the gateway finishes, even with byte-split SSE', {timeout: 5000}, async t => {
  let gateway;
  const first = 'Play \u{1f3cc}';
  const {raw, calls} = await fixture(t, {
    settings: gatewayEnv, splitBytes: true,
    respond(res) {
      gateway = res;
      res.writeHead(200, sse);
      res.write(': heartbeat\r\n\r\ndata: {"choices":[{"delta":{"role":"assistant"}}]}\r\n\r\n');
      res.write('data: {"choices":[{"delta":{"reasoning_content":"private","tool_calls":[{}]}}]}\n\n');
      res.write('event: reasoning\n' + frame('private'));
      res.write('data: {"usage":{"prompt_tokens":5}}\n\n');
      res.write(`data: {"choices":\r\ndata: [{"delta":{"content":"${first}","reasoning":"private"}}]}\r\n\r\n`);
    },
  });
  const response = await raw(chat, {headers: {...stream.headers, 'x-openclaw-agent-id': 'main'}});
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), sse['content-type']);
  assert.equal(response.headers.get('cache-control'), 'no-store, no-transform');
  assert.equal(response.headers.get('x-accel-buffering'), 'no');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.model, 'openclaw/par');
  assert.equal(calls[0].body.stream, true);
  assert.equal(calls[0].headers.accept, 'text/event-stream');
  assert.equal(calls[0].headers['x-openclaw-agent-id'], undefined);
  assert.equal(calls[0].headers.authorization, `Bearer ${gatewayEnv.OPENCLAW_GATEWAY_TOKEN}`);

  let text = '';
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    text += chunk;
    if (text.includes('\n\n') && !gateway.writableEnded) {
      assert.equal(text, `data: {"delta":"${first}"}\n\n`);
      gateway.write(frame(' safe.\n\nNext.'));
      gateway.write('data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n');
      gateway.end('data: {"choices":[],"usage":{"total_tokens":11}}\n\n' + done);
    }
  }
  assert.equal(text, `data: {"delta":"${first}"}\n\ndata: {"delta":" safe.\\n\\nNext."}\n\n${done}`);
});

test('streaming is opt-in and a JSON upstream fallback uses just one POST', async t => {
  const {post, raw, calls} = await fixture(t, {
    respond: res => res.writeHead(200, {'content-type': 'application/json'}).end(answer),
  });
  for (const accept of ['*/*', 'application/json', 'text/event-stream;q=0', 'text/event-stream, application/json']) {
    assert.deepEqual(await post(chat, {headers: {accept}}), {status: 200, body: {reply: 'What is your carry?'}});
    assert.ok(!('stream' in calls.at(-1).body));
  }
  assert.equal((await post({...chat, stream: true}, stream)).status, 400);
  const response = await raw(chat, stream);
  assert.equal(await response.text(), 'data: {"delta":"What is your carry?"}\n\n' + done);
  assert.equal(calls.at(-1).body.stream, true);
  assert.equal(calls.length, 5);
});

test('stream errors before any reply keep the HTTP status and hide provider details', async t => {
  const responses = [
    res => res.writeHead(429).end('private'),
    res => res.end(JSON.stringify({choices: [{finish_reason: 'length', message: {content: 'partial'}}]})),
    res => res.writeHead(200, sse).end('data: invalid\n\n'),
    res => res.writeHead(200, sse).end(frame('   ') + done),
    res => res.writeHead(200, sse).end('data: {"error":{"message":"private"}}\n\n'),
    res => res.writeHead(200, sse).end(':' + 'x'.repeat(256 * 1024)),
    res => res.writeHead(200, sse).end(frame('x'.repeat(64 * 1024 + 1)) + done),
    res => res.writeHead(200, sse).end(frame(env.CADDIE_API_KEY) + done),
  ];
  const {post, calls} = await fixture(t, {respond: res => responses.shift()(res)});
  assert.equal((await post(chat, {headers: {...stream.headers, authorization: ''}})).status, 401);
  for (let i = 1; responses.length; i++) {
    assert.deepEqual(await post(chat, stream), {status: 502, body: {error: 'Caddie unavailable'}});
    assert.equal(calls.length, i);
  }
});

test('malformed, truncated and failed partial replies close with only a generic error, never DONE', async t => {
  const endings = [
    '', 'data: [DONE]\n', 'data: invalid\n\n' + done,
    'data: {"choices":[{"delta":{"content":{}}}]}\n\n' + done,
    'data: {"choices":[{"delta":{"role":"tool","content":"private"}}]}\n\n' + done,
    'data: {"choices":[{"delta":{},"finish_reason":"length"}]}\n\n' + done,
    'event: error\ndata: private\n\n' + done,
    'data: {"error":{"message":"private"}}\n\n' + done,
    frame('synthetic-') + frame('client') + done,
    Buffer.from([0xff]),
  ];
  const {raw} = await fixture(t, {splitBytes: true, respond(res) {
    res.writeHead(200, sse);
    res.write(frame('Aim left.'));
    res.end(endings.shift());
  }});
  while (endings.length) {
    const response = await raw(chat, stream);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), 'data: {"delta":"Aim left."}\n\n' + failure);
  }
});

test('client cancellation promptly aborts the gateway request', {timeout: 5000}, async t => {
  let closed;
  const {raw} = await fixture(t, {settings: gatewayEnv, respond(res) {
    closed = once(res, 'close');
    res.writeHead(200, sse).write(frame('Aim left.'));
  }});
  const controller = new AbortController();
  const response = await raw(chat, {...stream, signal: controller.signal});
  assert.equal((await response.body.getReader().read()).done, false);
  controller.abort();
  await closed;
});

test('a stalled stream times out before or after the first reply', {timeout: 5000}, async t => {
  let first = true;
  const {raw, post} = await fixture(t, {timeout: 200, respond(res) {
    res.writeHead(200, sse).write(first ? ': waiting\n\n' : frame('Aim left.'));
    first = false;
  }});
  assert.deepEqual(await post(chat, stream), {status: 504, body: {error: 'Caddie unavailable'}});
  assert.equal(await (await raw(chat, stream)).text(), 'data: {"delta":"Aim left."}\n\n' + failure);
});
