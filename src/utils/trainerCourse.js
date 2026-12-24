export function editableDraft(course, uid) {
  return Boolean(uid && course?.trainerId === uid && course.approvalStatus === 'draft' &&
    (!course.status || course.status === 'Draft') && !course.isApproved && !course.approvedAt);
}

export function draftChanges(previous, current, uid, data) {
  if (!editableDraft(current, uid) || !editableDraft(previous, uid) ||
      !previous.updatedAt || !current.updatedAt?.isEqual?.(previous.updatedAt)) {
    throw Object.assign(new Error('Draft changed'), { code: 'course/changed' });
  }
  const { courseName, category, description, oneTimePrice, lifetimePrice, limitedTimePrice,
    thumbnailUrl, assessment, updatedAt } = data;
  return { courseName, category, description, oneTimePrice, lifetimePrice, limitedTimePrice,
    thumbnailUrl, assessment, updatedAt };
}

export function mediaProblem(type, files, url) {
  const link = url.trim();
  if (type === 'video' && link && files.length) return 'Choose video files or enter a video link. Remove one to continue.';
  if (!files.length) {
    if (type !== 'video') return 'Select a file to upload.';
    if (!link) return 'Choose a video or enter a Bunny video ID or URL.';
    if (/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(link)) return '';
    if (/^https?:\/\//i.test(link)) {
      try { new URL(link); return ''; }
      catch { return 'Enter a valid video URL.'; }
    }
    if (/^(?!\/\/)[^\s:?#]+\.(mp4|mov|mkv|webm|m3u8)([?#].*)?$/i.test(link)) return '';
    return 'Enter a valid video URL, Bunny video ID or video file path.';
  }
  for (const file of files) {
    if (!file.size) return 'The selected file is empty. Choose a different file.';
    const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    const image = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif)$/i.test(file.name);
    const video = file.type.startsWith('video/') || /\.(mp4|mov|mkv|webm|avi|m4v|mpeg)$/i.test(file.name);
    const accepted = { video, pdf, image, achievement: pdf || image || /\.zip$/i.test(file.name) };
    if (!accepted[type]) return 'The file does not match the selected content type. Check the file and try again.';
  }
  return '';
}

export function mediaError(error) {
  const message = String(error?.message || '');
  if (/video library|server upload failed \(404\)/i.test(message)) {
    return 'Video library unavailable. Ask the administrator to check the Bunny Stream library settings.';
  }
  if (/storage rejected|\(40[13]\)/i.test(message) || [401, 403].includes(error?.status)) {
    return 'The upload service denied access. Ask the administrator to check the storage settings.';
  }
  if (/network/i.test(message)) return 'Upload interrupted. Check your connection and retry.';
  return 'Upload failed. Check your file or link and try again.';
}
