// Player reports from Settings > Help & report.
//
// Reports go to a FormSubmit inbox (https://formsubmit.co), which emails them
// to the game's owner with the photo attached. REPORT_INBOX is the random code
// FormSubmit gives after the one-time activation, so the owner's email address
// never appears in the game or in this repository. Leave it empty and the Help
// screen says reports aren't open yet.
export const REPORT_INBOX = '0f79e9a1a94c51cbdc8d14f23da93809';

export const reportsOpen = () => Boolean(REPORT_INBOX);

// Shrinks a photo to at most 1600 px on its long side as a JPEG, so even a big
// phone photo stays well under the 10 MB limit and uploads quickly.
export async function shrinkPhoto(file, max = 1600) {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
    return blob ? new File([blob], 'screenshot.jpg', { type: 'image/jpeg' }) : file;
  } catch {
    return file;
  }
}

// Sends a report as a normal multipart form post into a hidden frame (the way
// FormSubmit takes attachments), then resolves once the frame has loaded.
export function sendReport({ type, message, photo, details }) {
  return new Promise((resolve, reject) => {
    if (!REPORT_INBOX) return reject(new Error('Reports are not open yet'));
    const frameName = `report-frame-${Date.now()}`;
    const frame = document.createElement('iframe');
    frame.name = frameName;
    frame.hidden = true;
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = `https://formsubmit.co/${encodeURIComponent(REPORT_INBOX)}`;
    form.enctype = 'multipart/form-data';
    form.target = frameName;
    form.hidden = true;
    const field = (name, value) => {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = name;
      input.value = value;
      form.appendChild(input);
    };
    field('_subject', `MineDoku report: ${type}`);
    field('_template', 'table');
    field('_captcha', 'false');
    field('Type', type);
    field('Message', message);
    for (const [k, v] of Object.entries(details)) field(k, String(v));
    if (photo) {
      const input = document.createElement('input');
      input.type = 'file';
      input.name = 'attachment';
      const dt = new DataTransfer();
      dt.items.add(photo);
      input.files = dt.files;
      form.appendChild(input);
    }
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      setTimeout(() => {
        frame.remove();
        form.remove();
      }, 1000);
      ok ? resolve() : reject(new Error('Could not send. Check your connection and try again.'));
    };
    frame.addEventListener('load', () => finish(true));
    setTimeout(() => finish(false), 30000);
    document.body.append(frame, form);
    form.submit();
  });
}
