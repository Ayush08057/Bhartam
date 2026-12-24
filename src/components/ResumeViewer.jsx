import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { decodeResume, readResume } from '../utils/resumeFile';

export default function ResumeViewer({ resume }) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const preview = useRef(null);
  const job = useRef(null);
  useEffect(() => () => {
    job.current?.abort();
    if (preview.current) URL.revokeObjectURL(preview.current);
  }, []);

  async function open() {
    if (job.current) return;
    const controller = new AbortController();
    job.current = controller;
    setLoading(true);
    setError('');
    try {
      const inline = resume.fileUrl.startsWith('data:');
      const blob = inline ? decodeResume(resume)
        : await readResume(resume, AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]));
      if (controller.signal.aborted) return;
      if (inline) {
        const tab = window.open('about:blank', '_blank');
        if (tab) {
          tab.opener = null;
          const url = URL.createObjectURL(blob);
          tab.location.replace(url);
          setTimeout(() => URL.revokeObjectURL(url), 60000);
          return;
        }
        // Pop-up blocked: keep the existing preview and download dialog available.
      }
      preview.current = URL.createObjectURL(blob);
      setFile({ url: preview.current, pdf: blob.type === 'application/pdf' });
    } catch (e) {
      if (!controller.signal.aborted) setError(e.message);
    } finally {
      if (job.current === controller) job.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  if (!resume.fileUrl) return <span className="text-sm text-amber-700">Resume link unavailable. Request a replacement.</span>;
  return <>
    <button type="button" disabled={loading} onClick={open}
      className="flex items-center gap-2 rounded-xl border border-orange-200 px-4 py-2 text-xs font-black text-orange-600 hover:bg-orange-50">
      <Download className="w-4 h-4" />{loading ? 'Loading…' : error ? 'Retry Resume' : 'View Resume'}
    </button>
    {loading && <button type="button" className="text-sm font-bold text-slate-600" onClick={() => {
      job.current?.abort();
      job.current = null;
      setLoading(false);
    }}>Cancel loading</button>}
    {error && <p role="alert" className="max-w-xs text-sm text-rose-700">{error}</p>}
    {file && <dialog ref={node => { if (node && !node.open) node.showModal(); }}
      onClose={() => { URL.revokeObjectURL(file.url); preview.current = null; setFile(null); }}
      aria-label="Resume preview" className="m-auto w-[94vw] max-w-4xl rounded-2xl p-5 backdrop:bg-black/50">
      <div className="flex flex-wrap items-center gap-4">
        <strong className="mr-auto break-all">{resume.fileName}</strong>
        <a className="font-bold text-orange-600" download={resume.fileName} href={file.url}>Download</a>
        <form method="dialog"><button className="font-bold">Close</button></form>
      </div>
      {file.pdf ? <iframe className="mt-4 h-[72vh] w-full" title="Resume PDF" src={file.url} />
        : <p className="mt-4">Download this Word document to view it.</p>}
    </dialog>}
  </>;
}
