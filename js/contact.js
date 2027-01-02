// The contact form on the About page. It knows nothing about where messages go: the report program emails them on,
// and the address is a secret kept in Supabase.
// Change this to true once 0005_contact.sql is applied and both secrets are set. Until then sending a message would fail.
// Adding ?contact to the address shows the form early, to try it out.
const CONTACT_OPEN = false;
if (CONTACT_OPEN || new URLSearchParams(location.search).has('contact')) {
  for (const el of document.querySelectorAll('[data-contact-open]')) el.hidden = false; // what the privacy page says about messages
  const box = document.getElementById('contact-form');
  box.innerHTML = `<form class="contact" novalidate>
    <label>Your message<textarea name="message" rows="6" maxlength="4000" aria-describedby="contact-error"></textarea></label>
    <label>Name (optional)<input type="text" name="name" maxlength="80" autocomplete="name"></label>
    <label>Email (optional)<input type="email" name="email" maxlength="254" autocomplete="email" aria-describedby="contact-error"><small>Only if you’d like a reply.</small></label>
    <div class="extra-box" aria-hidden="true"><label>Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
    <p role="alert" id="contact-error"></p>
    <div><button class="go">Send message</button></div>
    <p class="small">To fix a report, open it on the map and choose “Report a problem”. <button type="button" class="link" data-privacy>How we handle your information</button></p>
  </form><p role="status" tabindex="-1"></p>`;
  const f = box.querySelector('form'), { message, name, email, website } = f.elements, say = f.querySelector('[role=alert]'), done = box.querySelector('[role=status]');
  const wrong = (field, text) => { say.textContent = text; field.focus(); };
  f.addEventListener('submit', async e => {
    e.preventDefault(); say.textContent = '';
    if (!message.value.trim()) return wrong(message, 'Write a message first.');
    if (email.value.trim() && !email.checkValidity()) return wrong(email, 'That email address doesn’t look right.');
    const send = f.querySelector('.go'); send.disabled = true; send.textContent = 'Sending…';
    try {
      await sendToReviewer({ contact: { message: message.value, name: name.value, email: email.value }, website: website.value }, 'message');
      done.textContent = email.value.trim() ? 'Thanks! Your message is on its way.' : 'Thanks! Your message is on its way. You didn’t leave an email, so we can’t reply.';
      f.hidden = true; f.reset(); done.focus();
    } catch (x) { say.textContent = x.message; }
    send.disabled = false; send.textContent = 'Send message';
  });
}
document.addEventListener('click', e => {
  if (!e.target.closest('[data-contact]')) return;
  const title = document.getElementById('contact');
  showPage('about'); title.scrollIntoView(); title.focus({ preventScroll: true });
});
