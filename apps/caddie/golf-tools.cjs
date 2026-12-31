const names = ['profile_bag', 'performance', 'current_round', 'reviewed_round', 'course_history', 'hole_history', 'coaching_progress'];
const descriptions = {
  profile_bag: 'Confirmed or remembered normalized golf profile and club carries, with coverage limits.',
  performance: 'Anonymous locally calculated selected-golfer scoring and performance aggregates.',
  current_round: 'Selected golfer only, current hole and current scorecard aggregates.',
  reviewed_round: 'Only the locally selected eligible reviewed scorecard, with partial coverage.',
  course_history: 'Selected golfer and locally selected course aggregates, with sample sizes.',
  hole_history: 'Selected golfer and locally selected course/hole observations, with layout limitations.',
  coaching_progress: 'Separately consented anonymous coaching focus, practice counts and before/after recorded evidence; never private notes or recommendations. Observational, not causal.',
};

function exact(value, keys) {
  return value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function validGolf(golf) {
  return exact(golf, ['version', 'available', 'results']) && golf.version === 1 &&
    Array.isArray(golf.available) && golf.available.length > 0 && golf.available.length <= names.length &&
    new Set(golf.available).size === golf.available.length && golf.available.every(name => names.includes(name)) &&
    (!golf.available.includes('reviewed_round') ||
      golf.available.every(name => ['reviewed_round', 'profile_bag'].includes(name))) &&
    Array.isArray(golf.results) && golf.results.length <= 3 &&
    new Set(golf.results.map(result => result?.name)).size === golf.results.length &&
    golf.results.every(result => exact(result, ['name', 'facts']) && golf.available.includes(result.name) &&
      Array.isArray(result.facts) && result.facts.length > 0 && result.facts.length <= 24 &&
      result.facts.every(fact => typeof fact === 'string' && fact.trim() && Array.from(fact).length <= 2000) &&
      Buffer.byteLength(JSON.stringify(result)) <= 8192) &&
    Buffer.byteLength(JSON.stringify(golf)) <= 24576;
}

function nativeGolf(golf) {
  const remaining = golf.available.filter(name => !golf.results.some(result => result.name === name));
  const messages = golf.results.flatMap((result, index) => [
    {role: 'assistant', content: null, tool_calls: [
      {id: `golf_${index}`, type: 'function', function: {name: result.name, arguments: '{}'}},
    ]},
    {role: 'tool', tool_call_id: `golf_${index}`, content: JSON.stringify({facts: result.facts})},
  ]);
  const tools = remaining.map(name => ({type: 'function', function: {
    name, description: descriptions[name],
    parameters: {type: 'object', properties: {}, additionalProperties: false},
  }}));
  return {messages, options: tools.length && golf.results.length < 3
    ? {tools, tool_choice: 'auto'} : {tool_choice: 'none'}};
}

function selection(calls, golf) {
  if (!Array.isArray(calls) || calls.length !== 1) throw new Error('Invalid golf tool call');
  const call = calls[0];
  if (call?.type !== 'function' || !golf.available.includes(call.function?.name) ||
      golf.results.length >= 3 || golf.results.some(result => result.name === call.function.name) ||
      typeof call.function.arguments !== 'string' ||
      !exact(JSON.parse(call.function.arguments), [])) throw new Error('Invalid golf tool call');
  return {name: call.function.name, arguments: {}};
}

module.exports = {validGolf, nativeGolf, selection};
