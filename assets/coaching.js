const form = document.querySelector('#coaching-interest-form');
const status = document.querySelector('#coaching-status');
const button = form.querySelector('button');
form.addEventListener('submit', async event => {
  event.preventDefault();
  button.disabled = true;
  status.textContent = 'Sending your interest…';
  try {
    const response = await fetch(form.action, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(new FormData(form)).toString(),
    });
    const isJson = response.headers.get('Content-Type')?.includes('application/json');
    const result = isJson ? await response.json() : await response.text();
    const received = isJson ? result.received === true : result.includes('data-coaching-received');
    if (!response.ok || !received) {
      throw new Error(isJson && result.error ? result.error : 'Your interest could not be sent. Please try again.');
    }
    form.reset();
    location.assign(form.action);
  } catch (error) {
    status.textContent = error.message || 'Your interest could not be sent. Please try again.';
    status.focus();
    button.disabled = false;
  }
});
