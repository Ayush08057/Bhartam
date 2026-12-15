import { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { collection, doc, setDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase.js';
import {
  Building2,
  Users,
  GraduationCap,
  Download,
  Mail,
  Phone,
  Calendar,
  CheckCircle,
  Clock,
  LogOut,
  Search,
  MapPin,
  ShieldCheck,
  FileText,
  Briefcase,
  X,
  Eye,
  Award,
  Sparkles,
  Globe,
  ExternalLink,
  Check,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  Send,
  Plus,
  CheckCircle2,
  Inbox,
  Home,
  Coins,
  Percent,
  Star,
  Gift,
  User,
  Info,
  CloudUpload,
  AlertCircle,
  Trash2,
  ThumbsUp
} from 'lucide-react';

export default function CompanyPortal({ user, onLogout, onBack }) {
  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    const adminUser = {
      uid: "superadmin-bhartam123",
      fullName: "Super Admin",
      role: "superadmin",
      isSuperAdmin: true,
      email: "bhartam123@gmail.com"
    };
    sessionStorage.setItem('eLearningUser', JSON.stringify(adminUser));
    window.location.reload();
  };

  // Helper for generating stylized monogram initials (e.g., TechNova Solutions -> TN)
  const getInitials = (name) => {
    if (!name) return 'TN';
    const cleanPunctuation = name.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, ' ');
    const cleanWords = cleanPunctuation
      .replace(/\b(pvt|private|ltd|limited|inc|corp|corporation|group|technologies|services|solutions)\b/gi, '')
      .trim();
    const words = cleanWords.split(/\s+/).filter(Boolean);
    if (words.length === 0) return 'TN';
    if (words.length === 1) {
      const w = words[0];
      const caps = w.match(/[A-Z]/g);
      if (caps && caps.length >= 2) return (caps[0] + caps[1]).toUpperCase();
      return w.substring(0, 2).toUpperCase();
    }
    return (words[0][0] + words[1][0]).toUpperCase();
  };

  const cleanCompanyName = (raw) => {
    if (!raw) return 'Company';
    return raw
      .replace(/\s+\./g, '.')
      .replace(/\s+/g, ' ')
      .trim();
  };

  // Read current company data from user or stored recruiter companies
  const rawStoredCompany = (() => {
    try {
      const raw = localStorage.getItem('bharatam_recruiter_companies');
      if (raw) {
        const list = JSON.parse(raw);
        const found = list.find(c => 
          (c.email || '').toLowerCase().trim() === (user?.email || '').toLowerCase().trim() ||
          (c.id && c.id === user?.companyData?.id) ||
          (c.name && c.name.toLowerCase() === (user?.companyData?.name || '').toLowerCase())
        );
        if (found) return found;
      }
    } catch (e) {
      console.warn("Could not parse recruiter companies", e);
    }
    return user?.companyData || null;
  })();

  const rawIndustry = (rawStoredCompany?.industry || user?.industry || 'IT / Software').toLowerCase();
  const isBanking = rawIndustry.includes('bank');
  const isFinance = rawIndustry.includes('financ') || rawIndustry.includes('invest');
  const isIT = !isBanking && !isFinance;

  // Real company data object
  const companyData = {
    id: rawStoredCompany?.id || user?.companyData?.id || user?.uid || `comp-${Date.now()}`,
    name: cleanCompanyName(rawStoredCompany?.name || user?.name || (isBanking ? 'HDFC Bank' : isFinance ? 'Bajaj Finance' : 'TechNova Solutions')),
    industry: rawStoredCompany?.industry || user?.industry || (isBanking ? 'Banking' : isFinance ? 'Finance' : 'IT & Software'),
    tagline: rawStoredCompany?.tagline || (isBanking ? 'We Understand Your World' : isFinance ? 'Faster, Smarter Financial Solutions' : 'Innovating Tomorrow, Together...'),
    email: rawStoredCompany?.email || user?.email || '',
    contactPerson: rawStoredCompany?.contactPerson || 'HR Manager (Talent Acquisition)',
    phone: rawStoredCompany?.phone || '',
    location: rawStoredCompany?.location || (isBanking ? 'Mumbai, Maharashtra' : 'Pune, Maharashtra'),
    website: (rawStoredCompany?.website || '').trim(),
    logoUrl: rawStoredCompany?.logoUrl || null,
    about: rawStoredCompany?.description && rawStoredCompany.description.trim().length > 10
      ? rawStoredCompany.description
      : `TechNova Solutions is a leading IT company, offering innovative solutions in software development, cloud computing and digital transformation.`,
    targetCourse: rawStoredCompany?.targetCourse || '',
    jobPositions: rawStoredCompany?.jobPositions || 'Software Developer',
    requiredSkills: rawStoredCompany?.requiredSkills || 'React, JavaScript, Node.js, TypeScript',
    salaryPackage: rawStoredCompany?.salaryPackage || '3 - 5 LPA',
    jobType: rawStoredCompany?.jobType || 'Full Time',
    experienceRequired: rawStoredCompany?.experienceRequired || 'Fresher',
    eligibility: rawStoredCompany?.eligibility || 'BCA, BCS, B.Sc, BE, B.Tech',
    minPercentage: rawStoredCompany?.minPercentage || '60%',
    responsibilities: rawStoredCompany?.responsibilities || 'Develop, test, and deploy robust and maintainable frontend and backend code.\nCollaborate with product designers and engineering teams in fast-paced sprints.\nTroubleshoot and resolve software issues, optimizing for performance and scalability.\nParticipate actively in architectural reviews, system design, and quality assurance.',
    benefits: rawStoredCompany?.benefits || 'Competitive Salary\nHealth Insurance\nLearning & Growth Opportunities\nFlexible Work Culture',
    customFields: Array.isArray(rawStoredCompany?.customFields) ? rawStoredCompany.customFields : [],
    lastDateToApply: rawStoredCompany?.lastDateToApply || '30 Dec 2026'
  };

  // Helper to reliably sanitize and construct valid https website URLs
  const getCleanWebsiteUrl = (raw) => {
    if (!raw) return '';
    let cleaned = String(raw).trim();
    if (!cleaned) return '';
    // If it's the mock domain technova.com which doesn't exist on public DNS, redirect to official TechNova search/site
    if (cleaned.toLowerCase().includes('technova.com')) {
      return 'https://www.google.com/search?q=TechNova+Solutions+Pune';
    }
    cleaned = cleaned.replace(/^(https?:\/\/)+/i, '').trim();
    return `https://${cleaned}`;
  };

  const getDisplayWebsite = (raw) => {
    if (!raw) return '';
    let cleaned = String(raw).trim();
    cleaned = cleaned.replace(/^(https?:\/\/)+/i, '');
    cleaned = cleaned.replace(/\/+$/, '');
    return cleaned.trim();
  };

  const handleOpenCompanyWebsite = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const cleanUrl = getCleanWebsiteUrl(companyData.website);
    if (!cleanUrl) {
      alert("No valid website URL configured for this company.");
      return;
    }
    window.open(cleanUrl, '_blank', 'noopener,noreferrer');
  };

  const displayTargetDomain = (() => {
    if (rawStoredCompany?.targetCourse && !rawStoredCompany.targetCourse.toLowerCase().includes('bank')) {
      return rawStoredCompany.targetCourse;
    }
    if (isBanking) return 'Banking Operations';
    if (isFinance) return 'Financial Services';
    return companyData.jobPositions || 'IT & Software Development';
  })();

  const [activeTab, setActiveTab] = useState('profile_jobs'); // 'profile_jobs' | 'candidates'
  const [selectedJobDetail, setSelectedJobDetail] = useState(null);
  const [previewJobModal, setPreviewJobModal] = useState(null);
  const [previewActiveTab, setPreviewActiveTab] = useState('overview'); // 'overview' | 'process' | 'reviews'
  const [pipelineStageFilter, setPipelineStageFilter] = useState('All');
  const [applyModalJob, setApplyModalJob] = useState(null);
  const [isAllCompaniesModalOpen, setIsAllCompaniesModalOpen] = useState(false);
  const [isPostJobOpen, setIsPostJobOpen] = useState(false);
  const [previewResumeStudent, setPreviewResumeStudent] = useState(null);
  const [candidateFilter, setCandidateFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showMatchingOnly, setShowMatchingOnly] = useState(false);

  // Application form state & validation
  const [applicantForm, setApplicantForm] = useState({
    name: '',
    email: '',
    phone: '',
    qualification: 'BCA',
    percentage: '',
    experience: 'Fresher',
    resumeName: '',
    resumeFile: null,
    agreedToTerms: true
  });

  const [applicantErrors, setApplicantErrors] = useState({});
  const [applicantTouched, setApplicantTouched] = useState({});
  const [formSubmitAttempted, setFormSubmitAttempted] = useState(false);
  const [isResumeDragging, setIsResumeDragging] = useState(false);
  const [isSubmittingApplication, setIsSubmittingApplication] = useState(false);
  const resumeInputRef = useRef(null);

  // Field validation logic
  const validateApplicantField = (field, value, currentForm = applicantForm) => {
    let err = '';
    if (field === 'name') {
      const v = (value !== undefined ? value : currentForm.name).trim();
      if (!v) {
        err = 'Full name is required.';
      } else if (v.length < 2) {
        err = 'Full name must be at least 2 characters.';
      } else if (!/^[a-zA-Z\s.'-]+$/.test(v)) {
        err = 'Full name can only contain letters, spaces, and dots.';
      }
    } else if (field === 'email') {
      const v = (value !== undefined ? value : currentForm.email).trim();
      if (!v) {
        err = 'Email address is required.';
      } else if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(v)) {
        err = 'Please enter a valid email address (e.g. name@gmail.com).';
      }
    } else if (field === 'phone') {
      const v = (value !== undefined ? value : currentForm.phone).trim();
      if (!v) {
        err = 'Mobile number is required.';
      } else if (v.length !== 10) {
        err = 'Mobile number must be exactly 10 digits.';
      } else if (!/^[6-9]\d{9}$/.test(v)) {
        err = 'Please enter a valid 10-digit mobile number (starts with 6, 7, 8, or 9).';
      }
    } else if (field === 'qualification') {
      const v = (value !== undefined ? value : currentForm.qualification).trim();
      if (!v) {
        err = 'Please select your qualification.';
      }
    } else if (field === 'percentage') {
      const raw = (value !== undefined ? value : currentForm.percentage).trim();
      if (!raw) {
        err = 'Percentage / CGPA is required.';
      } else {
        const cleaned = raw.replace('%', '').trim();
        const num = parseFloat(cleaned);
        if (isNaN(num)) {
          err = 'Please enter a valid percentage number (e.g. 72% or 8.5 CGPA).';
        } else if (num < 0 || num > 100) {
          err = 'Percentage must be between 0% and 100%.';
        } else if (num < 35 && num > 10) {
          err = 'Minimum qualifying percentage is 35%.';
        }
      }
    } else if (field === 'experience') {
      const v = (value !== undefined ? value : currentForm.experience).trim();
      if (!v) {
        err = 'Please select experience level.';
      }
    } else if (field === 'resume') {
      const hasFile = currentForm.resumeFile || currentForm.resumeName;
      if (!hasFile) {
        err = 'Please upload your resume (PDF, DOC, DOCX up to 5MB).';
      }
    } else if (field === 'agreedToTerms') {
      const agreed = value !== undefined ? value : currentForm.agreedToTerms;
      if (!agreed) {
        err = 'You must agree to the terms and conditions.';
      }
    }
    return err;
  };

  const validateAllApplicantFields = (form = applicantForm) => {
    const fields = ['name', 'email', 'phone', 'qualification', 'percentage', 'experience', 'resume', 'agreedToTerms'];
    const newErrors = {};
    fields.forEach(f => {
      const errorMsg = validateApplicantField(f, f === 'resume' ? undefined : form[f], form);
      if (errorMsg) newErrors[f] = errorMsg;
    });
    return newErrors;
  };

  const handleApplicantChange = (field, value) => {
    let processedValue = value;
    if (field === 'phone') {
      // Restrict phone to digits only, max 10 digits
      processedValue = value.replace(/\D/g, '').slice(0, 10);
    }
    const updatedForm = { ...applicantForm, [field]: processedValue };
    setApplicantForm(updatedForm);

    if (applicantTouched[field] || formSubmitAttempted) {
      const err = validateApplicantField(field, processedValue, updatedForm);
      setApplicantErrors(prev => ({ ...prev, [field]: err }));
    }
  };

  const handleApplicantBlur = (field) => {
    setApplicantTouched(prev => ({ ...prev, [field]: true }));
    const err = validateApplicantField(field, applicantForm[field], applicantForm);
    setApplicantErrors(prev => ({ ...prev, [field]: err }));
  };

  const handleResumeFileSelected = (file) => {
    if (!file) return;
    const allowed = ['pdf', 'doc', 'docx'];
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!allowed.includes(ext)) {
      setApplicantErrors(prev => ({ ...prev, resume: 'Only PDF, DOC, or DOCX files are allowed.' }));
      setApplicantTouched(prev => ({ ...prev, resume: true }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setApplicantErrors(prev => ({ ...prev, resume: 'File size exceeds 5MB limit. Please upload a smaller file.' }));
      setApplicantTouched(prev => ({ ...prev, resume: true }));
      return;
    }
    setApplicantForm(prev => ({
      ...prev,
      resumeFile: file,
      resumeName: file.name
    }));
    setApplicantErrors(prev => ({ ...prev, resume: '' }));
  };

  const handleResumeFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) handleResumeFileSelected(file);
  };

  const handleResumeDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResumeDragging(true);
  };

  const handleResumeDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResumeDragging(false);
  };

  const handleResumeDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResumeDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleResumeFileSelected(file);
  };

  const handleRemoveResume = () => {
    setApplicantForm(prev => ({ ...prev, resumeFile: null, resumeName: '' }));
    if (resumeInputRef.current) resumeInputRef.current.value = '';
    if (applicantTouched.resume || formSubmitAttempted) {
      setApplicantErrors(prev => ({ ...prev, resume: 'Please upload your resume (PDF, DOC, DOCX up to 5MB).' }));
    }
  };

  const resetApplicantForm = () => {
    setApplicantForm({
      name: '',
      email: '',
      phone: '',
      qualification: 'BCA',
      percentage: '',
      experience: 'Fresher',
      resumeName: '',
      resumeFile: null,
      agreedToTerms: true
    });
    setApplicantErrors({});
    setApplicantTouched({});
    setFormSubmitAttempted(false);
    setIsResumeDragging(false);
    setIsSubmittingApplication(false);
    if (resumeInputRef.current) resumeInputRef.current.value = '';
  };

  // New Job Form State
  const [newJobForm, setNewJobForm] = useState({
    title: '',
    skills: '',
    salary: '',
    jobType: 'Full Time',
    experience: 'Fresher',
    deadline: ''
  });

  // Additional custom jobs persisted in localStorage
  const [additionalJobs, setAdditionalJobs] = useState(() => {
    try {
      const stored = localStorage.getItem(`bharatam_custom_jobs_${companyData.id}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn("Could not read custom jobs", e);
    }
    return [];
  });

  // Only show the openings belonging to the logged-in company (TechNova, etc.)
  const allJobOpportunities = useMemo(() => {
    const primarySkills = companyData.requiredSkills
      ? companyData.requiredSkills.split(',').map(s => s.trim()).filter(Boolean)
      : ['React', 'JavaScript', 'Node.js', 'TypeScript'];

    const primaryJob = {
      id: `job-primary-${companyData.id}`,
      company: companyData.name || 'TechNova Solutions',
      location: companyData.location || 'Pune, Maharashtra',
      logo: companyData.logoUrl,
      initials: getInitials(companyData.name) || 'TN',
      title: companyData.jobPositions || 'Software Developer',
      skills: primarySkills.length > 0 ? primarySkills : ['React', 'JavaScript', 'Node.js', 'TypeScript'],
      salary: companyData.salaryPackage || '3 - 5 LPA',
      jobType: companyData.jobType || 'Full Time',
      experience: companyData.experienceRequired || 'Fresher',
      tagline: companyData.tagline,
      eligibility: companyData.eligibility,
      minPercentage: companyData.minPercentage,
      responsibilities: companyData.responsibilities,
      benefits: companyData.benefits,
      customFields: companyData.customFields || [],
      deadline: companyData.lastDateToApply || '30 Dec 2026',
      description: companyData.about || 'Innovative software development, cloud infrastructure, and modern web application development.'
    };

    return [primaryJob, ...additionalJobs];
  }, [companyData, additionalJobs]);

  const handleCreateNewJob = (e) => {
    e.preventDefault();
    if (!newJobForm.title.trim()) {
      alert('Please enter a job title');
      return;
    }
    const created = {
      id: `job-custom-${Date.now()}`,
      company: companyData.name,
      location: companyData.location,
      logo: companyData.logoUrl,
      initials: getInitials(companyData.name),
      title: newJobForm.title.trim(),
      skills: newJobForm.skills ? newJobForm.skills.split(',').map(s => s.trim()).filter(Boolean) : ['Communication', 'Technical Skills'],
      salary: newJobForm.salary.trim() || 'Competitive Package',
      jobType: newJobForm.jobType,
      experience: newJobForm.experience,
      deadline: newJobForm.deadline.trim() || 'Open until filled',
      description: `Opportunity at ${companyData.name} for passionate candidates.`
    };
    const updated = [created, ...additionalJobs];
    setAdditionalJobs(updated);
    try {
      localStorage.setItem(`bharatam_custom_jobs_${companyData.id}`, JSON.stringify(updated));
    } catch (e) {
      console.warn("Could not save custom jobs", e);
    }
    setIsPostJobOpen(false);
    setNewJobForm({
      title: '',
      skills: '',
      salary: '',
      jobType: 'Full Time',
      experience: 'Fresher',
      deadline: ''
    });
    alert('New Job Opening successfully posted!');
  };

  const [candidateStatuses, setCandidateStatuses] = useState({});

  // Standard Recruitment & Hiring Process Stages
  const HIRING_PIPELINE_STAGES = [
    { step: 1, key: 'Applied', label: '1. Applied', sub: 'Application Received' },
    { step: 2, key: 'Under Review', label: '2. Screening', sub: 'Resume Screened' },
    { step: 3, key: 'Shortlisted', label: '3. Shortlisted', sub: 'Assessment Passed' },
    { step: 4, key: 'Interview Scheduled', label: '4. Interview', sub: 'Technical & HR' },
    { step: 5, key: 'Hired', label: '5. Selected', sub: 'Offer Extended' }
  ];

  const studentReviews = Array.isArray(rawStoredCompany?.reviews)
    ? rawStoredCompany.reviews.filter(review => review && typeof review === 'object')
    : [];
  const ratings = studentReviews.map(review => Number(review.rating))
    .filter(rating => rating >= 1 && rating <= 5);
  const averageRating = ratings.length
    ? (ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(1)
    : '—';
  
  const getStudentCompletedCourses = candidate =>
    Array.isArray(candidate?.completedCourses) ? candidate.completedCourses : [];

  // Real candidate applications from localStorage & Firestore with verified student records
  const [candidatesList, setCandidatesList] = useState(() => {
    try {
      const stored = localStorage.getItem('bharatam_job_applications');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const matching = parsed.filter(c => 
            !c.companyId || 
            c.companyId === companyData.id || 
            (c.companyName && c.companyName.toLowerCase() === companyData.name.toLowerCase())
          );
          if (matching.length > 0) {
            return matching.map(c => ({
              ...c,
              completedCourses: getStudentCompletedCourses(c)
            }));
          }
        }
      }
      return [];
    } catch (e) {
      console.warn("Could not read real job applications", e);
      return [];
    }
  });

  // Real-time synchronization with Firestore collection bharatam_job_applications
  useEffect(() => {
    if (!db) return;
    try {
      const unsub = onSnapshot(collection(db, "bharatam_job_applications"), (snapshot) => {
        if (!snapshot.empty) {
          const cloudApplications = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
          // Filter for current company
          const companyApplications = cloudApplications.filter(c =>
            !c.companyId || 
            c.companyId === companyData.id || 
            (c.companyName && c.companyName.toLowerCase() === companyData.name.toLowerCase())
          );
          if (companyApplications.length > 0) {
            setCandidatesList(prev => {
              // Merge local and cloud without duplicates
              const map = new Map();
              companyApplications.forEach(app => map.set(app.id, {
                ...app,
                completedCourses: getStudentCompletedCourses(app)
              }));
              prev.forEach(app => {
                if (!map.has(app.id)) map.set(app.id, {
                  ...app,
                  completedCourses: getStudentCompletedCourses(app)
                });
              });
              return Array.from(map.values());
            });
          }
        }
      }, (err) => {
        console.warn("Could not fetch cloud job applications:", err);
      });
      return () => unsub();
    } catch (e) {
      console.warn("Failed to subscribe to bharatam_job_applications", e);
    }
  }, [companyData.id, companyData.name]);

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return candidatesList.filter(c => {
      const matchSearch = !q ||
        (c.studentName || '').toLowerCase().includes(q) ||
        (c.studentId || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.completedCourse?.title || '').toLowerCase().includes(q);
      if (!matchSearch) return false;
      const st = candidateStatuses[c.id] || c.status || 'Under Review';
      if (candidateFilter === 'All') return true;
      return st.toLowerCase() === candidateFilter.toLowerCase();
    });
  }, [candidatesList, searchQuery, candidateFilter, candidateStatuses]);

  // Update candidate stage in recruitment process
  const handleUpdateCandidateStage = async (candidateId, status, stageLabel) => {
    setCandidatesList(prev => prev.map(c => {
      if (c.id === candidateId) {
        return {
          ...c,
          status,
          currentStage: stageLabel || status
        };
      }
      return c;
    }));
    setCandidateStatuses(prev => ({ ...prev, [candidateId]: status }));

    try {
      const allStored = JSON.parse(localStorage.getItem('bharatam_job_applications') || '[]');
      const updatedAll = allStored.map(c => c.id === candidateId ? {
        ...c,
        status,
        currentStage: stageLabel || status
      } : c);
      localStorage.setItem('bharatam_job_applications', JSON.stringify(updatedAll));
    } catch (e) {
      console.warn("Storage update failed", e);
    }

    if (db) {
      try {
        await setDoc(doc(db, "bharatam_job_applications", candidateId), {
          status,
          currentStage: stageLabel || status
        }, { merge: true });
      } catch (dbErr) {
        console.warn("Firestore update warning:", dbErr);
      }
    }
  };

  const handleUpdateStatus = (candidateId, status) => {
    handleUpdateCandidateStage(candidateId, status);
    alert(`Candidate status updated to "${status}"!`);
  };

  const handleSubmitApplication = async (e) => {
    e.preventDefault();
    setFormSubmitAttempted(true);

    const allTouched = {
      name: true,
      email: true,
      phone: true,
      qualification: true,
      percentage: true,
      experience: true,
      resume: true,
      agreedToTerms: true
    };
    setApplicantTouched(allTouched);

    const validationErrors = validateAllApplicantFields(applicantForm);
    setApplicantErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsSubmittingApplication(true);
    try {
      const newApplicant = {
        id: `appl-${Date.now()}`,
        companyId: applyModalJob?.companyId || companyData.id,
        companyName: applyModalJob?.company || companyData.name,
        jobTitle: applyModalJob?.title || 'Software Developer',
        studentName: applicantForm.name.trim(),
        studentId: `std_${applicantForm.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5)}_${Math.floor(100 + Math.random() * 900)}`,
        email: applicantForm.email.trim(),
        phone: applicantForm.phone.trim(),
        qualification: applicantForm.qualification,
        percentage: applicantForm.percentage.trim(),
        experience: applicantForm.experience,
        resume: applicantForm.resumeName || 'Resume_Attached.pdf',
        status: 'Pending',
        submittedOn: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      };

      const updated = [newApplicant, ...candidatesList];
      setCandidatesList(updated);
      try {
        const allStored = JSON.parse(localStorage.getItem('bharatam_job_applications') || '[]');
        const filtered = allStored.filter(a => a.id !== newApplicant.id);
        localStorage.setItem('bharatam_job_applications', JSON.stringify([newApplicant, ...filtered]));
      } catch (err) {
        console.warn("Could not save application to storage", err);
      }

      if (db) {
        try {
          await setDoc(doc(db, "bharatam_job_applications", newApplicant.id), newApplicant);
        } catch (dbErr) {
          console.warn("Firestore application save warning:", dbErr);
        }
      }

      alert(`Application submitted successfully for "${applyModalJob?.title}" at ${applyModalJob?.company}!\n\nThis application has been recorded and is now visible to both the Company Recruiter and the Admin.`);
      setApplyModalJob(null);
      resetApplicantForm();
    } finally {
      setIsSubmittingApplication(false);
    }
  };

  // Real registered companies from admin panel
  const allRegisteredCompanies = useMemo(() => {
    try {
      const raw = localStorage.getItem('bharatam_recruiter_companies');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn("Could not read companies", e);
    }
    return [companyData];
  }, [companyData]);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 font-sans pb-24 selection:bg-orange-100 selection:text-orange-700">
      
      {/* ─────────────────────────────────────────────────────────────
          1. Clean Top Navigation Bar
      ───────────────────────────────────────────────────────────── */}
      <header className="bg-white border-b border-slate-200/80 sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-4">
          
          {/* Left: Back Button & Company Info */}
          <div className="flex items-center gap-3.5">
            <button
              onClick={handleBack}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 active:scale-95 text-orange-600 font-bold text-xs transition-all cursor-pointer border border-orange-200 shadow-2xs group shrink-0"
              title="Return to Super Admin Dashboard"
            >
              <ArrowLeft className="w-4 h-4 text-orange-600 group-hover:-translate-x-0.5 transition-transform stroke-[2.5]" />
              <span className="hidden sm:inline">Back to Admin</span>
              <span className="sm:hidden">Back</span>
            </button>

            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-200/90 flex items-center justify-center font-black text-sm text-orange-600 shadow-2xs shrink-0">
              {companyData.logoUrl ? (
                <img src={companyData.logoUrl} alt={companyData.name} className="max-w-full max-h-full object-contain p-1 rounded-lg" />
              ) : (
                <span>{getInitials(companyData.name)}</span>
              )}
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-tight">
                  {companyData.name}
                </h1>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-700 bg-orange-50 px-2 py-0.5 rounded-full border border-orange-200/90">
                  <CheckCircle2 className="w-3.5 h-3.5 text-orange-600" />
                  Verified Recruiter
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium hidden sm:block">
                Bharatam Placement & Corporate Recruitment Portal
              </p>
            </div>
          </div>

          {/* Right: Recruiter Account & Sign Out */}
          <div className="flex items-center gap-3.5">
            <div className="text-right hidden md:block">
              <p className="text-xs font-bold text-slate-800 leading-tight">{companyData.email || 'recruiter@portal.com'}</p>
              <p className="text-[11px] text-slate-400 font-medium">HR: {companyData.contactPerson}</p>
            </div>
            <button
              onClick={onLogout}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 active:scale-95 text-rose-600 font-bold text-xs transition-all cursor-pointer border border-rose-200/80 shadow-2xs"
              title="Sign Out from Recruiter Portal"
            >
              <LogOut className="w-4 h-4 text-rose-500 stroke-[2.5]" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          2. Main Content
      ───────────────────────────────────────────────────────────── */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-7">
        
        {/* Top Tab Navigation: Company Profile & Jobs vs Applied Students & Resumes */}
        {!selectedJobDetail && (
          <div className="flex items-center gap-2.5 border-b border-slate-200/90 pb-3">
            <button
              onClick={() => setActiveTab('profile_jobs')}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
                activeTab === 'profile_jobs'
                  ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/20'
                  : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200 hover:border-orange-200'
              }`}
            >
              <Briefcase className="w-4 h-4" />
              <span>Company Profile & Job Openings</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                activeTab === 'profile_jobs' ? 'bg-white/20 text-white' : 'bg-orange-50 text-orange-600'
              }`}>
                {allJobOpportunities.length} Active
              </span>
            </button>

            <button
              onClick={() => setActiveTab('candidates')}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
                activeTab === 'candidates'
                  ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/20'
                  : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200 hover:border-orange-200'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Applied Students & Resumes</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                activeTab === 'candidates' ? 'bg-white/20 text-white' : 'bg-orange-50 text-orange-600'
              }`}>
                {candidatesList.length} Applicants
              </span>
            </button>
          </div>
        )}

        {selectedJobDetail ? (
          /* ════════ Detailed Job View (Website UI Theme - Warm White & Orange) ════════ */
          <div className="space-y-6 animate-fadeIn">
            {/* Top Breadcrumb & Back to Jobs button */}
            <div className="flex items-center justify-between gap-4 flex-wrap pb-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <button
                  onClick={() => setSelectedJobDetail(null)}
                  className="hover:text-orange-600 transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>Jobs</span>
                </button>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-slate-700 font-bold">{selectedJobDetail.company}</span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-orange-600 font-bold truncate max-w-[200px] sm:max-w-none">{selectedJobDetail.title}</span>
              </div>

              <button
                onClick={() => setSelectedJobDetail(null)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:text-orange-600 hover:border-orange-300 text-xs font-bold transition-all shadow-2xs active:scale-95 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Jobs</span>
              </button>
            </div>

            {/* Hero Company Banner with Architecture graphic & Orange Accents */}
            <div className="bg-white rounded-3xl border border-orange-100 hover:border-orange-200 shadow-2xs overflow-hidden relative">
              <div className="relative p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6 overflow-hidden">
                <div className="absolute right-0 top-0 bottom-0 w-1/2 opacity-20 lg:opacity-30 pointer-events-none overflow-hidden">
                  <img
                    src="https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=900&q=80"
                    alt="Corporate Office"
                    className="w-full h-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-white via-white/80 to-transparent" />
                </div>

                {/* Left Info */}
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-5">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br from-orange-50 to-amber-50/70 border border-orange-200/90 flex flex-col items-center justify-center p-2 shadow-2xs shrink-0 text-center">
                    {selectedJobDetail.logo ? (
                      <img src={selectedJobDetail.logo} alt={selectedJobDetail.company} className="max-w-full max-h-full object-contain" />
                    ) : (
                      <span className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-br from-orange-600 to-amber-700">
                        {selectedJobDetail.initials || 'TN'}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-snug">
                        {selectedJobDetail.company}
                      </h1>
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-orange-500 text-white shadow-2xs shrink-0" title="Verified Corporate Partner">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm font-semibold text-orange-600 italic">
                      "{selectedJobDetail.tagline || companyData.tagline || 'Innovating Tomorrow, Together...'}"
                    </p>

                    <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600 pt-1">
                      <span className="flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-slate-500" />
                        <span>{companyData.industry || 'IT & Software'}</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-500" />
                        <span>{selectedJobDetail.location}</span>
                      </span>
                      {companyData.website && (
                        <a
                          href={getCleanWebsiteUrl(companyData.website)}
                          onClick={handleOpenCompanyWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 text-orange-600 hover:text-orange-700 font-bold hover:underline cursor-pointer"
                          title="Open Company Website"
                        >
                          <Globe className="w-3.5 h-3.5 text-orange-500" />
                          <span>{getDisplayWebsite(companyData.website)}</span>
                          <ExternalLink className="w-3 h-3 text-orange-400" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 2-Column Details Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              
              {/* ──── LEFT COLUMN (7 cols) ──── */}
              <div className="lg:col-span-7 space-y-6">
                
                {/* CARD 1: Job Details */}
                <div className="bg-white rounded-3xl border border-orange-100 hover:border-orange-200 shadow-2xs overflow-hidden">
                  {/* Header Bar in Website Orange Gradient */}
                  <div className="bg-gradient-to-r from-orange-500 to-amber-500 text-white px-5 py-3.5 flex items-center gap-2.5 font-black text-sm tracking-wide shadow-xs">
                    <Briefcase className="w-4 h-4 text-orange-100" />
                    <span>Job Details</span>
                  </div>

                  <div className="p-6 space-y-5">
                    <div>
                      <div className="flex items-center gap-3 flex-wrap">
                        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                          {selectedJobDetail.title}
                        </h2>
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {selectedJobDetail.jobType || 'Full Time'}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
                        Build innovative software solutions and be a part of our growing tech team!
                      </p>
                    </div>

                    {/* 6-Grid Stats Box */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-4 border-t border-slate-100">
                      {/* 1. Salary Package */}
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                          <Coins className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Salary Package</p>
                          <p className="text-sm font-black text-slate-900 mt-0.5">{selectedJobDetail.salary}</p>
                        </div>
                      </div>

                      {/* 2. Experience */}
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                          <Briefcase className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Experience</p>
                          <p className="text-sm font-black text-slate-900 mt-0.5">{selectedJobDetail.experience}</p>
                        </div>
                      </div>

                      {/* 3. Job Location */}
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                          <MapPin className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Job Location</p>
                          <p className="text-sm font-black text-slate-900 mt-0.5">{selectedJobDetail.location}</p>
                        </div>
                      </div>

                      {/* 4. Eligibility */}
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                          <GraduationCap className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Eligibility</p>
                          <p className="text-sm font-black text-slate-900 mt-0.5">
                            {selectedJobDetail.eligibility || companyData.eligibility || 'BCA, BCS, B.Sc, BE, B.Tech'}
                          </p>
                        </div>
                      </div>

                      {/* 5. Minimum Percentage */}
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                          <Percent className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Minimum Percentage</p>
                          <p className="text-sm font-black text-slate-900 mt-0.5">
                            {selectedJobDetail.minPercentage || companyData.minPercentage || '60%'}
                          </p>
                        </div>
                      </div>

                      {/* 6. Last Date to Apply */}
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                          <Calendar className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Last Date to Apply</p>
                          <p className="text-sm font-black text-slate-900 mt-0.5">{selectedJobDetail.deadline}</p>
                        </div>
                      </div>
                    </div>

                    {/* 7. Custom Additional Specifications (Dynamic) */}
                    {((selectedJobDetail.customFields && selectedJobDetail.customFields.length > 0)
                      ? selectedJobDetail.customFields
                      : (companyData.customFields || [])
                    ).filter(cf => cf && cf.label && cf.value).length > 0 && (
                      <div className="pt-4 border-t border-slate-100">
                        <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider mb-3">
                          Additional Specifications
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {((selectedJobDetail.customFields && selectedJobDetail.customFields.length > 0)
                            ? selectedJobDetail.customFields
                            : (companyData.customFields || [])
                          ).filter(cf => cf && cf.label && cf.value).map((cf, idx) => (
                            <div key={idx} className="p-3 rounded-2xl bg-orange-50/60 border border-orange-100/90 flex items-start gap-2.5 shadow-2xs">
                              <div className="w-8 h-8 rounded-xl bg-white text-orange-600 flex items-center justify-center shrink-0 border border-orange-200/70 shadow-2xs">
                                <Sparkles className="w-4 h-4 text-orange-500" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider truncate">{cf.label}</p>
                                <p className="text-xs font-black text-slate-900 mt-0.5 break-words">{cf.value}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* CARD 2: Job Description */}
                <div className="bg-white rounded-3xl border border-orange-100 hover:border-orange-200 shadow-2xs overflow-hidden">
                  {/* Header Bar in Website Orange Gradient */}
                  <div className="bg-gradient-to-r from-orange-500 to-amber-500 text-white px-5 py-3.5 flex items-center gap-2.5 font-black text-sm tracking-wide shadow-xs">
                    <FileText className="w-4 h-4 text-orange-100" />
                    <span>Job Description</span>
                  </div>

                  <div className="p-6 space-y-4">
                    <p className="text-xs sm:text-sm text-slate-700 font-medium leading-relaxed">
                      {selectedJobDetail.description || 'We are looking for a passionate Software Developer to join our dynamic team. You will be responsible for developing and maintaining web applications, working with modern technologies and collaborating with cross-functional teams.'}
                    </p>

                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <h4 className="text-xs font-black text-slate-900 uppercase tracking-wide">Key Deliverables & Responsibilities:</h4>
                      <ul className="space-y-1.5 text-xs text-slate-600 font-medium">
                        {(
                          (selectedJobDetail.responsibilities || companyData.responsibilities || 'Develop, test, and deploy robust and maintainable frontend and backend code.\nCollaborate with product designers and engineering teams in fast-paced sprints.\nTroubleshoot and resolve software issues, optimizing for performance and scalability.\nParticipate actively in architectural reviews, system design, and quality assurance.')
                            .split('\n')
                            .map(r => r.trim())
                            .filter(Boolean)
                        ).map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

              </div>

              {/* ──── RIGHT COLUMN (5 cols) ──── */}
              <div className="lg:col-span-5 space-y-6">

                {/* CARD 1: About the Company */}
                <div className="bg-white rounded-3xl border border-orange-100 hover:border-orange-200 shadow-2xs p-6 space-y-3 relative overflow-hidden">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-orange-600" />
                      <h3 className="text-sm font-black text-slate-900">About the Company</h3>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-orange-50 border border-orange-200/90 flex items-center justify-center font-black text-xs text-orange-600">
                      {selectedJobDetail.initials || 'TN'}
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 font-medium leading-relaxed">
                    {companyData.about || 'TechNova Solutions is a leading IT company, offering innovative solutions in software development, cloud computing and digital transformation.'}
                  </p>

                  {companyData.website && (
                    <a
                      href={getCleanWebsiteUrl(companyData.website)}
                      onClick={handleOpenCompanyWebsite}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-orange-600 hover:text-orange-700 inline-flex items-center gap-1 cursor-pointer"
                      title="Visit Company Website"
                    >
                      <span>Read More</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                {/* CARD 2: Key Skills Required */}
                <div className="bg-white rounded-3xl border border-orange-100 hover:border-orange-200 shadow-2xs p-6 space-y-3">
                  <div className="flex items-center gap-2">
                    <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                    <h3 className="text-sm font-black text-slate-900">Key Skills Required</h3>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {selectedJobDetail.skills.map((sk, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-1.5 rounded-full text-xs font-bold bg-orange-50 text-orange-700 border border-orange-200/80"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>

                {/* CARD 3: Benefits & Perks */}
                <div className="bg-white rounded-3xl border border-orange-100 hover:border-orange-200 shadow-2xs p-6 space-y-4 relative overflow-hidden">
                  <div className="flex items-center gap-2">
                    <Gift className="w-4 h-4 text-orange-500" />
                    <h3 className="text-sm font-black text-slate-900">Benefits & Perks</h3>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <ul className="space-y-2 text-xs font-bold text-slate-700">
                      {(
                        (selectedJobDetail.benefits || companyData.benefits || 'Competitive Salary\nHealth Insurance\nLearning & Growth Opportunities\nFlexible Work Culture')
                          .split('\n')
                          .map(b => b.trim())
                          .filter(Boolean)
                      ).map((perk, idx) => (
                        <li key={idx} className="flex items-center gap-2 text-emerald-700">
                          <Check className="w-4 h-4 stroke-[3] text-emerald-600" />
                          <span>{perk}</span>
                        </li>
                      ))}
                    </ul>

                    {/* 3D Briefcase / Graphic in warm styling */}
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-200/80 flex items-center justify-center text-3xl shadow-inner shrink-0">
                      💼
                    </div>
                  </div>
                </div>

                {/* CARD 4: Candidate Applications & Student Apply Banner */}
                <div className="rounded-3xl bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 text-white p-5 sm:p-6 shadow-lg shadow-orange-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-white shrink-0">
                      <Users className="w-5 h-5 stroke-[2.5]" />
                    </div>
                    <div>
                      <h4 className="text-base font-black tracking-tight leading-tight">Student Applications & Review</h4>
                      <p className="text-xs text-orange-100 font-medium mt-0.5">
                        {candidatesList.length} applicant{candidatesList.length === 1 ? '' : 's'} registered • Review resumes and applications
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 self-start sm:self-auto flex-wrap">
                    <button
                      onClick={() => {
                        setSelectedJobDetail(null);
                        setCandidateFilter('All');
                        setActiveTab('candidates');
                      }}
                      className="px-4 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-black text-xs flex items-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                    >
                      <Users className="w-3.5 h-3.5 text-orange-400" />
                      <span>View Applicants ({candidatesList.length})</span>
                    </button>
                  </div>
                </div>

              </div>

            </div>
          </div>
        ) : activeTab === 'profile_jobs' ? (
          /* ════════ Tab 1: Company Profile & Job Opportunities ════════ */
          <div className="space-y-7 animate-fadeIn">
            
            {/* ── SECTION 1: Company Profile Header ── */}
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-orange-50 border border-orange-100 text-orange-600 flex items-center justify-center font-bold">
                    <Building2 className="w-5 h-5 text-orange-600" />
                  </div>
                  <div>
                    <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                      Company Profile
                    </h2>
                    <p className="text-xs text-slate-500 font-medium">
                      Verified corporate profile for {companyData.name}
                    </p>
                  </div>
                </div>
              </div>

              {/* ── Hero Profile Card ── */}
              <div className="bg-white rounded-2xl border border-orange-100 hover:border-orange-200 shadow-xs hover:shadow-sm transition-all p-5 sm:p-6 relative overflow-hidden">
                <div className="absolute right-0 top-0 bottom-0 w-96 bg-gradient-to-l from-orange-50/60 via-amber-50/30 to-transparent pointer-events-none" />

                <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  
                  {/* Left Column: Logo + Name + Tagline + About */}
                  <div className="flex flex-col sm:flex-row sm:items-start gap-5 flex-1">
                    {/* Square Logo Box */}
                    <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-gradient-to-br from-orange-50 to-amber-50/60 border border-orange-200/80 flex flex-col items-center justify-center p-2.5 shadow-2xs shrink-0 text-center">
                      {companyData.logoUrl ? (
                        <img src={companyData.logoUrl} alt={companyData.name} className="max-w-full max-h-full object-contain" />
                      ) : (
                        <div className="flex flex-col items-center justify-center">
                          <span className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-br from-orange-600 to-amber-700 tracking-tight">
                            {getInitials(companyData.name)}
                          </span>
                          <span className="text-[10px] font-bold text-slate-500 mt-1 line-clamp-1 max-w-[90px]">
                            {companyData.name.split(' ')[0]}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Information */}
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-snug">
                          {companyData.name}
                        </h1>
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-orange-500 text-white shadow-2xs shrink-0" title="Verified Corporate Partner">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm font-semibold text-orange-600 italic">
                        "{companyData.tagline}"
                      </p>

                      <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed max-w-2xl">
                        {companyData.about}
                      </p>
                    </div>
                  </div>

                  {/* Right Column: Metadata Pills + Job Openings Highlight */}
                  <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-4 shrink-0">
                    
                    {/* Pills */}
                    <div className="flex flex-wrap lg:flex-nowrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100/90 text-slate-700 text-xs font-semibold border border-slate-200/80 hover:border-orange-200 hover:text-orange-700 transition-colors">
                        <Briefcase className="w-3.5 h-3.5 text-slate-500" />
                        <span>{companyData.industry} Industry</span>
                      </span>

                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100/90 text-slate-700 text-xs font-semibold border border-slate-200/80 hover:border-orange-200 hover:text-orange-700 transition-colors">
                        <MapPin className="w-3.5 h-3.5 text-slate-500" />
                        <span>{companyData.location}</span>
                      </span>

                      {companyData.website && (
                        <a
                          href={getCleanWebsiteUrl(companyData.website)}
                          onClick={handleOpenCompanyWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100/90 text-slate-700 hover:text-orange-600 hover:bg-orange-50 hover:border-orange-200 text-xs font-semibold border border-slate-200/80 transition-colors cursor-pointer"
                          title="Visit Company Website"
                        >
                          <Globe className="w-3.5 h-3.5 text-slate-500" />
                          <span className="truncate max-w-[130px]">{getDisplayWebsite(companyData.website)}</span>
                          <ExternalLink className="w-3 h-3 text-slate-400" />
                        </a>
                      )}
                    </div>

                    {/* Stats Cards: Job Openings & Candidate Applications */}
                    <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto">
                      {/* Job Openings Highlight Card */}
                      <div className="w-full sm:w-auto min-w-[210px] p-3 rounded-2xl bg-orange-50/70 border border-orange-200/80 flex items-center justify-between gap-3 shadow-2xs">
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-xs">
                            <Briefcase className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Job Openings</p>
                            <p className="text-lg font-black text-slate-900 leading-none mt-0.5">{allJobOpportunities.length} Active</p>
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            document.getElementById('job-opportunities-grid')?.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold text-xs flex items-center gap-1 shadow-sm shadow-orange-500/20 active:scale-95 transition-all cursor-pointer"
                        >
                          <span>Jobs</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Candidate Applications Highlight Card */}
                      <div className="w-full sm:w-auto min-w-[210px] p-3 rounded-2xl bg-orange-50/70 border border-orange-200/80 flex items-center justify-between gap-3 shadow-2xs">
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-xs">
                            <Users className="w-5 h-5 text-orange-400" />
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Candidate Pool</p>
                            <p className="text-lg font-black text-slate-900 leading-none mt-0.5">{candidatesList.length} Applied</p>
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            setActiveTab('candidates');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1 shadow-sm active:scale-95 transition-all cursor-pointer"
                        >
                          <span>Resumes</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                  </div>
                </div>
              </div>
            </div>

            {/* ── SECTION 2: Active Job Openings (Website UI Theme) ── */}
            <div id="job-opportunities-grid" className="space-y-4 pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-orange-50 border border-orange-100 text-orange-600 flex items-center justify-center font-bold shadow-2xs">
                    <Briefcase className="w-5 h-5 text-orange-600" />
                  </div>
                  <div>
                    <h2 className="text-lg font-black text-slate-900 tracking-tight">
                      Active Job Openings
                    </h2>
                    <p className="text-xs text-slate-500 font-medium">
                      Current hiring positions posted by {companyData.name}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIsPostJobOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold text-xs transition-all shadow-sm shadow-orange-500/20 active:scale-95 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[3]" />
                    <span>Post New Opening</span>
                  </button>
                </div>
              </div>

              {/* ── Job Cards Grid (Website Theme - Orange & Warm White) ── */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {allJobOpportunities.map((job) => {
                  const jobApplicantsCount = candidatesList.filter(c => 
                    (c.jobTitle && job.title && c.jobTitle.toLowerCase() === job.title.toLowerCase()) ||
                    (!c.jobTitle && c.companyName?.toLowerCase() === companyData.name?.toLowerCase()) ||
                    (c.companyId && companyData.id && c.companyId === companyData.id)
                  ).length;

                  return (
                    <div
                      key={job.id}
                      onClick={() => {
                        setPreviewJobModal(job);
                        setPreviewActiveTab('process');
                        setPipelineStageFilter('All');
                      }}
                      className="bg-white rounded-2xl border border-slate-200/90 hover:border-orange-400 shadow-2xs hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200 p-5 flex flex-col justify-between space-y-4 relative cursor-pointer group"
                      title="Click card to view applied students and their resumes"
                    >
                      {/* Header Row: Logo, Name with verified badge, Location, JobType */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl bg-orange-50/80 border border-orange-200/80 flex items-center justify-center font-black text-sm shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                            {job.logo ? (
                              <img src={job.logo} alt={job.company} className="max-w-full max-h-full object-contain p-1" />
                            ) : (
                              <span className="text-orange-600 font-black text-base">{job.initials}</span>
                            )}
                          </div>

                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h4 className="text-xs sm:text-sm font-bold text-slate-900 leading-tight group-hover:text-orange-600 transition-colors">{job.company}</h4>
                              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-orange-500 text-white shadow-2xs shrink-0" title="Verified">
                                <Check className="w-2.5 h-2.5 stroke-[3]" />
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 font-medium mt-0.5">{job.location}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                          <span className="text-[10px] font-bold text-orange-600 bg-orange-50 group-hover:bg-orange-500 group-hover:text-white px-2 py-0.5 rounded-full transition-colors flex items-center gap-1 border border-orange-200/60 group-hover:border-transparent">
                            <Users className="w-3 h-3" />
                            <span>{jobApplicantsCount} Applicants</span>
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 shrink-0">
                            {job.jobType}
                          </span>
                        </div>
                      </div>

                      {/* Job Title */}
                      <div>
                        <h3 className="text-base font-black text-slate-900 tracking-tight leading-snug group-hover:text-orange-600 transition-colors">
                          {job.title}
                        </h3>
                      </div>

                      {/* Skills Pills */}
                      <div className="flex flex-wrap gap-1.5 min-h-[32px]">
                        {job.skills.map((sk, idx) => (
                          <span
                            key={idx}
                            className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-orange-50 text-orange-700 border border-orange-200/80"
                          >
                            {sk}
                          </span>
                        ))}
                      </div>

                      {/* Meta row: Salary, Experience, Deadline */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-600">
                        <div className="flex items-center gap-1" title="Compensation">
                          <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                          <span>{job.salary}</span>
                        </div>
                        <div className="flex items-center gap-1" title="Experience Level">
                          <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                          <span>{job.experience}</span>
                        </div>
                        <div className="flex items-center gap-1" title="Last Date to Apply">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>{job.deadline}</span>
                        </div>
                      </div>

                      {/* Footer Actions for Recruiter & Candidate Flow */}
                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewJobModal(job);
                            setPreviewActiveTab('overview');
                            setPipelineStageFilter('All');
                          }}
                          className="text-xs font-bold text-orange-600 hover:text-orange-700 flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <span>View Details & Preview</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>

                        {/* Recruiter Primary Action: View Applicants & Resumes */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewJobModal(job);
                            setPreviewActiveTab('process');
                            setPipelineStageFilter('All');
                          }}
                          className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all cursor-pointer group-hover:bg-orange-600"
                          title="View candidate applications & resumes for this job"
                        >
                          <Users className="w-3.5 h-3.5 text-orange-400 group-hover:text-white transition-colors" />
                          <span>Applicants ({jobApplicantsCount})</span>
                        </button>
                      </div>

                    </div>
                  );
                })}
              </div>
            </div>

          </div>
        ) : (
          /* ════════ Tab 2: Eligible Candidates & Resumes ════════ */
          <div className="space-y-6 animate-fadeIn">
            {/* Top Filter Bar */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                    Eligible Candidate Pool
                  </h3>
                  <p className="text-xs text-slate-400 font-medium mt-0.5">
                    Verified student applications for <span className="font-bold text-orange-600">{companyData.name}</span> matching <span className="font-bold text-slate-700">{displayTargetDomain}</span>
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search candidate by name, course, student ID, email..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full pl-11 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 placeholder-slate-400 outline-none focus:bg-white focus:border-orange-500 transition-all"
                  />
                </div>

                {/* Status Filter */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {['All', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Hired'].map(st => (
                    <button
                      key={st}
                      onClick={() => setCandidateFilter(st)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                        candidateFilter === st
                          ? 'bg-orange-500 text-white shadow-xs'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Candidates Grid or Clean Empty State */}
            {filteredCandidates.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/90 p-12 text-center space-y-3 shadow-2xs">
                <div className="w-14 h-14 rounded-2xl bg-orange-50 border border-orange-100 text-orange-600 flex items-center justify-center mx-auto shadow-inner">
                  <GraduationCap className="w-7 h-7 text-orange-600" />
                </div>
                <h4 className="text-base font-black text-slate-900">No Candidates in Pool Yet</h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                  There are currently no candidates or verified student applications registered for <span className="font-semibold text-slate-700">{companyData.name}</span>. When students complete certification courses matching your active job openings or apply directly, their verified profiles and resumes will appear here.
                </p>
                <div className="pt-2">
                  <button
                    onClick={() => setActiveTab('profile_jobs')}
                    className="px-4 py-2 rounded-xl bg-orange-50 text-orange-600 hover:bg-orange-100 font-bold text-xs border border-orange-200 transition-all cursor-pointer"
                  >
                    View Active Openings
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredCandidates.map(cand => {
                  const currentStatus = candidateStatuses[cand.id] || cand.status || 'Under Review';
                  return (
                    <div
                      key={cand.id}
                      className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-orange-200 transition-all p-4 sm:p-5 flex flex-col justify-between gap-3.5"
                    >
                      {/* Top Candidate Row */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange-500 to-amber-500 text-white font-black text-base flex items-center justify-center shrink-0 shadow-xs">
                            {cand.initial || (cand.studentName ? cand.studentName.charAt(0) : 'S')}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">{cand.studentName}</h3>
                              {cand.qualification && (
                                <span className="px-2 py-0.5 rounded-md bg-orange-50 text-orange-700 border border-orange-200/80 font-bold text-[11px]">
                                  {cand.qualification}{cand.percentage ? ` • ${cand.percentage}` : ''}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 font-semibold mt-0.5 truncate">
                              ID: <span className="text-slate-700">{cand.studentId || 'N/A'}</span>
                              {cand.submittedOn ? ` • Applied ${cand.submittedOn}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200/70 text-[11px] font-black">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                            {cand.rating ?? '—'}
                          </span>
                          <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-black border ${
                            currentStatus === 'Shortlisted'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : currentStatus === 'Interview Scheduled'
                                ? 'bg-purple-50 text-purple-700 border-purple-200'
                                : currentStatus === 'Hired'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}>
                            {currentStatus}
                          </span>
                        </div>
                      </div>

                      {/* Contact & Action Footer */}
                      <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-slate-600">
                          {cand.email && (
                            <span className="flex items-center gap-1">
                              <Mail className="w-3 h-3 text-slate-400" />
                              {cand.email}
                            </span>
                          )}
                          {cand.phone && (
                            <span className="flex items-center gap-1">
                              <Phone className="w-3 h-3 text-slate-400" />
                              {cand.phone}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            onClick={() => setPreviewResumeStudent(cand)}
                            className="flex items-center gap-1 px-2.5 py-1.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white rounded-lg font-bold text-[11px] transition-all cursor-pointer shadow-2xs active:scale-95"
                            title="View verified candidate resume & profile"
                          >
                            <FileText className="w-3.5 h-3.5 text-white" />
                            <span>Resume</span>
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(cand.id, 'Shortlisted')}
                            className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] border transition-colors cursor-pointer ${
                              currentStatus === 'Shortlisted'
                                ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                                : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-600 hover:text-white'
                            }`}
                          >
                            Shortlist
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(cand.id, 'Interview Scheduled')}
                            className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] border transition-colors cursor-pointer ${
                              currentStatus === 'Interview Scheduled'
                                ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                                : 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-600 hover:text-white'
                            }`}
                          >
                            Interview
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(cand.id, 'Hired')}
                            className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] border transition-colors cursor-pointer ${
                              currentStatus === 'Hired'
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-600 hover:text-white'
                            }`}
                          >
                            Hire
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

      </main>

      {/* ── MODAL: Job Opening Preview with Student Reviews & Hiring Process ── */}
      <AnimatePresence>
        {previewJobModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="bg-white rounded-[28px] max-w-4xl w-full shadow-2xl border border-orange-100 my-auto overflow-hidden flex flex-col max-h-[92vh]"
            >
              {/* Header: Gradient Banner with Job & Company Details */}
              <div className="bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 p-5 sm:p-6 text-white flex items-center justify-between shrink-0 shadow-xs">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-xs border border-white/30 flex items-center justify-center text-white shadow-inner shrink-0 text-xl font-black">
                    {previewJobModal.initials || getInitials(previewJobModal.company || companyData.name)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg sm:text-xl font-black tracking-tight leading-tight">
                        {previewJobModal.title}
                      </h3>
                      <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-white font-bold text-[11px] border border-white/30">
                        {previewJobModal.jobType || 'Full Time'}
                      </span>
                    </div>
                    <p className="text-xs text-orange-100 font-medium mt-0.5 flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-white">{previewJobModal.company || companyData.name}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {previewJobModal.location || companyData.location}
                      </span>
                      <span>•</span>
                      <span className="bg-white/20 px-2 py-0.5 rounded-md text-[11px] font-black text-white">
                        {previewJobModal.salary || '3 - 5 LPA'}
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setPreviewJobModal(null)}
                  className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
                  title="Close Preview"
                >
                  <X className="w-5 h-5 stroke-[2.5]" />
                </button>
              </div>

              {/* Tab Navigation Pill Bar */}
              <div className="bg-slate-50 border-b border-slate-200/90 px-4 sm:px-7 py-3 flex items-center gap-2 overflow-x-auto shrink-0">
                <button
                  onClick={() => setPreviewActiveTab('process')}
                  className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                    previewActiveTab === 'process'
                      ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/25'
                      : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Applied Students & Resumes</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    previewActiveTab === 'process' ? 'bg-white text-orange-600' : 'bg-orange-100 text-orange-700'
                  }`}>
                    {candidatesList.filter(c => 
                      !previewJobModal ||
                      (c.jobTitle && previewJobModal.title && c.jobTitle.toLowerCase() === previewJobModal.title.toLowerCase()) ||
                      (!c.jobTitle && c.companyName?.toLowerCase() === companyData.name?.toLowerCase()) ||
                      (c.companyId && companyData.id && c.companyId === companyData.id)
                    ).length}
                  </span>
                </button>

                <button
                  onClick={() => setPreviewActiveTab('overview')}
                  className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                    previewActiveTab === 'overview'
                      ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/25'
                      : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Job Overview & Details</span>
                </button>

                <button
                  onClick={() => setPreviewActiveTab('reviews')}
                  className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                    previewActiveTab === 'reviews'
                      ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/25'
                      : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
                  }`}
                >
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  <span>Student Reviews & Feedback</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    previewActiveTab === 'reviews' ? 'bg-white text-orange-600' : 'bg-amber-100 text-amber-700'
                  }`}>
                    {averageRating} ★
                  </span>
                </button>
              </div>

              {/* Body Content */}
              <div className="p-5 sm:p-7 bg-[#f8fafc] overflow-y-auto flex-1 space-y-6">
                
                {/* ── TAB 1: Job Overview & Requirements ── */}
                {previewActiveTab === 'overview' && (
                  <div className="space-y-5 animate-fadeIn">
                    {/* Quick Stats Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Salary Package</span>
                        <span className="text-sm font-black text-slate-900 mt-1 block">{previewJobModal.salary || '3 - 5 LPA'}</span>
                      </div>
                      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Experience</span>
                        <span className="text-sm font-black text-slate-900 mt-1 block">{previewJobModal.experience || 'Fresher / Experienced'}</span>
                      </div>
                      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Job Type</span>
                        <span className="text-sm font-black text-slate-900 mt-1 block">{previewJobModal.jobType || 'Full Time'}</span>
                      </div>
                      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Last Date</span>
                        <span className="text-sm font-black text-orange-600 mt-1 block">{previewJobModal.deadline || '30 Dec 2026'}</span>
                      </div>
                    </div>

                    {/* Required Skills */}
                    <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-2.5">
                      <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                        <span>Required Technical Skills</span>
                      </h4>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {(previewJobModal.skills || ['React', 'JavaScript', 'Node.js', 'TypeScript']).map((sk, idx) => (
                          <span
                            key={idx}
                            className="px-3 py-1.5 rounded-full text-xs font-bold bg-orange-50 text-orange-700 border border-orange-200/80"
                          >
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Role Description & Responsibilities */}
                    <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-2xs space-y-4">
                      <div>
                        <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5 mb-2">
                          <FileText className="w-3.5 h-3.5 text-orange-500" />
                          <span>Job Description & Role Scope</span>
                        </h4>
                        <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                          {previewJobModal.description || 'Join our team as a Software Developer to engineer next-generation web applications, scalable backends, and responsive user experiences.'}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-slate-100 space-y-2">
                        <h5 className="text-xs font-black text-slate-800 uppercase tracking-wider">Key Responsibilities:</h5>
                        <ul className="space-y-1.5 text-xs text-slate-600 font-medium">
                          {(companyData.responsibilities || 'Develop, test, and deploy robust and maintainable frontend and backend code.\nCollaborate with product designers and engineering teams in fast-paced sprints.\nTroubleshoot and resolve software issues, optimizing for performance and scalability.\nParticipate actively in architectural reviews, system design, and quality assurance.')
                            .split('\n')
                            .map(r => r.trim())
                            .filter(Boolean)
                            .map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <CheckCircle2 className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                                <span>{item}</span>
                              </li>
                            ))}
                        </ul>
                      </div>
                    </div>

                    {/* Quick Call to Action to review applicants */}
                    <div className="p-4 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <Users className="w-5 h-5 text-orange-600" />
                        <div>
                          <p className="text-xs font-black text-slate-900">
                            {candidatesList.length} Student Application{candidatesList.length === 1 ? '' : 's'} Waiting for Review
                          </p>
                          <p className="text-[11px] text-slate-500 font-medium">
                            Check student profiles, verified scores, and manage the hiring pipeline.
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => setPreviewActiveTab('process')}
                        className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-black text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer whitespace-nowrap"
                      >
                        <span>Review Applicants</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* ── TAB 2: Applicant Review & Hiring Process ── */}
                {previewActiveTab === 'process' && (() => {
                  const currentJobApplicants = candidatesList.filter(c => 
                    !previewJobModal ||
                    (c.jobTitle && previewJobModal.title && c.jobTitle.toLowerCase() === previewJobModal.title.toLowerCase()) ||
                    (!c.jobTitle && c.companyName?.toLowerCase() === companyData.name?.toLowerCase()) ||
                    (c.companyId && companyData.id && c.companyId === companyData.id)
                  );
                  const activeApplicantsList = currentJobApplicants.length > 0 ? currentJobApplicants : candidatesList;

                  const getRawStatus = (c) => candidateStatuses[c.id] || c.status || 'Under Review';
                  const getPipelineStageKey = (c) => {
                    const st = getRawStatus(c);
                    return st === 'Pending' ? 'Applied' : st;
                  };

                  const filteredApplicantsList = pipelineStageFilter === 'All'
                    ? activeApplicantsList
                    : activeApplicantsList.filter(c => getPipelineStageKey(c) === pipelineStageFilter);

                  return (
                  <div className="space-y-4 animate-fadeIn">
                    {/* Clickable Hiring Pipeline Tabs */}
                    <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs space-y-2.5">
                      <div className="flex items-center justify-between text-xs font-black text-slate-800 flex-wrap gap-2">
                        <span className="flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-orange-500" />
                          <span>Hiring Pipeline</span>
                          {pipelineStageFilter !== 'All' && (
                            <span className="text-[10px] font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full border border-orange-200">
                              Filtered: {HIRING_PIPELINE_STAGES.find(s => s.key === pipelineStageFilter)?.label || pipelineStageFilter}
                            </span>
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPipelineStageFilter('All')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer border ${
                            pipelineStageFilter === 'All'
                              ? 'bg-orange-500 text-white border-orange-500 shadow-2xs'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-orange-50 hover:text-orange-600 hover:border-orange-200'
                          }`}
                        >
                          All Applicants ({activeApplicantsList.length})
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {HIRING_PIPELINE_STAGES.map((st) => {
                          const countInStage = activeApplicantsList.filter(c => getPipelineStageKey(c) === st.key).length;
                          const isSelected = pipelineStageFilter === st.key;
                          return (
                            <button
                              key={st.key}
                              type="button"
                              onClick={() => setPipelineStageFilter(isSelected ? 'All' : st.key)}
                              className={`px-2.5 py-2 rounded-xl border flex items-center justify-between gap-1.5 text-left transition-all cursor-pointer active:scale-[0.98] ${
                                isSelected
                                  ? 'bg-orange-500 border-orange-500 text-white shadow-sm shadow-orange-500/20'
                                  : 'bg-orange-50/50 hover:bg-orange-100/70 border-orange-100/80 hover:border-orange-300'
                              }`}
                            >
                              <div className="min-w-0">
                                <span className={`text-[10px] font-black block truncate ${isSelected ? 'text-white' : 'text-orange-700'}`}>
                                  {st.label}
                                </span>
                                <span className={`text-[10px] font-medium block truncate ${isSelected ? 'text-orange-100' : 'text-slate-500'}`}>
                                  {st.sub}
                                </span>
                              </div>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 border ${
                                isSelected
                                  ? 'bg-white text-orange-600 border-white'
                                  : 'bg-white text-orange-600 border-orange-200'
                              }`}>
                                {countInStage}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Candidates Application & Evaluation Cards */}
                    <div className="space-y-3.5">
                      {(() => {
                        if (activeApplicantsList.length === 0) {
                          return (
                            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
                              <Users className="w-8 h-8 text-slate-300 mx-auto" />
                              <h4 className="text-sm font-bold text-slate-700">No applicants yet for this opening</h4>
                            </div>
                          );
                        }

                        if (filteredApplicantsList.length === 0) {
                          const stageLabel = HIRING_PIPELINE_STAGES.find(s => s.key === pipelineStageFilter)?.label || pipelineStageFilter;
                          return (
                            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
                              <Users className="w-8 h-8 text-slate-300 mx-auto" />
                              <div className="space-y-1">
                                <h4 className="text-sm font-bold text-slate-800">No candidates in "{stageLabel}" stage</h4>
                                <p className="text-xs text-slate-500">Click another pipeline stage or view all applicants.</p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setPipelineStageFilter('All')}
                                className="px-4 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs transition-colors cursor-pointer"
                              >
                                Show All Applicants ({activeApplicantsList.length})
                              </button>
                            </div>
                          );
                        }

                        return filteredApplicantsList.map(cand => {
                          const currentStatus = getRawStatus(cand);

                          return (
                            <div
                              key={cand.id}
                              className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-3 shadow-2xs hover:border-orange-200 transition-all"
                            >
                              {/* Top Row: Candidate Identity, Academics & Status */}
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange-500 to-amber-500 text-white font-black text-base flex items-center justify-center shadow-xs shrink-0">
                                    {cand.studentName ? cand.studentName.charAt(0) : 'S'}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <h4 className="text-sm sm:text-base font-black text-slate-900">{cand.studentName}</h4>
                                      <span className="px-2 py-0.5 rounded-md bg-orange-50 text-orange-700 border border-orange-200/80 font-bold text-[11px]">
                                        {cand.qualification} • {cand.percentage}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 font-semibold mt-0.5 flex items-center gap-2 flex-wrap">
                                      <span>ID: <strong className="text-slate-700">{cand.studentId}</strong></span>
                                      <span>•</span>
                                      <span>Applied: <strong className="text-slate-700">{cand.submittedOn}</strong></span>
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200/70 text-[11px] font-black">
                                    <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                                    <span>{cand.rating ?? '—'} / 5</span>
                                  </span>
                                  <span className={`px-2.5 py-1 rounded-lg text-[11px] font-black inline-flex items-center gap-1 border ${
                                    currentStatus === 'Hired'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : currentStatus === 'Interview Scheduled'
                                      ? 'bg-purple-50 text-purple-700 border-purple-200'
                                      : currentStatus === 'Shortlisted'
                                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                                      : 'bg-amber-50 text-amber-700 border-amber-200'
                                  }`}>
                                    <Clock className="w-3 h-3" />
                                    <span>{currentStatus}</span>
                                  </span>
                                </div>
                              </div>

                              {/* Streamlined Assessment & Interview Strip */}
                              <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <p className="text-xs text-slate-600 font-medium leading-snug italic">
                                  <span className="not-italic font-black text-slate-700 mr-1.5">Assessment:</span>
                                  "{cand.reviewNotes || 'No assessment recorded.'}"
                                </p>
                                {cand.interviewDate && cand.interviewDate !== 'Pending Review' && (
                                  <div className="px-2.5 py-1 rounded-lg bg-purple-50 border border-purple-200/80 text-[11px] font-bold text-purple-700 flex items-center gap-1.5 shrink-0 self-start sm:self-center">
                                    <Calendar className="w-3 h-3 text-purple-600" />
                                    <span>{cand.interviewDate}</span>
                                  </div>
                                )}
                              </div>

                              {/* Contact & Decision Actions Footer */}
                              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100">
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-slate-600">
                                  <span className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-slate-400" />{cand.email}</span>
                                  <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-slate-400" />{cand.phone}</span>
                                </div>

                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <button
                                    onClick={() => setPreviewResumeStudent(cand)}
                                    className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-2xs active:scale-95 transition-all cursor-pointer"
                                    title="View candidate's verified profile & resume"
                                  >
                                    <FileText className="w-3.5 h-3.5 text-white" />
                                    <span>View Resume</span>
                                  </button>

                                  <button
                                    onClick={() => handleUpdateCandidateStage(cand.id, 'Shortlisted', 'Profile Shortlisted')}
                                    className={`px-3 py-1.5 rounded-lg font-bold text-xs border transition-colors cursor-pointer ${
                                      currentStatus === 'Shortlisted'
                                        ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                                        : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-600 hover:text-white'
                                    }`}
                                  >
                                    Shortlist
                                  </button>

                                  <button
                                    onClick={() => handleUpdateCandidateStage(cand.id, 'Interview Scheduled', 'Technical Interview Round 1')}
                                    className={`px-3 py-1.5 rounded-lg font-bold text-xs border transition-colors cursor-pointer ${
                                      currentStatus === 'Interview Scheduled'
                                        ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                                        : 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-600 hover:text-white'
                                    }`}
                                  >
                                    Interview
                                  </button>

                                  <button
                                    onClick={() => handleUpdateCandidateStage(cand.id, 'Hired', 'Selected & Offered')}
                                    className={`px-3 py-1.5 rounded-lg font-bold text-xs border transition-colors cursor-pointer ${
                                      currentStatus === 'Hired'
                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-600 hover:text-white'
                                    }`}
                                  >
                                    Hire / Select
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>
                  );
                })()}

                {/* ── TAB 3: Student Reviews & Testimonials ── */}
                {previewActiveTab === 'reviews' && (
                  <div className="space-y-5 animate-fadeIn">
                    {/* Overall Rating Banner */}
                    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-orange-100 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="text-4xl font-black text-slate-900 flex items-center gap-1.5">
                          <span>{averageRating}</span>
                          <Star className="w-7 h-7 text-amber-400 fill-amber-400" />
                        </div>
                        <div>
                          <h4 className="text-sm font-black text-slate-900">Overall Student Placement Experience</h4>
                          <p className="text-xs text-slate-500 font-medium mt-0.5">
                            {studentReviews.length ? studentReviews.length + ' student review(s)' : 'No student reviews yet.'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                          {ratings.length} ratings
                        </span>
                      </div>
                    </div>

                    {/* Student Reviews List */}
                    <div className="space-y-3.5">
                      {studentReviews.map((rev) => (
                        <div
                          key={rev.id}
                          className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <h5 className="text-sm font-black text-slate-900">{rev.studentName}</h5>
                                {rev.hiredBadge && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">
                                    Placed
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                                {[rev.role, rev.course, rev.date].filter(Boolean).join(' • ')}
                              </p>
                            </div>

                            <div className="flex items-center gap-0.5 text-amber-400">
                              {[...Array(5)].map((_, i) => (
                                <Star
                                  key={i}
                                  className={`w-3.5 h-3.5 ${i < Math.floor(rev.rating) ? 'fill-amber-400' : 'text-slate-300'}`}
                                />
                              ))}
                            </div>
                          </div>

                          <p className="text-xs text-slate-600 font-medium leading-relaxed">
                            "{rev.review}"
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── MODAL: Apply Now Application Form (Website UI Theme) ── */}
      <AnimatePresence>
        {applyModalJob && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="bg-white rounded-[28px] max-w-2xl w-full shadow-2xl border border-orange-100 my-auto overflow-hidden flex flex-col max-h-[92vh]"
            >
              {/* Header: Application Form (Website Gradient Theme) */}
              <div className="bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 p-5 sm:p-6 text-white flex items-center justify-between shrink-0 shadow-xs">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-xs border border-white/30 flex items-center justify-center text-white shadow-inner shrink-0">
                    <Send className="w-5 h-5 -rotate-12 stroke-[2.5]" />
                  </div>
                  <div>
                    <h3 className="text-lg sm:text-xl font-black tracking-tight leading-tight">Application Form</h3>
                    <p className="text-xs text-orange-100 font-medium mt-0.5">
                      Fill in the details below to apply for <span className="font-bold underline decoration-white/50">{applyModalJob.title}</span> at {applyModalJob.company}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setApplyModalJob(null);
                    resetApplicantForm();
                  }}
                  className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
                  title="Close Form"
                >
                  <X className="w-5 h-5 stroke-[2.5]" />
                </button>
              </div>

              {/* Body: Form Controls */}
              <div className="p-5 sm:p-7 bg-[#f8fafc] overflow-y-auto flex-1">
                <form onSubmit={handleSubmitApplication} noValidate className="space-y-4">
                  
                  {/* Alert: Dynamic Notice (Normal / Error Banner) */}
                  {formSubmitAttempted && Object.keys(applicantErrors).length > 0 ? (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-xs font-bold shadow-2xs"
                    >
                      <div className="w-6 h-6 rounded-lg bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                        <AlertCircle className="w-4 h-4 stroke-[2.5]" />
                      </div>
                      <span>Please correct the highlighted errors before submitting your application.</span>
                    </motion.div>
                  ) : (
                    <div className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-orange-50 border border-orange-200/90 text-orange-900 text-xs font-semibold shadow-2xs">
                      <div className="w-6 h-6 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                        <Info className="w-4 h-4 stroke-[2.5]" />
                      </div>
                      <span>Make sure all information is correct before submitting.</span>
                    </div>
                  )}

                  {/* Row 1: Full Name & Email Address */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Full Name */}
                    <div>
                      <label className="text-xs font-black text-slate-800 flex items-center justify-between mb-1.5">
                        <span className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-orange-500" />
                          <span>Full Name</span>
                          <span className="text-orange-500">*</span>
                        </span>
                      </label>
                      <div className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-3 transition-all shadow-xs ${
                        (applicantTouched.name || formSubmitAttempted) && applicantErrors.name
                          ? 'bg-red-50/20 border border-red-400 focus-within:border-red-500 focus-within:ring-2 focus-within:ring-red-100'
                          : (applicantTouched.name && applicantForm.name && !applicantErrors.name)
                          ? 'bg-emerald-50/15 border border-emerald-300 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100'
                          : 'bg-white border border-slate-200 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100'
                      }`}>
                        <input
                          type="text"
                          placeholder="Vaishnavi Bhosale"
                          value={applicantForm.name}
                          onChange={e => handleApplicantChange('name', e.target.value)}
                          onBlur={() => handleApplicantBlur('name')}
                          className="w-full bg-transparent text-xs font-bold text-slate-800 outline-none placeholder:text-slate-400 placeholder:font-normal"
                        />
                        {(applicantTouched.name || formSubmitAttempted) && applicantErrors.name ? (
                          <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                        ) : applicantTouched.name && applicantForm.name && !applicantErrors.name ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        ) : null}
                      </div>
                      {(applicantTouched.name || formSubmitAttempted) && applicantErrors.name && (
                        <p className="text-[11px] font-bold text-red-500 flex items-center gap-1.5 mt-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{applicantErrors.name}</span>
                        </p>
                      )}
                    </div>

                    {/* Email Address */}
                    <div>
                      <label className="text-xs font-black text-slate-800 flex items-center justify-between mb-1.5">
                        <span className="flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-orange-500" />
                          <span>Email Address</span>
                          <span className="text-orange-500">*</span>
                        </span>
                      </label>
                      <div className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-3 transition-all shadow-xs ${
                        (applicantTouched.email || formSubmitAttempted) && applicantErrors.email
                          ? 'bg-red-50/20 border border-red-400 focus-within:border-red-500 focus-within:ring-2 focus-within:ring-red-100'
                          : (applicantTouched.email && applicantForm.email && !applicantErrors.email)
                          ? 'bg-emerald-50/15 border border-emerald-300 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100'
                          : 'bg-white border border-slate-200 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100'
                      }`}>
                        <input
                          type="email"
                          placeholder="vaishnavi@gmail.com"
                          value={applicantForm.email}
                          onChange={e => handleApplicantChange('email', e.target.value)}
                          onBlur={() => handleApplicantBlur('email')}
                          className="w-full bg-transparent text-xs font-bold text-slate-800 outline-none placeholder:text-slate-400 placeholder:font-normal"
                        />
                        {(applicantTouched.email || formSubmitAttempted) && applicantErrors.email ? (
                          <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                        ) : applicantTouched.email && applicantForm.email && !applicantErrors.email ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        ) : null}
                      </div>
                      {(applicantTouched.email || formSubmitAttempted) && applicantErrors.email && (
                        <p className="text-[11px] font-bold text-red-500 flex items-center gap-1.5 mt-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{applicantErrors.email}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Row 2: Mobile Number & Qualification */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Mobile Number */}
                    <div>
                      <label className="text-xs font-black text-slate-800 flex items-center justify-between mb-1.5">
                        <span className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-orange-500" />
                          <span>Mobile Number</span>
                          <span className="text-orange-500">*</span>
                        </span>
                        <span className="text-[10px] text-slate-400 font-semibold">10 Digits</span>
                      </label>
                      <div className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-3 transition-all shadow-xs ${
                        (applicantTouched.phone || formSubmitAttempted) && applicantErrors.phone
                          ? 'bg-red-50/20 border border-red-400 focus-within:border-red-500 focus-within:ring-2 focus-within:ring-red-100'
                          : (applicantTouched.phone && applicantForm.phone && !applicantErrors.phone)
                          ? 'bg-emerald-50/15 border border-emerald-300 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100'
                          : 'bg-white border border-slate-200 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100'
                      }`}>
                        <input
                          type="tel"
                          placeholder="9876543210"
                          maxLength={10}
                          value={applicantForm.phone}
                          onChange={e => handleApplicantChange('phone', e.target.value)}
                          onBlur={() => handleApplicantBlur('phone')}
                          className="w-full bg-transparent text-xs font-bold text-slate-800 outline-none placeholder:text-slate-400 placeholder:font-normal"
                        />
                        {(applicantTouched.phone || formSubmitAttempted) && applicantErrors.phone ? (
                          <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                        ) : applicantTouched.phone && applicantForm.phone && !applicantErrors.phone ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        ) : null}
                      </div>
                      {(applicantTouched.phone || formSubmitAttempted) && applicantErrors.phone && (
                        <p className="text-[11px] font-bold text-red-500 flex items-center gap-1.5 mt-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{applicantErrors.phone}</span>
                        </p>
                      )}
                    </div>

                    {/* Qualification */}
                    <div>
                      <label className="text-xs font-black text-slate-800 flex items-center gap-1.5 mb-1.5">
                        <GraduationCap className="w-3.5 h-3.5 text-orange-500" />
                        <span>Qualification</span>
                        <span className="text-orange-500">*</span>
                      </label>
                      <div className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-3 transition-all shadow-xs ${
                        (applicantTouched.qualification || formSubmitAttempted) && applicantErrors.qualification
                          ? 'bg-red-50/20 border border-red-400 focus-within:border-red-500 focus-within:ring-2 focus-within:ring-red-100'
                          : 'bg-white border border-slate-200 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100'
                      }`}>
                        <select
                          value={applicantForm.qualification}
                          onChange={e => handleApplicantChange('qualification', e.target.value)}
                          onBlur={() => handleApplicantBlur('qualification')}
                          className="w-full bg-transparent text-xs font-bold text-slate-800 outline-none cursor-pointer"
                        >
                          <option value="BCA">BCA</option>
                          <option value="BCS">BCS</option>
                          <option value="B.Sc">B.Sc</option>
                          <option value="BE">BE</option>
                          <option value="B.Tech">B.Tech</option>
                          <option value="MCA">MCA</option>
                          <option value="M.Sc">M.Sc</option>
                          <option value="MBA">MBA</option>
                          <option value="Any Graduate">Any Graduate</option>
                        </select>
                      </div>
                      {(applicantTouched.qualification || formSubmitAttempted) && applicantErrors.qualification && (
                        <p className="text-[11px] font-bold text-red-500 flex items-center gap-1.5 mt-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{applicantErrors.qualification}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Row 3: Percentage & Experience Level */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Percentage */}
                    <div>
                      <label className="text-xs font-black text-slate-800 flex items-center justify-between mb-1.5">
                        <span className="flex items-center gap-1.5">
                          <Percent className="w-3.5 h-3.5 text-orange-500" />
                          <span>Percentage</span>
                          <span className="text-orange-500">*</span>
                        </span>
                        <span className="text-[10px] text-slate-400 font-semibold">% or CGPA</span>
                      </label>
                      <div className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-3 transition-all shadow-xs ${
                        (applicantTouched.percentage || formSubmitAttempted) && applicantErrors.percentage
                          ? 'bg-red-50/20 border border-red-400 focus-within:border-red-500 focus-within:ring-2 focus-within:ring-red-100'
                          : (applicantTouched.percentage && applicantForm.percentage && !applicantErrors.percentage)
                          ? 'bg-emerald-50/15 border border-emerald-300 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100'
                          : 'bg-white border border-slate-200 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100'
                      }`}>
                        <input
                          type="text"
                          placeholder="72%"
                          value={applicantForm.percentage}
                          onChange={e => handleApplicantChange('percentage', e.target.value)}
                          onBlur={() => handleApplicantBlur('percentage')}
                          className="w-full bg-transparent text-xs font-bold text-slate-800 outline-none placeholder:text-slate-400 placeholder:font-normal"
                        />
                        {(applicantTouched.percentage || formSubmitAttempted) && applicantErrors.percentage ? (
                          <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                        ) : applicantTouched.percentage && applicantForm.percentage && !applicantErrors.percentage ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        ) : null}
                      </div>
                      {(applicantTouched.percentage || formSubmitAttempted) && applicantErrors.percentage && (
                        <p className="text-[11px] font-bold text-red-500 flex items-center gap-1.5 mt-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{applicantErrors.percentage}</span>
                        </p>
                      )}
                    </div>

                    {/* Experience Level */}
                    <div>
                      <label className="text-xs font-black text-slate-800 flex items-center gap-1.5 mb-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-orange-500" />
                        <span>Experience Level</span>
                        <span className="text-orange-500">*</span>
                      </label>
                      <div className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-3 transition-all shadow-xs ${
                        (applicantTouched.experience || formSubmitAttempted) && applicantErrors.experience
                          ? 'bg-red-50/20 border border-red-400 focus-within:border-red-500 focus-within:ring-2 focus-within:ring-red-100'
                          : 'bg-white border border-slate-200 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100'
                      }`}>
                        <select
                          value={applicantForm.experience}
                          onChange={e => handleApplicantChange('experience', e.target.value)}
                          onBlur={() => handleApplicantBlur('experience')}
                          className="w-full bg-transparent text-xs font-bold text-slate-800 outline-none cursor-pointer"
                        >
                          <option value="Fresher">Fresher</option>
                          <option value="0 - 1 Years">0 - 1 Years</option>
                          <option value="1 - 3 Years">1 - 3 Years</option>
                          <option value="3+ Years">3+ Years</option>
                        </select>
                      </div>
                      {(applicantTouched.experience || formSubmitAttempted) && applicantErrors.experience && (
                        <p className="text-[11px] font-bold text-red-500 flex items-center gap-1.5 mt-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{applicantErrors.experience}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Row 4: Upload Resume */}
                  <div>
                    <label className="text-xs font-black text-slate-800 flex items-center justify-between mb-1.5">
                      <span className="flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-orange-500" />
                        <span>Upload Resume</span>
                        <span className="text-orange-500">*</span>
                      </span>
                      <span className="text-[10px] text-slate-400 font-semibold">PDF, DOC, DOCX (Max 5MB)</span>
                    </label>

                    <div
                      onDragOver={handleResumeDragOver}
                      onDragLeave={handleResumeDragLeave}
                      onDrop={handleResumeDrop}
                      onClick={() => resumeInputRef.current?.click()}
                      className={`relative flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-3xl cursor-pointer transition-all shadow-xs group ${
                        isResumeDragging
                          ? 'border-orange-500 bg-orange-100/50 scale-[1.01]'
                          : (applicantTouched.resume || formSubmitAttempted) && applicantErrors.resume
                          ? 'border-red-400 bg-red-50/20 hover:border-red-500'
                          : (applicantForm.resumeName || applicantForm.resumeFile)
                          ? 'border-emerald-400 bg-emerald-50/20 hover:border-emerald-500'
                          : 'border-orange-200 hover:border-orange-400 bg-white hover:bg-orange-50/30'
                      }`}
                    >
                      <input
                        ref={resumeInputRef}
                        type="file"
                        accept=".pdf,.doc,.docx"
                        onChange={handleResumeFileChange}
                        className="hidden"
                      />
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all shadow-inner mb-2.5 ${
                        (applicantTouched.resume || formSubmitAttempted) && applicantErrors.resume
                          ? 'bg-red-100 text-red-500'
                          : (applicantForm.resumeName || applicantForm.resumeFile)
                          ? 'bg-emerald-100 text-emerald-600'
                          : 'bg-orange-100/70 group-hover:bg-orange-500 text-orange-600 group-hover:text-white'
                      }`}>
                        {applicantForm.resumeName ? (
                          <CheckCircle2 className="w-6 h-6 stroke-[2.2]" />
                        ) : (
                          <CloudUpload className="w-6 h-6 stroke-[2.2]" />
                        )}
                      </div>

                      {applicantForm.resumeName ? (
                        <div className="text-center space-y-1.5">
                          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold shadow-2xs">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="max-w-[200px] sm:max-w-xs truncate">{applicantForm.resumeName}</span>
                            {applicantForm.resumeFile?.size && (
                              <span className="text-[10px] text-emerald-600 font-semibold bg-emerald-100/70 px-1.5 py-0.5 rounded-full">
                                {(applicantForm.resumeFile.size / (1024 * 1024)).toFixed(2)} MB
                              </span>
                            )}
                          </div>
                          <div className="flex items-center justify-center gap-3 text-[11px] font-bold">
                            <span className="text-orange-600 underline hover:text-orange-700">Change resume</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveResume();
                              }}
                              className="text-red-500 hover:text-red-700 underline flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center">
                          <p className="text-xs font-bold text-slate-700">
                            Drag & Drop your resume here or <span className="text-orange-600 underline font-black">Browse Files</span>
                          </p>
                          <p className="text-[11px] text-slate-400 font-medium mt-1">
                            Supported formats: PDF, DOC, DOCX (Max 5MB)
                          </p>
                        </div>
                      )}
                    </div>
                    {(applicantTouched.resume || formSubmitAttempted) && applicantErrors.resume && (
                      <p className="text-[11px] font-bold text-red-500 flex items-center gap-1.5 mt-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{applicantErrors.resume}</span>
                      </p>
                    )}
                  </div>

                  {/* Terms & Conditions Checkbox */}
                  <div className="pt-1">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        id="terms-agree"
                        checked={applicantForm.agreedToTerms}
                        onChange={e => handleApplicantChange('agreedToTerms', e.target.checked)}
                        onBlur={() => handleApplicantBlur('agreedToTerms')}
                        className={`w-4 h-4 rounded text-orange-600 focus:ring-orange-500 border-slate-300 accent-orange-500 cursor-pointer ${
                          (applicantTouched.agreedToTerms || formSubmitAttempted) && applicantErrors.agreedToTerms
                            ? 'ring-2 ring-red-400 border-red-400'
                            : ''
                        }`}
                      />
                      <label htmlFor="terms-agree" className="text-xs font-semibold text-slate-700 cursor-pointer select-none">
                        I agree to the <span className="text-orange-600 underline font-bold">terms and conditions</span> of this job application.
                      </label>
                    </div>
                    {(applicantTouched.agreedToTerms || formSubmitAttempted) && applicantErrors.agreedToTerms && (
                      <p className="text-[11px] font-bold text-red-500 flex items-center gap-1.5 mt-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{applicantErrors.agreedToTerms}</span>
                      </p>
                    )}
                  </div>

                  {/* Submit Button */}
                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isSubmittingApplication}
                      className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 hover:from-orange-600 hover:to-amber-600 active:scale-98 disabled:opacity-70 disabled:cursor-not-allowed text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 transition-all cursor-pointer"
                    >
                      {isSubmittingApplication ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Submitting Application...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4 -rotate-12 stroke-[2.5]" />
                          <span>Submit Application</span>
                          <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                        </>
                      )}
                    </button>
                  </div>

                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── MODAL 2: View All Registered Companies Directory ── */}
      <AnimatePresence>
        {isAllCompaniesModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-2xl p-6 sm:p-7 max-w-2xl w-full shadow-2xl border border-slate-100 space-y-5 max-h-[85vh] flex flex-col"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center font-bold">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900">Registered Partner Companies</h3>
                    <p className="text-xs text-slate-400 font-medium">Hiring organizations registered in Bharatam Admin Network</p>
                  </div>
                </div>

                <button
                  onClick={() => setIsAllCompaniesModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="overflow-y-auto space-y-3 flex-1 pr-1">
                {allRegisteredCompanies.map((co, idx) => {
                  const isCurrent = co.id === companyData.id || (co.name && co.name.toLowerCase() === companyData.name.toLowerCase());
                  return (
                    <div
                      key={co.id || idx}
                      className={`p-4 rounded-xl border flex items-center justify-between gap-4 transition-all ${
                        isCurrent ? 'bg-orange-50/60 border-orange-200' : 'bg-slate-50 border-slate-200/80 hover:bg-white hover:border-orange-200'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center font-black text-xs text-orange-600 shadow-2xs shrink-0">
                          {co.logoUrl ? (
                            <img src={co.logoUrl} alt={co.name} className="max-w-full max-h-full object-contain p-1" />
                          ) : (
                            <span>{getInitials(co.name)}</span>
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="text-xs font-bold text-slate-900">{co.name}</h4>
                            {isCurrent && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-500 text-white">Your Company</span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 font-medium">{co.industry || 'Corporate'} • {co.location || 'Maharashtra'}</p>
                        </div>
                      </div>

                      {co.website && (
                        <a
                          href={co.website.startsWith('http') ? co.website : `https://${co.website}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:text-orange-600 hover:border-orange-300 text-xs font-bold flex items-center gap-1 transition-colors shrink-0"
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Visit Site</span>
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsAllCompaniesModalOpen(false)}
                  className="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── MODAL 3: Post New Job Opening Modal ── */}
      <AnimatePresence>
        {isPostJobOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-2xl p-6 sm:p-7 max-w-lg w-full shadow-2xl border border-slate-100 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center font-bold">
                    <Plus className="w-5 h-5 stroke-[2.5]" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900">Post New Job Opening</h3>
                    <p className="text-xs text-slate-400 font-medium">Create a new vacancy for {companyData.name}</p>
                  </div>
                </div>

                <button
                  onClick={() => setIsPostJobOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateNewJob} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Job Role / Position Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Software Developer, Frontend Engineer, React Specialist"
                    value={newJobForm.title}
                    onChange={e => setNewJobForm(p => ({ ...p, title: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Required Skills (comma separated) *</label>
                  <input
                    type="text"
                    placeholder="e.g. React, JavaScript, Node.js, CSS"
                    value={newJobForm.skills}
                    onChange={e => setNewJobForm(p => ({ ...p, skills: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-500 font-medium"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Salary Package</label>
                    <input
                      type="text"
                      placeholder="e.g. 3.5 - 5.5 LPA"
                      value={newJobForm.salary}
                      onChange={e => setNewJobForm(p => ({ ...p, salary: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-500 font-medium"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Job Type</label>
                    <select
                      value={newJobForm.jobType}
                      onChange={e => setNewJobForm(p => ({ ...p, jobType: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-500 font-medium bg-white"
                    >
                      <option value="Full Time">Full Time</option>
                      <option value="Part Time">Part Time</option>
                      <option value="Internship">Internship</option>
                      <option value="Contract">Contract</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Experience Level</label>
                    <select
                      value={newJobForm.experience}
                      onChange={e => setNewJobForm(p => ({ ...p, experience: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-500 font-medium bg-white"
                    >
                      <option value="Fresher">Fresher</option>
                      <option value="Student">Student</option>
                      <option value="1-3 Years">1 - 3 Years</option>
                      <option value="Experienced">Experienced</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Last Date to Apply</label>
                    <input
                      type="text"
                      placeholder="e.g. 30 Dec 2026"
                      value={newJobForm.deadline}
                      onChange={e => setNewJobForm(p => ({ ...p, deadline: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-500 font-medium"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setIsPostJobOpen(false)}
                    className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 font-bold text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold text-xs shadow-sm shadow-orange-500/20 cursor-pointer"
                  >
                    Publish Opening
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── MODAL 4: Professional Student Resume & Profile Modal ── */}
      <AnimatePresence>
        {previewResumeStudent && (() => {
          const resumeFileName = typeof previewResumeStudent.resume === 'string'
            ? previewResumeStudent.resume
            : (previewResumeStudent.resume?.fileName || `${previewResumeStudent.studentName ? previewResumeStudent.studentName.replace(/\s+/g, '_') : 'Candidate'}_Resume.pdf`);

          const studentCourses = getStudentCompletedCourses(previewResumeStudent);
          const skills = previewResumeStudent.skills;
          const studentSkills = (Array.isArray(skills) ? skills : String(skills ?? '').split(','))
            .filter(skill => typeof skill === 'string' && skill.trim());

          const handleDownloadResume = () => {
            const content = `=====================================================
BHARATAM LEARNING PLATFORM - STUDENT RESUME
=====================================================

CANDIDATE NAME: ${previewResumeStudent.studentName}
STUDENT ID:     ${previewResumeStudent.studentId}
APPLIED FOR:    ${previewResumeStudent.jobTitle || 'Not provided'} (${companyData.name})
EMAIL:          ${previewResumeStudent.email}
PHONE:          ${previewResumeStudent.phone}
APPLICATION:    Submitted on ${previewResumeStudent.submittedOn || 'Not provided'}

-----------------------------------------------------
1. ACADEMIC QUALIFICATIONS
-----------------------------------------------------
• Degree:       ${previewResumeStudent.qualification}
• Percentage:   ${previewResumeStudent.percentage}
• Experience:   ${previewResumeStudent.experience || 'Not provided'}

-----------------------------------------------------
2. COMPLETED COURSES & CERTIFICATIONS
-----------------------------------------------------
${studentCourses.map((crs, i) => `${i + 1}. ${typeof crs === 'string' ? crs : crs.title}
   - Domain: ${crs.category || 'Not provided'}
   - Score: ${crs.score ?? 'Not provided'}
   - Completion Date: ${crs.completedDate || 'Not provided'}
   - Certificate Verification ID: ${crs.certificateId || 'Not provided'}`).join('\n\n') || 'No completed courses listed.'}

-----------------------------------------------------
3. TECHNICAL SKILLS & COMPETENCIES
-----------------------------------------------------
• ${studentSkills.join(', ') || 'Not provided'}

-----------------------------------------------------
4. RECRUITER ASSESSMENT & REVIEW
-----------------------------------------------------
• Rating:       ${previewResumeStudent.rating ?? '—'} / 5
• Review Notes: ${previewResumeStudent.reviewNotes || 'No assessment recorded.'}
• Current Stage:${candidateStatuses[previewResumeStudent.id] || previewResumeStudent.status || 'Under Review'}
=====================================================`;

            const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = resumeFileName.replace(/\.pdf$/i, '.txt');
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            alert(`Resume downloaded successfully: ${resumeFileName}`);
          };

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs overflow-y-auto">
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 15 }}
                className="bg-white rounded-[24px] max-w-2xl w-full shadow-2xl border border-slate-100 my-auto overflow-hidden flex flex-col max-h-[92vh]"
              >
                {/* Header Bar */}
                <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white p-5 sm:p-6 flex items-center justify-between shrink-0 shadow-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-white font-black text-sm flex items-center justify-center shadow-md">
                      PDF
                    </div>
                    <div>
                      <h4 className="text-base sm:text-lg font-black tracking-tight">{resumeFileName}</h4>
                      <p className="text-xs text-orange-200 font-medium">
                        Student Profile & Curriculum Vitae • {previewResumeStudent.studentName}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setPreviewResumeStudent(null)}
                    className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
                    title="Close"
                  >
                    <X className="w-5 h-5 stroke-[2.5]" />
                  </button>
                </div>

                {/* Printable CV Document Body */}
                <div className="p-6 sm:p-8 bg-[#fcfcfc] overflow-y-auto flex-1 space-y-6 text-slate-800">
                  {/* Candidate Name & Title Banner */}
                  <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white font-black text-2xl flex items-center justify-center shadow-md shrink-0">
                        {previewResumeStudent.studentName ? previewResumeStudent.studentName.charAt(0) : 'S'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-xl font-black text-slate-900">{previewResumeStudent.studentName}</h3>
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            {previewResumeStudent.verified || previewResumeStudent.status === 'Verified' ? 'Verified Candidate' : 'Applicant'}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-orange-600 mt-0.5">
                          {previewResumeStudent.jobTitle || 'Not provided'} • ID: {previewResumeStudent.studentId}
                        </p>
                        <p className="text-xs text-slate-500 font-medium mt-1 flex items-center gap-3 flex-wrap">
                          <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5 text-slate-400" />{previewResumeStudent.email}</span>
                          <span>•</span>
                          <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-slate-400" />{previewResumeStudent.phone}</span>
                          <span>•</span>
                          <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-slate-400" />{companyData.location || 'Maharashtra, India'}</span>
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Section 1: Professional Summary */}
                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-2">
                    <h5 className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-orange-500" />
                      <span>Professional Summary</span>
                    </h5>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                      {previewResumeStudent.summary || previewResumeStudent.professionalSummary || 'No summary provided.'}
                    </p>
                  </div>

                  {/* Section 2: Academic Background */}
                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-3">
                    <h5 className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <GraduationCap className="w-3.5 h-3.5 text-orange-500" />
                      <span>Academic Background</span>
                    </h5>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Degree / Course</span>
                        <span className="text-sm font-black text-slate-900 mt-0.5 block">{previewResumeStudent.qualification}</span>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Academic Score</span>
                        <span className="text-sm font-black text-emerald-600 mt-0.5 block">{previewResumeStudent.percentage} Marks</span>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Experience</span>
                        <span className="text-sm font-black text-slate-900 mt-0.5 block">{previewResumeStudent.experience || 'Not provided'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Section 3: Completed Courses & Certifications */}
                  <div className="bg-white p-5 rounded-2xl border border-orange-100 shadow-2xs space-y-3.5">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h5 className="text-xs font-black text-orange-600 uppercase tracking-wider flex items-center gap-1.5">
                        <Award className="w-4 h-4 text-orange-500" />
                        <span>Completed Courses & Certifications</span>
                      </h5>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">
                        {studentCourses.length} Courses Completed
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {studentCourses.map((crs, idx) => (
                        <div key={idx} className="p-3.5 rounded-xl bg-orange-50/60 border border-orange-100/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 shadow-2xs">
                              {idx + 1}
                            </div>
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="text-sm font-black text-slate-900">{typeof crs === 'string' ? crs : crs.title}</p>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-white text-emerald-700 border border-emerald-200">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  {crs.status || 'Completed'}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500 font-medium mt-0.5 flex items-center gap-3 flex-wrap">
                                <span>Domain: <strong className="text-slate-700">{crs.category || 'Not provided'}</strong></span>
                                {crs.completedDate && (
                                  <>
                                    <span>•</span>
                                    <span>Completed: <strong className="text-slate-700">{crs.completedDate}</strong></span>
                                  </>
                                )}
                                {crs.certificateId && (
                                  <>
                                    <span>•</span>
                                    <span>Certificate ID: <strong className="text-slate-700 font-mono">{crs.certificateId}</strong></span>
                                  </>
                                )}
                              </p>
                            </div>
                          </div>
                          <div className="text-left sm:text-right shrink-0 pl-11 sm:pl-0">
                            <span className="text-[10px] font-bold text-slate-400 uppercase block">Assessment Score</span>
                            <span className="text-base font-black text-orange-600 leading-none">{crs.score ?? 'Not provided'}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Section 4: Technical Skills */}
                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-3">
                    <h5 className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-orange-500" />
                      <span>Technical Skills & Tools</span>
                    </h5>
                    <div className="flex flex-wrap gap-2">
                      {studentSkills.length === 0 && <span className="text-xs text-slate-500">No skills listed.</span>}
                      {studentSkills.map((skill, idx) => (
                        <span key={idx} className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Section 5: Recruiter Review & Screening Notes */}
                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-black">
                      <span className="text-slate-700 flex items-center gap-1.5">
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                        <span>Recruiter Assessment & Performance Score:</span>
                      </span>
                      <span className="text-amber-600 font-black">{previewResumeStudent.rating ?? '—'} / 5.0 Rating</span>
                    </div>
                    <p className="text-xs text-slate-600 font-medium leading-relaxed italic bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                      "{previewResumeStudent.reviewNotes || 'No assessment recorded.'}"
                    </p>
                  </div>
                </div>

                {/* Footer Action Buttons */}
                <div className="p-4 sm:p-5 bg-white border-t border-slate-100 flex items-center justify-between gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewResumeStudent(null)}
                    className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 font-bold text-xs text-slate-700 transition-colors cursor-pointer"
                  >
                    Close Preview
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadResume}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-xs flex items-center justify-center gap-2 shadow-sm shadow-orange-500/25 active:scale-95 transition-all cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Resume (PDF / TXT)</span>
                  </button>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

    </div>
  );
}
