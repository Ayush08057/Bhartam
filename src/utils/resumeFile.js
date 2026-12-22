const types = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
};
const maxBytes = 10 * 1024 * 1024;

function resumeBlob(chunks, head, fileName) {
  const ext = head.startsWith('%PDF-') ? 'pdf'
    : head.startsWith('PK') && /\.docx$/i.test(fileName) ? 'docx'
    : head.startsWith('\xd0\xcf\x11\xe0') && /\.doc$/i.test(fileName) ? 'doc' : '';
  if (!ext) throw Error('This link did not return a valid resume. Request a replacement.');
  return new Blob(chunks, { type: types[ext] });
}

// Keep decoding synchronous so a new tab can open during the original click.
export function decodeResume({ fileUrl, fileName }) {
  const comma = fileUrl.indexOf(',');
  const header = fileUrl.slice(5, comma).toLowerCase();
  if (comma < 0 || !header.endsWith(';base64')) throw Error('Invalid Base64 resume.');
  const mime = header.split(';')[0];
  const encoded = fileUrl.slice(comma + 1).replace(/\s/g, '');
  if (encoded.length > 4 * Math.ceil(maxBytes / 3)) throw Error('The resume exceeds the 10 MB limit.');
  let binary;
  try {
    binary = atob(encoded);
  } catch {
    throw Error('Invalid Base64 resume.');
  }
  if (binary.length > maxBytes) throw Error('The resume exceeds the 10 MB limit.');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const extension = Object.keys(types).find(key => types[key] === mime);
  const blob = resumeBlob([bytes], binary.slice(0, 8), extension ? '.' + extension : fileName);
  if (mime && mime !== 'application/octet-stream' && mime !== blob.type) throw Error('Invalid resume file type.');
  return blob;
}

export async function readResume(resume, signal, request = fetch) {
  if (resume.fileUrl.startsWith('data:')) return decodeResume(resume);
  const url = new URL(resume.fileUrl);
  if (url.protocol !== 'https:' || url.username || url.password) throw Error('Invalid resume link.');
  let response;
  try {
    response = await request(url.href, {
      credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal
    });
  } catch {
    throw Error('Could not reach resume storage. Check the connection or file access settings.');
  }
  if (response.status === 404) throw Error('Resume missing. Request a replacement from the student.');
  if (response.status === 402) throw Error('Resume storage is disabled. Check Firebase billing.');
  if ([401, 403].includes(response.status)) throw Error('Resume access denied. Check file permissions or request a fresh upload.');
  if (!response.ok || !response.body) throw Error('Resume download failed. Please retry.');
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw Error('The resume exceeds the 10 MB limit.');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(await new Blob(chunks).slice(0, 8).arrayBuffer());
  return resumeBlob(chunks, String.fromCharCode(...bytes), resume.fileName);
}
