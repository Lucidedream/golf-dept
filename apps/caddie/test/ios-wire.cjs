// XCTest passes one synthetic URLProtocol request via stdin. Only the real
// bridge binds a socket (ephemeral loopback); the upstream is an in-memory mock.
const assert = require('node:assert/strict');
const {once} = require('node:events');
const {configuration, createCaddieServer} = require('../server.cjs');

async function mockGateway(_, options) {
  const {model, messages, tools, stream} = JSON.parse(options.body);
  assert.equal(model, 'openclaw/par');
  assert.equal(stream, true);
  assert.match(messages[0].content, /You are Whippet/);
  assert.match(messages[1].content, /cue=pause-at-top,topics=transition\+tempo\+driver/);
  assert.equal(messages[2].content, 'Next driver practice? ⛳');
  assert.doesNotMatch(options.body, /PRIVATE_|2025-01|rushed|Pause at the top/);
  const results = messages.filter(message => message.role === 'tool');
  if (results.length === 0) {
    assert.deepEqual(tools.map(t => t.function.name), ['profile_bag', 'coaching_progress']);
    assert.doesNotMatch(options.body, /practice sessions=|150yd/);
  } else {
    assert.match(results[0].content, /practice sessions=1\/3/);
    assert.match(results[0].content, /practice minutes=15/);
  }
  if (results.length === 2) {
    assert.match(results[1].content, /7-iron=150yd/);
    assert.equal(tools, undefined);
    return new Response('data: {"choices":[{"delta":{"content":"Practice ⛳"}}]}\n\ndata: [DONE]\n\n',
      {headers: {'content-type': 'text/event-stream'}});
  }
  const name = results.length ? 'profile_bag' : 'coaching_progress';
  return Response.json({choices: [{finish_reason: 'tool_calls', message: {role: 'assistant', content: null,
    tool_calls: [{id: 'local', type: 'function', function: {name, arguments: '{}'}}]}}]});
}

async function main() {
  let body = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) body += chunk;
  const config = configuration({OPENCLAW_GATEWAY_TOKEN: 'mock-operator', CADDIE_ACCESS_TOKEN: 'fixture-token',
    CADDIE_GOLF_TOOLS: '1'});
  const server = createCaddieServer(config, mockGateway);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const [method, authorization, accept, contentType] = process.argv.slice(2);
    const response = await fetch(`http://127.0.0.1:${server.address().port}/v1/caddie`, {
      method, headers: {authorization, accept, 'content-type': contentType}, body: body || undefined,
      signal: AbortSignal.timeout(3000),
    });
    assert.equal(response.status, 200);
    process.stdout.write(JSON.stringify([response.headers.get('content-type'), await response.text()]));
  } finally {
    server.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
