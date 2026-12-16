// A fake chat screenshot full of fake private data, used by the redaction
// test, the README before/after image and the demo GIF. Every value is
// invented: test card numbers, a made-up ID with a valid checksum, a key
// that says FAKE, an IP from the documentation range.
export const FAKE_CHAT_HTML = `<html><body style="margin:0;background:#eef0f4;font:20px/1.45 -apple-system,'PingFang SC',Helvetica,sans-serif;color:#1c1e21">
<div style="width:900px;padding:26px 34px;box-sizing:border-box">
  <div style="font-weight:700;font-size:22px;margin-bottom:18px;color:#444">💬 Chat with Landlord · 房东</div>
  <div style="display:flex;flex-direction:column;gap:14px">
    <div style="align-self:flex-start;background:#fff;border-radius:16px;padding:12px 18px;max-width:640px">Hi Alex, please send your details for the new lease.</div>
    <div style="align-self:flex-end;background:#95ec69;border-radius:16px;padding:12px 18px;max-width:680px">Phone: 13812345678<br>Email: alex.chen@example.com</div>
    <div style="align-self:flex-end;background:#95ec69;border-radius:16px;padding:12px 18px;max-width:680px">ID: 110105199003071239<br>Card: 4111 1111 1111 1111</div>
    <div style="align-self:flex-start;background:#fff;border-radius:16px;padding:12px 18px;max-width:640px">Thanks! And the wifi box key you set up?</div>
    <div style="align-self:flex-end;background:#95ec69;border-radius:16px;padding:12px 18px;max-width:680px">API key: sk-proj-FAKEdemoKEY1234567890abcdEFGH<br>Password: Sunset#2024</div>
  </div>
</div></body></html>`;
export const FAKE_VALUES = ['13812345678', 'alex.chen@example.com', '110105199003071239', '4111 1111 1111 1111', 'sk-proj-FAKEdemoKEY1234567890abcdEFGH', 'Sunset#2024'];
