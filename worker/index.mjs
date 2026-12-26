const topics = new Set(['book', 'coaching', 'events', 'media', 'podcast', 'brotherhood', 'general']);
const maxBodyBytes = 64 * 1024;

function submissionResponse(request, status, error) {
  const headers = { 'Cache-Control': 'no-store' };
  if (request.headers.get('Accept')?.includes('application/json')) {
    return Response.json(error ? { error } : { received: true }, { status, headers });
  }
  if (error) return new Response(error, { status, headers });
  return new Response(null, { status: 303, headers: { ...headers, Location: new URL(request.url).pathname.startsWith('/coaching-thank-you') ? '/coaching-thank-you' : '/contact-thank-you' } });
}

async function submitContact(request, env, url) {
  const fail = (status, message) => submissionResponse(request, status, message);
  const origin = request.headers.get('Origin');
  if (origin !== url.origin && request.headers.get('Sec-Fetch-Site') !== 'same-origin') {
    return fail(403, 'Please send your message from the contact page.');
  }
  if (!request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded')) {
    return fail(415, 'Please use the contact form to send your message.');
  }
  if (Number(request.headers.get('Content-Length')) > maxBodyBytes) {
    return fail(413, 'Your message is too large.');
  }
  if (!request.body) return fail(400, 'Please complete the contact form.');

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let body = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBodyBytes) {
      await reader.cancel();
      return fail(413, 'Your message is too large.');
    }
    body += decoder.decode(value, { stream: true });
  }
  const fields = new URLSearchParams(body + decoder.decode());
  if (fields.get('website')) return fail(400, 'Please leave the website field blank.');
  const name = fields.get('name')?.trim() ?? '';
  const email = fields.get('email')?.trim() ?? '';
  const coaching = fields.get('form-name') === 'coaching-interest';
  const topic = coaching ? 'coaching' : fields.get('topic') ?? '';
  let message = fields.get('message')?.trim() ?? '';
  if (coaching) {
    const reason = fields.get('reason')?.trim() ?? '';
    const goals = fields.get('goals')?.trim() ?? '';
    const notes = fields.get('notes')?.trim() ?? '';
    const experience = fields.get('experience') ?? '';
    const opportunity = fields.get('opportunity') ?? '';
    const opportunityLabels = { brotherhood: 'Brotherhood — fellowship and encouragement', circle: 'Restoration Circle — group mentoring', journey: 'Restoration Journey — guided small-group experience', 'not-sure': 'I’m not sure yet' };
    const supportLabels = {
      'identity-faith': 'Identity and faith', 'healing-restoration': 'Healing and restoration',
      relationships: 'Marriage and relationships', fatherhood: 'Fatherhood',
      'purpose-direction': 'Purpose and direction', leadership: 'Leadership', other: 'Other',
    };
    const support = fields.getAll('support');
    if (!reason || reason.length > 1500 || !goals || goals.length > 1500 || notes.length > 1000 ||
        !['', 'yes', 'no'].includes(experience) || (opportunity && !Object.hasOwn(opportunityLabels, opportunity)) || support.length > 7 ||
        support.some(value => !Object.hasOwn(supportLabels, value))) {
      return fail(400, 'Please complete the required coaching fields and keep your responses within the stated limits.');
    }
    message = [
      'Brotherhood and Mentoring Interest Form',
      'Opportunity: ' + (opportunityLabels[opportunity] || 'Not selected'),
      'What prompted your interest?\n' + reason,
      'Support interests: ' + (support.map(value => supportLabels[value]).join(', ') || 'Not selected'),
      'What would you hope to gain?\n' + goals,
      'Worked with a coach before: ' + (experience || 'Not answered'),
      'Anything else: ' + (notes || 'Not provided'),
    ].join('\n\n');
  }
  if (!name || name.length > 120 || email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email) ||
      !topics.has(topic) || !message || message.length > 5000) {
    return fail(400, 'Please enter your name, a valid email, a topic, and a message.');
  }

  try {
    await env.DB.prepare(
      'INSERT INTO contact_messages (id, name, email, topic, message) VALUES (?, ?, ?, ?, ?)'
    ).bind(crypto.randomUUID(), name, email, topic, message).run();
  } catch (error) {
    console.error('Contact storage failed:', error?.message);
    return fail(503, 'We couldn’t save your message. Please try again.');
  }
  return submissionResponse(request, 201);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (['/coaching-thank-you', '/coaching-thank-you.html', '/contact-thank-you', '/contact-thank-you.html'].includes(url.pathname) && request.method === 'POST') {
      return submitContact(request, env, url);
    }
    if (url.pathname === '/api/contact') {
      if (request.method === 'POST') return submitContact(request, env, url);
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
    }
    if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed', { status: 405 });
    let key;
    try {
      key = url.pathname === '/' ? '/index.html' : decodeURI(url.pathname);
    } catch {
      return new Response('Invalid address', { status: 400 });
    }
    const file = Object.hasOwn(assets, key) ? assets[key] : assets[key + '.html'];
    if (!file) return new Response('Page not found', { status: 404 });
    const [type, base64] = file;
    if (request.method === 'HEAD') return new Response(null, { headers: { 'Content-Type': type } });
    const bytes = Uint8Array.from(atob(base64), character => character.charCodeAt(0));
    if ((key === '/contact.html' || key === '/contact') && url.searchParams.has('received')) {
      const page = new TextDecoder().decode(bytes).replace(
        'id="contact-status" role="status" tabindex="-1"></p>',
        'id="contact-status" role="status" tabindex="-1">Thanks for reaching out. We received your message.</p>'
      );
      return new Response(page, { headers: { 'Content-Type': type, 'Cache-Control': 'no-store' } });
    }
    return new Response(bytes, { headers: { 'Content-Type': type } });
  },
};
