const form = document.querySelector('#contact-form');
const topic = form.elements.topic;
const status = document.querySelector('#contact-status');
const button = form.querySelector('button');
const requestedTopic = new URL(location.href).searchParams.get('topic');
const legacyTopics = { '#coaching': 'coaching', '#events': 'events', '#community': 'brotherhood' };
const selectedTopic = requestedTopic ?? legacyTopics[location.hash];
if (Array.from(topic.options).some(option => option.value === selectedTopic)) topic.value = selectedTopic;
form.addEventListener('submit', async event => {
  event.preventDefault();
  button.disabled = true;
  status.textContent = 'Sending your message…';
  try {
    const response = await fetch(form.action, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(form)).toString() });
    const isJson = response.headers.get('Content-Type')?.includes('application/json');
    const result = isJson ? await response.json() : await response.text();
    const received = isJson ? result.received === true : result.includes('data-contact-received');
    if (!response.ok || !received) throw new Error(isJson && result.error ? result.error : 'Your message could not be sent. Please try again.');
    form.reset();
    location.assign(form.action);
  } catch (error) {
    status.textContent = error.message || 'Your message could not be sent. Please try again.';
    status.focus();
    button.disabled = false;
  }
});
