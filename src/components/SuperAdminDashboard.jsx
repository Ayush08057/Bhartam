import { Fragment, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  CheckSquare,
  Settings,
  Award,
  LogOut,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
  Search,
  CheckCircle,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  BookOpen,
  Video,
  FileText,
  ArrowRight,
  Plus,
  PlusCircle,
  Upload,
  ArrowLeft,
  Percent,
  ShieldAlert,
  Bell,
  Shield,
  CloudUpload,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Megaphone,
  Tags,
  Trash2,
  Wallet,
  ArrowDownLeft,
  CreditCard,
  DollarSign,
  BadgeCheck,
  Ban,
  Database,
  MessageSquare,
  Inbox,
  AlertCircle,
  Printer,
  X,
  Radio,
  SlidersHorizontal,
  MoreVertical,
  Calendar,
  Sparkles,
  ExternalLink,
  Info,
  Briefcase,
  Globe,
  BarChart2,
  Tag,
  Zap,
  Check,
  Type,
  AlignLeft,
  Hash,
  Lock,
  Link2,
  Rocket,
  Copy,
  Star,
  Share2,
  Gift,
  Pencil,
  User,
  GraduationCap,
  Mail,
  Phone,
  Send,
  Download,
  Save,
  Building2,
  Key,
  MapPin,
  RotateCcw,
  IndianRupee
} from 'lucide-react';
import { db } from '../firebase';
import { collection, doc, updateDoc, onSnapshot, addDoc, setDoc, deleteDoc, getDocs, getDoc, serverTimestamp } from 'firebase/firestore';
import { uploadToBunny, uploadToBunnyStream, normalizeBunnyUrl, resolveBunnyVideoUrl } from '../utils/bunny';
import { createBackup, restoreBackup } from '../utils/backupRestore';
import { weeklySeries, webinarAttendees, capacityLabel } from '../utils/displayData';
import { courseUpdates } from '../utils/collectionReads';

export default function SuperAdminDashboard({ user, onLogout }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [approvalTab, setApprovalTab] = useState('all'); // all, pending, approved_courses
  const [peopleTab, setPeopleTab] = useState('students'); // 'all' | 'students' | 'trainers'
  const [peopleStatusFilter, setPeopleStatusFilter] = useState('all'); // 'all' | 'active'
  const [reviewRatingFilter, setReviewRatingFilter] = useState('all'); // 'all' | 'top' | 'low'
  const [txCardFilter, setTxCardFilter] = useState('all'); // 'all' | 'top_revenue' | 'above_avg'
  const [withdrawalStatusFilter, setWithdrawalStatusFilter] = useState('all'); // 'all' | 'pending' | 'approved'
  const [walletCardFilter, setWalletCardFilter] = useState('all'); // 'all' | 'earnings' | 'withdrawn' | 'available'
  const [selectedInspectUser, setSelectedInspectUser] = useState(null);
  const [inspectActiveTab, setInspectActiveTab] = useState('courses'); // 'courses' | 'finance' | 'activity'
  const [transactionSubTab, setTransactionSubTab] = useState('transactions'); // transactions, withdrawals, trainer_wallet
  const [transactionMenuOpen, setTransactionMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCourseId, setExpandedCourseId] = useState(null);
  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [materialFilter, setMaterialFilter] = useState('all');
  const [coursePage, setCoursePage] = useState(1);
  const [isManageAdsOpen, setIsManageAdsOpen] = useState(false);
  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
  const [isAdFormOpen, setIsAdFormOpen] = useState(false);
  // Approve Payout Modal
  const [approvePayoutModal, setApprovePayoutModal] = useState(null); // null | { withdrawal doc }
  const [approvePayoutForm, setApprovePayoutForm] = useState({ payAmount: '', utrId: '', proofFile: null, proofPreview: '', proofUrl: '' });
  const [isSubmittingApproval, setIsSubmittingApproval] = useState(false);
  const [isUploadingAd, setIsUploadingAd] = useState(false);
  const [replacingAdId, setReplacingAdId] = useState(null);
  const [brokenAdIds, setBrokenAdIds] = useState({});
  const [advertisements, setAdvertisements] = useState([]);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoriesList, setCategoriesList] = useState([]);
  const [categorySearch, setCategorySearch] = useState('');
  const [tagsList, setTagsList] = useState([]);
  const [newTagName, setNewTagName] = useState('');
  const [tagSearch, setTagSearch] = useState('');
  const [categoryActiveTab, setCategoryActiveTab] = useState('categories'); // 'categories' | 'tags'
  const [policies, setPolicies] = useState({ terms: '', privacy: '', trainerGuidelines: '' });
  const [isPoliciesModalOpen, setIsPoliciesModalOpen] = useState(false);
  const [policiesInput, setPoliciesInput] = useState({ terms: '', privacy: '', trainerGuidelines: '' });
  const [isSavingPolicies, setIsSavingPolicies] = useState(false);
  const [newAdForm, setNewAdForm] = useState({ title: '', imageUrl: '', linkUrl: '' });
  const [withdrawalsList, setWithdrawalsList] = useState([]);
  const [trainerWalletsList, setTrainerWalletsList] = useState([]);
  const [reviewsList, setReviewsList] = useState([]);
  const [reviewSearchQuery, setReviewSearchQuery] = useState('');

  // Webinars state matching user mobile screenshot
  const defaultWebinarBanner = 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=1200&auto=format&fit=crop';
  const [webinarsList, setWebinarsList] = useState([]);
  const [isAddWebinarOpen, setIsAddWebinarOpen] = useState(false);
  const [webinarStatusFilter, setWebinarStatusFilter] = useState('all'); // 'all', 'live', 'upcoming', 'ended'
  const [webinarCreatorFilter, setWebinarCreatorFilter] = useState('all'); // 'all', 'admin', 'trainer'
  const [webinarSearchQuery, setWebinarSearchQuery] = useState('');
  const [activeWebinarMenuId, setActiveWebinarMenuId] = useState(null);
  const [viewRegistrationsWebinarSnapshot, setViewRegistrationsWebinar] = useState(null);
  const viewRegistrationsWebinar = viewRegistrationsWebinarSnapshot && (webinarsList.find(w => w.id === viewRegistrationsWebinarSnapshot.id) ?? viewRegistrationsWebinarSnapshot);
  const [viewAnalyticsWebinarSnapshot, setViewAnalyticsWebinar] = useState(null);
  const viewAnalyticsWebinar = viewAnalyticsWebinarSnapshot && (webinarsList.find(w => w.id === viewAnalyticsWebinarSnapshot.id) ?? viewAnalyticsWebinarSnapshot);
  const [selectedWebinarDetailSnapshot, setSelectedWebinarDetail] = useState(null);
  const selectedWebinarDetail = selectedWebinarDetailSnapshot && (webinarsList.find(w => w.id === selectedWebinarDetailSnapshot.id) ?? selectedWebinarDetailSnapshot);
  const [webinarDetailTab, setWebinarDetailTab] = useState('Overview'); // 'Overview', 'Agenda', 'Access', 'Stats'
  const [isWebinarStarred, setIsWebinarStarred] = useState(false);
  const [webinarStep, setWebinarStep] = useState(1);
  const [newWebinar, setNewWebinar] = useState({
    title: '',
    subtitle: '',
    description: '',
    speakerName: 'Admin Host',
    speakerRole: 'Lead Instructor',
    language: 'English',
    difficulty: 'Intermediate',
    isFree: true,
    price: 0,
    totalSeats: 300,
    enrolledSeats: 0,
    launchDate: 'Thursday, 05 November 2026',
    startTime: '3:43 PM',
    endTime: '5:43 PM',
    streamService: 'In-App Stream (Bunny.net)',
    joinUrl: '',
    meetingId: '',
    passcode: '',
    enableRecording: true,
    autoSeatConfirm: true,
    creatorType: 'Admin Team',
    duration: '2.0 Hours',
    status: 'LIVE',
    hostConsoleUrl: '',
    bannerUrl: ''
  });

  // Date Picker and Clock Dial State for Webinar Form
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [calendarViewDate, setCalendarViewDate] = useState(new Date(2026, 10, 5));

  const [isClockOpen, setIsClockOpen] = useState(false);
  const [clockTarget, setClockTarget] = useState('startTime'); // 'startTime' or 'endTime'
  const [clockHour, setClockHour] = useState(3);
  const [clockMinute, setClockMinute] = useState(43);
  const [clockPeriod, setClockPeriod] = useState('PM');
  const [clockMode, setClockMode] = useState('hour'); // 'hour' or 'minute'

  // Subscriptions state
  const [subscriptionsList, setSubscriptionsList] = useState([]);
  const [subscriptionSubTab, setSubscriptionSubTab] = useState('plans'); // 'plans' or 'memberships'
  const [isAddSubscriptionOpen, setIsAddSubscriptionOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [activePlanMenuId, setActivePlanMenuId] = useState(null);
  const [previewPlan, setPreviewPlan] = useState(null);

  // Active Memberships state
  const [membershipSearch, setMembershipSearch] = useState('');
  const [membershipStatusFilter, setMembershipStatusFilter] = useState('All'); // 'All', 'Active', 'Expired', 'Trial', 'Suspended'
  const [isMembershipFilterOpen, setIsMembershipFilterOpen] = useState(false);
  const [activeMemberMenuId, setActiveMemberMenuId] = useState(null);
  const [isGiftMembershipOpen, setIsGiftMembershipOpen] = useState(false);
  const [giftData, setGiftData] = useState({ trainerId: '', trainerName: '', planName: 'Gift Membership', validityDays: 30 });
  const [membershipsList, setMembershipsList] = useState([]);

  const [newSubscription, setNewSubscription] = useState({
    name: '',
    description: '',
    status: 'Active',
    validityDays: 30,
    commission: 20.0,
    courseLimit: 10,
    webinarLimit: 5,
    price: 299,
    ribbonTag: ''
  });

  // Helper to map job application submissions to career guidance student cards
  const mapJobApplicationToCareerStudent = (appl) => ({
    id: appl.id,
    studentId: appl.studentId || `std_${(appl.id || '').slice(-5)}`,
    studentName: appl.studentName || 'Student Applicant',
    initial: (appl.studentName || 'S').charAt(0).toUpperCase(),
    email: appl.email || '',
    phone: appl.phone || '',
    verified: appl.status === 'Verified',
    status: appl.status === 'Under Review' ? 'Pending' : (appl.status || 'Pending'),
    submittedOn: appl.submittedOn || new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
    appliedCompany: appl.companyName || 'Corporate Partner',
    appliedJobTitle: appl.jobTitle || 'Job Opening',
    qualification: appl.qualification || 'Graduate',
    percentage: appl.percentage || '',
    experience: appl.experience || 'Fresher',
    completedCourse: {
      id: appl.companyId || 'comp-ref',
      title: `${appl.jobTitle || 'Job Opening'} — ${appl.companyName || 'Corporate Partner'}`,
      category: `Qualification: ${appl.qualification || 'BCA'} ${appl.percentage ? '(' + appl.percentage + '%)' : ''}`,
      trainer: `Experience: ${appl.experience || 'Fresher'}`,
      duration: `Company: ${appl.companyName || 'Partner'}`,
      description: `Student applied for ${appl.jobTitle || 'Position'} at ${appl.companyName || 'Partner'}. Qualification: ${appl.qualification || 'Graduate'}, Percentage: ${appl.percentage || 'N/A'}, Experience: ${appl.experience || 'Fresher'}.`,
      status: 'APPLIED'
    },
    resume: {
      fileName: appl.resume || 'Resume_Attached.pdf',
      fileUrl: appl.resumeUrl || '#',
      status: appl.status === 'Verified' ? 'Verified' : 'Pending'
    },
    notepadUpdates: appl.notepadUpdates || [],
    emailHistory: appl.emailHistory || []
  });

  // Career Guidance & Student Placement state (matches mobile app screenshot)
  const [careerStudentsList, setCareerStudentsList] = useState(() => {

    try {
      const raw = localStorage.getItem('bharatam_job_applications');
      if (raw) {
        const stored = JSON.parse(raw);
        if (Array.isArray(stored) && stored.length > 0) {
          const mapped = stored.map(mapJobApplicationToCareerStudent);
          return mapped;
        }
      }
    } catch (e) {
      console.warn("Could not parse bharatam_job_applications", e);
    }
    return [];
  });
  const [selectedCareerStudentId, setSelectedCareerStudentId] = useState(null);
  const [careerNotepadInput, setCareerNotepadInput] = useState('');
  const [careerFilterTab, setCareerFilterTab] = useState('All');
  const [isSendCareerEmailOpen, setIsSendCareerEmailOpen] = useState(false);
  const [careerEmailForm, setCareerEmailForm] = useState({
    subject: 'Career Guidance & Placement Opportunity',
    body: 'Dear Learner,\n\nWe are pleased to inform you that following the completion of your course, your resume has been reviewed and shortlisted for upcoming placement drives.\n\nBest regards,\nBharatam Placement Cell'
  });

  // Career Guidance state (Mentorship & Resources)
  const [careerGuidanceList, setCareerGuidanceList] = useState([]);
  const [isAddGuidanceOpen, setIsAddGuidanceOpen] = useState(false);
  const [newGuidance, setNewGuidance] = useState({ title: '', mentor: '', category: 'Interview Prep', link: '', description: '', status: 'Active' });

  // ── Career Guidance Hiring Partner Companies State ──
  const defaultPartnerCompanies = [
    {
      id: 'comp-1',
      name: 'HDFC Bank',
      industry: 'Banking',
      email: 'recruiter@hdfcbank.com',
      password: 'Hdfc@2026',
      location: 'Mumbai, Maharashtra',
      contactPerson: 'Suresh Patil (Head of Talent Acquisition)',
      phone: '9876543210',
      targetCourse: 'banking course',
      description: 'Leading private sector bank hiring for Probationary Officers and Customer Service roles.',
      candidatesCount: 2,
      status: 'Active'
    },
    {
      id: 'comp-2',
      name: 'Bajaj Finance Ltd',
      industry: 'Finance',
      email: 'hiring@bajajfinance.in',
      password: 'Bajaj@2026',
      location: 'Pune, Maharashtra',
      contactPerson: 'Neha Sharma (Senior Recruiter)',
      phone: '9822012345',
      targetCourse: 'banking course',
      description: 'Non-banking financial company hiring credit analysts and branch relationship managers.',
      candidatesCount: 2,
      status: 'Active'
    },
    {
      id: 'comp-3',
      name: 'Tata Consultancy Services (TCS)',
      industry: 'IT',
      email: 'campus@tcs.com',
      password: 'Tcs@2026',
      location: 'Pune / Mumbai',
      contactPerson: 'Rajesh Mehta (Campus Hiring Lead)',
      phone: '9811122233',
      targetCourse: 'IT & Software Development',
      description: 'Global IT service provider hiring web development and software engineering freshers.',
      candidatesCount: 1,
      status: 'Active'
    }
  ];

  const [careerSubTab, setCareerSubTab] = useState('students'); // 'students' | 'companies'
  const [companyFilterIndustry, setCompanyFilterIndustry] = useState('All');
  const [companiesList, setCompaniesList] = useState(() => {
    try {
      const raw = localStorage.getItem('bharatam_recruiter_companies');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn("Error parsing bharatam_recruiter_companies", e);
    }
    return defaultPartnerCompanies;
  });

  const [isAddCompanyOpen, setIsAddCompanyOpen] = useState(false);
  const [editingCompanyId, setEditingCompanyId] = useState(null);
  const [showCompanyPasswordMap, setShowCompanyPasswordMap] = useState({});
  const [companyCopiedId, setCompanyCopiedId] = useState(null);

  const initialCompanyFormData = {
    name: '',
    logoUrl: '',
    email: '',
    password: '',
    website: '',
    location: '',
    description: '',
    tagline: 'Innovating Tomorrow, Together...',
    industry: 'IT / Software',
    phone: '',
    contactPerson: '',
    targetCourse: 'banking course',
    jobPositions: '',
    requiredSkills: '',
    salaryPackage: '',
    jobType: 'Full Time',
    experienceRequired: 'Fresher / Experienced',
    eligibility: 'BCA, BCS, B.Sc, BE, B.Tech',
    minPercentage: '60%',
    lastDateToApply: '',
    responsibilities: 'Develop, test, and deploy robust and maintainable frontend and backend code.\nCollaborate with product designers and engineering teams in fast-paced sprints.\nTroubleshoot and resolve software issues, optimizing for performance and scalability.\nParticipate actively in architectural reviews, system design, and quality assurance.',
    benefits: 'Competitive Salary\nHealth Insurance\nLearning & Growth Opportunities\nFlexible Work Culture',
    customFields: [],
    status: 'Active'
  };
  const [companyFormData, setCompanyFormData] = useState(initialCompanyFormData);

  // Sync companies to localStorage whenever they change
  useEffect(() => {
    try {
      localStorage.setItem('bharatam_recruiter_companies', JSON.stringify(companiesList));
    } catch (e) {
      console.warn("Error writing bharatam_recruiter_companies", e);
    }
  }, [companiesList]);

  // Check if user is super admin
  const isSuperAdmin = user?.role === 'superadmin' || user?.role === 'super_admin' || user?.isSuperAdmin === true;

  const getJoinDate = (createdAt) => {
    if (!createdAt) return '—';
    try {
      const d = createdAt.seconds ? new Date(createdAt.seconds * 1000) : new Date(createdAt);
      return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch { return '—'; }
  };

  const [coursesList, setCoursesList] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [learnersList, setLearnersList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [purchasesList, setPurchasesList] = useState([]);
  const [payoutsList, setPayoutsList] = useState([]);

  const getPurchaseAmount = (purchase) => {
    if (!purchase) return 0;
    return Number(
      purchase.amount ??
      purchase.price ??
      purchase.totalAmount ??
      purchase.paymentAmount ??
      purchase.paidAmount ??
      purchase.amountPaid ??
      0
    ) || 0;
  };

  // Create Course State
  const [isCreateCourseOpen, setIsCreateCourseOpen] = useState(false);
  // Overview card selection — which card is active (drives graph highlight)
  const [activeOverviewCard, setActiveOverviewCard] = useState(null); // null | 'earnings' | 'students' | 'courses' | 'enrollments'
  const [newCourseForm, setNewCourseForm] = useState({
    title: '',
    description: '',
    category: '',
    price: '',
    isFree: false,
    thumbnail: null,
    thumbnailFile: null
  });

  // Upload Media State
  const [isUploadMediaOpen, setIsUploadMediaOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedFile, setSelectedFile] = useState(null);
  const [newMediaForm, setNewMediaForm] = useState({
    courseId: '',
    title: '',
    url: '',
    duration: '',
    price: '',
    moduleId: '',
    order: '',
    type: 'video'
  });
  const [previewModal, setPreviewModal] = useState({ open: false, url: '', title: '', mediaType: '' });

  // Support & FAQ States
  const [supportQueries, setSupportQueries] = useState([]);
  const [supportFaqs, setSupportFaqs] = useState([]);
  const [selectedQueryId, setSelectedQueryId] = useState(null);
  const [queryFilter, setQueryFilter] = useState('all');
  const [querySearch, setQuerySearch] = useState('');
  const [replyQueryId, setReplyQueryId] = useState(null); // ID of ticket currently replying to
  const [replyText, setReplyText] = useState('');
  const [newFaqForm, setNewFaqForm] = useState({ question: '', answer: '', category: 'general' });
  const [isFaqFormOpen, setIsFaqFormOpen] = useState(false);

  // Dynamic Commission States
  const [globalCommission, setGlobalCommission] = useState(20);
  const [isEditCommissionOpen, setIsEditCommissionOpen] = useState(false);
  const [commissionInput, setCommissionInput] = useState(20);
  const [approveCourseModal, setApproveCourseModal] = useState(null);
  const [approveCommissionInput, setApproveCommissionInput] = useState('');
  const [useCustomCommission, setUseCustomCommission] = useState(false);

  // Global Promotion Notification States
  const [promoSettings, setPromoSettings] = useState({ enabled: false, message: '', courseId: '', linkUrl: '', endsAt: '' });
  const [isPromoModalOpen, setIsPromoModalOpen] = useState(false);
  const [promoForm, setPromoForm] = useState({ enabled: false, message: '', courseId: '', linkUrl: '', endsAt: '' });
  const [isPromoDismissed, setIsPromoDismissed] = useState(false);

  // Date Filter States for Transactions
  const [txStartDate, setTxStartDate] = useState('');
  const [txEndDate, setTxEndDate] = useState('');

  // Pagination page states
  const [txPage, setTxPage] = useState(1);
  const [withdrawalPage, setWithdrawalPage] = useState(1);
  const [walletPage, setWalletPage] = useState(1);

  // Backup & Restore States
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [backupStatus, setBackupStatus] = useState(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreStatus, setRestoreStatus] = useState(null);
  const [restoreFile, setRestoreFile] = useState(null);
  const [lastBackupAt, setLastBackupAt] = useState(() => {
    try {
      return localStorage.getItem('bharatam_last_backup_at') || '';
    } catch {
      return '';
    }
  });

  // System Settings Modals States (Security & Roles, Audit Logs, Reset Cache)
  const [isSecurityRolesOpen, setIsSecurityRolesOpen] = useState(false);
  const [securityRoleSearch, setSecurityRoleSearch] = useState('');
  const [securityRoleFilter, setSecurityRoleFilter] = useState('all'); // 'all' | 'superadmin' | 'admin' | 'trainer' | 'student'
  const [updatingUserRoleId, setUpdatingUserRoleId] = useState(null);

  const [isAuditLogsOpen, setIsAuditLogsOpen] = useState(false);
  const [auditLogsList, setAuditLogsList] = useState(() => {
    try {
      const raw = localStorage.getItem('bharatam_audit_logs');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [auditLogFilter, setAuditLogFilter] = useState('all'); // 'all' | 'security' | 'settings' | 'course' | 'payout' | 'system'
  const [auditLogSearch, setAuditLogSearch] = useState('');

  const [isResetCacheModalOpen, setIsResetCacheModalOpen] = useState(false);
  const [isResettingCache, setIsResettingCache] = useState(false);
  const [cacheResetBanner, setCacheResetBanner] = useState(null);

  useEffect(() => {
    setCoursePage(1);
  }, [approvalTab, searchQuery, coursesList.length]);

  useEffect(() => {
    setTxPage(1);
  }, [txStartDate, txEndDate, transactionSubTab]);

  useEffect(() => {
    setWithdrawalPage(1);
    setWalletPage(1);
  }, [transactionSubTab]);

  // Lock background page scroll when modal is open so the page stays intact
  useEffect(() => {
    if (isAddWebinarOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isAddWebinarOpen]);

  const openPreview = (rawUrl, title = '', mediaType = '') => {
    try {
      // If this looks like a PDF, open in a new tab to avoid iframe/embed restrictions
      const looksLikePdf = (mediaType === 'pdf') || (/\.pdf($|\?)/i.test(String(rawUrl || '')));
      if (looksLikePdf) {
        const pdfUrl = resolveBunnyVideoUrl(rawUrl) || rawUrl;
        window.open(pdfUrl, '_blank', 'noopener');
        return;
      }

      if (mediaType === 'video' || /iframe\.mediadelivery\.net|embed|play\//i.test(rawUrl)) {
        const resolved = resolveBunnyVideoUrl(rawUrl);
        setPreviewModal({ open: true, url: resolved, title: title || '', mediaType: 'video' });
        return;
      }
      // For other file types (non-pdf), attempt to preview in-modal via iframe/video
      setPreviewModal({ open: true, url: rawUrl || '', title: title || '', mediaType: mediaType || '' });
    } catch (e) {
      setPreviewModal({ open: true, url: rawUrl || '', title: title || '', mediaType: mediaType || '' });
    }
  };

  const closePreview = () => setPreviewModal({ open: false, url: '', title: '', mediaType: '' });

  const menuItems = [
    { id: 'overview', icon: LayoutDashboard, label: 'Overview' },
    { id: 'approvals', icon: CheckSquare, label: 'Approvals' },
    { id: 'people', icon: Users, label: 'People' },
    { id: 'webinars', icon: Video, label: 'Webinars' },
    { id: 'subscription', icon: Award, label: 'Subscription' },
    { id: 'career_guidance', icon: BookOpen, label: 'Career Guidance' },
    { id: 'advertisements', icon: Megaphone, label: 'Manage Advertisement' },
    { id: 'reviews', icon: MessageSquare, label: 'Course Reviews' },
    {
      id: 'transactions_group',
      icon: CreditCard,
      label: 'Transactions',
      isGroup: true,
      children: [
        { id: 'transactions', icon: DollarSign, label: 'Transactions' },
        { id: 'withdrawals', icon: ArrowDownLeft, label: 'Withdrawals' },
        { id: 'trainer_wallet', icon: Wallet, label: 'Trainer Wallet' },
      ]
    },
    { id: 'support', icon: ShieldAlert, label: 'Support & FAQs' },
    { id: 'backup_restore', icon: Database, label: 'Backup & Restore' },
    { id: 'settings', icon: Settings, label: 'System Settings' },
  ];

  // Fetch courses and users from Firestore real-time
  useEffect(() => {
    const handleCourseError = error => {
      console.error("Error fetching courses:", error);
      setCoursesList([]);
      setIsLoading(false);
    };
    const updates = courseUpdates(async courseDoc => {
      const courseData = { ...courseDoc.data(), id: courseDoc.id };

      // Map new field names to legacy field names for backward compatibility
      const mappedCourseData = {
        ...courseData,
        title: courseData.courseName || courseData.title || '',
        thumbnail: courseData.thumbnailUrl || courseData.thumbnail || '',
        courseName: courseData.courseName || courseData.title || '',
        thumbnailUrl: courseData.thumbnailUrl || courseData.thumbnail || '',
        price: courseData.oneTimePrice !== undefined ? (courseData.oneTimePrice === 0 ? 'Free' : String(courseData.oneTimePrice)) : (courseData.price || 'Free'),
        oneTimePrice: courseData.oneTimePrice || 0,
        subject: courseData.category || courseData.subject || '',
        category: courseData.category || courseData.subject || '',
        status: courseData.approvalStatus === 'approved' ? 'Approved' : (courseData.approvalStatus === 'pending' ? 'Pending Review' : (courseData.approvalStatus === 'rejected' ? 'Rejected' : 'Draft'))
      };

      // Fetch videos subcollection
      let subVideos = [];
      try {
        const videosSnap = await getDocs(collection(db, "bharatam_courses", courseDoc.id, "videos"));
        subVideos = videosSnap.docs.map(d => {
          const data = d.data();
          // Determine status consistently
          let status = 'Pending';
          if (data.approvalStatus === 'approved' || data.status === 'active') {
            status = 'Approved';
          } else if (data.approvalStatus === 'rejected' || data.status === 'rejected') {
            status = 'Rejected';
          }

          return {
            id: d.id,
            title: data.fileName || data.title || '',
            url: data.bunnyVideoId || data.url || '',
            contentType: data.contentType || 'video',
            accessType: data.isFree ? 'free' : (data.accessType || 'paid'),
            status: status,
            approvalStatus: data.approvalStatus || (status === 'Approved' ? 'approved' : 'pending'),
            addedAt: data.createdAt ? (data.createdAt.toDate ? data.createdAt.toDate().toISOString() : data.createdAt) : '',
            ...data
          };
        });
      } catch (e) {
        // ignore
      }

      // Fetch pdfs subcollection
      let subPdfs = [];
      try {
        const pdfsSnap = await getDocs(collection(db, "bharatam_courses", courseDoc.id, "pdfs"));
        const processPdfDoc = d => {
          const data = d.data();
          // Determine status consistently
          let status = 'Pending';
          if (data.approvalStatus === 'approved' || data.status === 'active') {
            status = 'Approved';
          } else if (data.approvalStatus === 'rejected' || data.status === 'rejected') {
            status = 'Rejected';
          }

          return {
            id: d.id,
            title: data.fileName || data.title || '',
            url: data.storageUrl || data.bunnyVideoId || data.url || '',
            contentType: data.contentType || 'pdf',
            accessType: data.isFree ? 'free' : (data.accessType || 'paid'),
            status: status,
            approvalStatus: data.approvalStatus || (status === 'Approved' ? 'approved' : 'pending'),
            addedAt: data.createdAt ? (data.createdAt.toDate ? data.createdAt.toDate().toISOString() : data.createdAt) : '',
            ...data
          };
        };
        subPdfs = pdfsSnap.docs.map(processPdfDoc);
      } catch (e) {
        // ignore
      }

      // Fetch achievements subcollection
      let subAchievements = [];
      try {
        const achievementsSnap = await getDocs(collection(db, "bharatam_courses", courseDoc.id, "achievements"));
        const processAchievementDoc = d => {
          const data = d.data();
          let status = 'Pending';
          if (data.approvalStatus === 'approved' || data.status === 'active') {
            status = 'Approved';
          } else if (data.approvalStatus === 'rejected' || data.status === 'rejected') {
            status = 'Rejected';
          }

          return {
            id: d.id,
            title: data.fileName || data.title || '',
            url: data.storageUrl || data.url || '',
            contentType: data.contentType || 'achievement',
            accessType: data.isFree ? 'free' : (data.accessType || 'paid'),
            status: status,
            approvalStatus: data.approvalStatus || (status === 'Approved' ? 'approved' : 'pending'),
            addedAt: data.createdAt ? (data.createdAt.toDate ? data.createdAt.toDate().toISOString() : data.createdAt) : '',
            ...data
          };
        };
        subAchievements = achievementsSnap.docs.map(processAchievementDoc);
      } catch (e) {
        // ignore
      }

      return {
        ...mappedCourseData,
        videos: subVideos.length > 0 ? subVideos : (mappedCourseData.videos || []),
        pdfs: subPdfs.length > 0 ? subPdfs : (mappedCourseData.pdfs || []),
        achievements: subAchievements.length > 0 ? subAchievements : (mappedCourseData.achievements || [])
      };
    }, applyChanges => {
      setCoursesList(applyChanges);
      setIsLoading(false);
    }, handleCourseError);
    const unsubscribeCourses = onSnapshot(collection(db, "bharatam_courses"), updates.next, error => {
      updates.close();
      handleCourseError(error);
    });

    // Fetch users from bharatam_users (for trainers and admins)
    const unsubscribeUsers = onSnapshot(collection(db, "bharatam_users"), (snapshot) => {
      const fetchedUsers = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setUsersList(fetchedUsers);
    }, (error) => {
      console.error("Error fetching users:", error);
      setUsersList([]);
    });

    // Fetch learners from learners collection (for students count)
    const unsubscribeLearners = onSnapshot(collection(db, "learners"), (snapshot) => {
      const fetchedLearners = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      console.log('📊 SuperAdmin Dashboard - Learners fetched:', {
        totalLearners: fetchedLearners.length,
        source: 'learners collection'
      });

      setLearnersList(fetchedLearners);
    }, (error) => {
      console.error("Error fetching learners:", error);
      // Fallback: try to get students from bharatam_users if learners collection fails
      console.log('⚠️ Falling back to bharatam_users for student count');
      setLearnersList([]);
    });

    const unsubscribeAds = onSnapshot(collection(db, "advertisements"), (snapshot) => {
      const fetchedAds = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })).sort((a, b) => {
        const aTime = a.createdAt?.seconds ? a.createdAt.seconds : new Date(a.createdAt || 0).getTime();
        const bTime = b.createdAt?.seconds ? b.createdAt.seconds : new Date(b.createdAt || 0).getTime();
        return bTime - aTime;
      });
      setAdvertisements(fetchedAds);
    }, (error) => {
      console.error("Error fetching advertisements:", error);
      setAdvertisements([]);
    });

    const unsubscribeCategories = onSnapshot(collection(db, "bharatam_categories"), (snapshot) => {
      const fetched = snapshot.docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => {
          const aT = a.createdAt?.seconds ? a.createdAt.seconds * 1000 : new Date(a.createdAt || 0).getTime();
          const bT = b.createdAt?.seconds ? b.createdAt.seconds * 1000 : new Date(b.createdAt || 0).getTime();
          return bT - aT;
        });
      setCategoriesList(fetched);
    }, (error) => {
      console.error("Error fetching categories:", error);
      setCategoriesList([]);
    });

    const unsubscribeTags = onSnapshot(collection(db, "bharatam_tags"), (snapshot) => {
      const fetched = snapshot.docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => {
          const aT = a.createdAt?.seconds ? a.createdAt.seconds * 1000 : new Date(a.createdAt || 0).getTime();
          const bT = b.createdAt?.seconds ? b.createdAt.seconds * 1000 : new Date(b.createdAt || 0).getTime();
          return bT - aT;
        });
      setTagsList(fetched);
    }, (error) => {
      console.error("Error fetching tags:", error);
      setTagsList([]);
    });

    const loadFallbackPurchases = async () => {
      const collectionsToTry = ['payments', 'orders', 'enrollments'];
      for (const collectionName of collectionsToTry) {
        try {
          const snapshot = await getDocs(collection(db, collectionName));
          if (snapshot.docs.length > 0) {
            setPurchasesList(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            return;
          }
        } catch (e) {
          console.warn(`Fallback collection ${collectionName} not available:`, e);
        }
      }
      setPurchasesList([]);
    };

    // Fetch purchases for revenue calculation
    const unsubscribePurchases = onSnapshot(collection(db, "purchases"), async (snapshot) => {
      const fetchedPurchases = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      if (fetchedPurchases.length > 0) {
        setPurchasesList(fetchedPurchases);
      } else {
        await loadFallbackPurchases();
      }
    }, async (error) => {
      console.error("Error fetching purchases:", error);
      await loadFallbackPurchases();
    });

    // Fetch payouts for payout calculation (if you have a payouts collection)
    const unsubscribePayouts = onSnapshot(collection(db, "payouts"), (snapshot) => {
      const fetchedPayouts = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setPayoutsList(fetchedPayouts);
    }, (error) => {
      console.error("Error fetching payouts:", error);
      setPayoutsList([]);
    });

    // Fetch bharatam_withdrawal_requests for Withdrawals tab
    const unsubscribeWithdrawals = onSnapshot(collection(db, 'bharatam_withdrawal_requests'), (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      data.sort((a, b) => {
        const aT = a.createdAt?.seconds ? a.createdAt.seconds : new Date(a.createdAt || 0).getTime() / 1000;
        const bT = b.createdAt?.seconds ? b.createdAt.seconds : new Date(b.createdAt || 0).getTime() / 1000;
        return bT - aT;
      });
      setWithdrawalsList(data);
    }, (err) => {
      console.error('Error fetching bharatam_withdrawal_requests:', err);
      setWithdrawalsList([]);
    });

    // Fetch trainer_wallets for Trainer Wallet tab
    const unsubscribeTrainerWallets = onSnapshot(collection(db, 'trainer_wallets'), (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setTrainerWalletsList(data);
    }, (err) => {
      console.error('Error fetching trainer_wallets:', err);
      setTrainerWalletsList([]);
    });

    // Fetch support queries
    const unsubscribeSupportQueries = onSnapshot(collection(db, "bharatam_support_queries"), (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      data.sort((a, b) => {
        const aT = new Date(a.createdAt || 0).getTime();
        const bT = new Date(b.createdAt || 0).getTime();
        return bT - aT;
      });
      setSupportQueries(data);
    }, (err) => {
      console.error('Error fetching support queries:', err);
      setSupportQueries([]);
    });

    // Fetch FAQs
    const unsubscribeSupportFaqs = onSnapshot(collection(db, "bharatam_faqs"), (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setSupportFaqs(data);
    }, (err) => {
      console.error('Error fetching FAQs:', err);
      setSupportFaqs([]);
    });

    // Fetch global settings
    const unsubscribeSettings = onSnapshot(doc(db, 'bharatam_settings', 'global'), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (typeof data.commissionRate === 'number') {
          setGlobalCommission(data.commissionRate);
        }
        setPromoSettings({
          enabled: data.promoEnabled || false,
          message: data.promoMessage || '',
          courseId: data.promoCourseId || '',
          linkUrl: data.promoLinkUrl || '',
          endsAt: data.promoEndsAt || ''
        });
      }
    }, (err) => {
      console.error('Error fetching settings:', err);
    });

    const unsubscribePolicies = onSnapshot(doc(db, 'bharatam_settings', 'policies'), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        setPolicies({
          terms: data.terms || '',
          privacy: data.privacy || '',
          trainerGuidelines: data.trainerGuidelines || '',
        });
      } else {
        setPolicies({
          terms: 'Standard terms of use apply to all courses.',
          privacy: 'We respect user data and privacy.',
          trainerGuidelines: 'Trainers must provide high-quality educational material.',
        });
      }
    }, (err) => {
      console.error('Error fetching policies:', err);
    });

    const unsubscribeReviews = onSnapshot(collection(db, "bharatam_reviews"), (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      data.sort((a, b) => {
        const aT = a.createdAt?.seconds ? a.createdAt.seconds : new Date(a.createdAt || 0).getTime() / 1000;
        const bT = b.createdAt?.seconds ? b.createdAt.seconds : new Date(b.createdAt || 0).getTime() / 1000;
        return bT - aT;
      });
      setReviewsList(data);
    }, (err) => {
      console.error('Error fetching reviews:', err);
      setReviewsList([]);
    });

    const unsubscribeWebinars = onSnapshot(collection(db, "bharatam_webinars"), (snapshot) => {
      setWebinarsList(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => {
      console.warn('Error fetching webinars:', err);
    });

    const unsubscribeSubscriptions = onSnapshot(collection(db, "bharatam_subscriptions"), (snapshot) => {
      setSubscriptionsList(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => {
      console.warn('Error fetching subscriptions:', err);
    });

    const unsubscribeCareerGuidance = onSnapshot(collection(db, "bharatam_career_guidance"), (snapshot) => {
      setCareerGuidanceList(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => {
      console.warn('Error fetching career guidance:', err);
    });

    const unsubscribePartnerCompanies = onSnapshot(collection(db, "bharatam_partner_companies"), (snapshot) => {
      if (!snapshot.empty) {
        const firestoreCompanies = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        const merged = [...firestoreCompanies];
        defaultPartnerCompanies.forEach(def => {
          if (!merged.some(c => (c.email || '').toLowerCase() === def.email.toLowerCase())) {
            merged.push(def);
          }
        });
        setCompaniesList(merged);
      }
    }, (err) => {
      console.warn('Error fetching partner companies from Firestore:', err);
    });

    const unsubscribeJobApplications = onSnapshot(collection(db, "bharatam_job_applications"), (snapshot) => {
      if (!snapshot.empty) {
        const firestoreApps = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        const mappedApps = firestoreApps.map(mapJobApplicationToCareerStudent);
        setCareerStudentsList(prev => {
          const map = new Map();
          mappedApps.forEach(item => map.set(item.id, item));
          prev.forEach(item => {
            if (!map.has(item.id)) map.set(item.id, item);
          });
          return Array.from(map.values());
        });
      }
    }, (err) => {
      console.warn('Error fetching job applications from Firestore:', err);
    });

    const unsubscribeAuditLogs = onSnapshot(collection(db, "bharatam_audit_logs"), (snapshot) => {
      const firestoreLogs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setAuditLogsList(prev => {
        const merged = new Map();
        firestoreLogs.forEach(item => merged.set(item.id, item));
        prev.forEach(item => {
          if (!merged.has(item.id)) merged.set(item.id, item);
        });
        return Array.from(merged.values()).sort((a, b) => {
          const aTime = a.createdAt?.seconds ? a.createdAt.seconds * 1000 : new Date(a.createdAt || 0).getTime();
          const bTime = b.createdAt?.seconds ? b.createdAt.seconds * 1000 : new Date(b.createdAt || 0).getTime();
          return bTime - aTime;
        });
      });
    }, (err) => {
      console.warn('Error fetching audit logs:', err);
    });

    return () => {
      updates.close();
      unsubscribeCourses();
      unsubscribeUsers();
      unsubscribeLearners();
      unsubscribeAds();
      unsubscribeCategories();
      unsubscribeTags();
      unsubscribePurchases();
      unsubscribePayouts();
      unsubscribeWithdrawals();
      unsubscribeTrainerWallets();
      unsubscribeSupportQueries();
      unsubscribeSupportFaqs();
      unsubscribeSettings();
      unsubscribePolicies();
      unsubscribeReviews();
      unsubscribeWebinars();
      unsubscribeSubscriptions();
      unsubscribeCareerGuidance();
      unsubscribePartnerCompanies();
      unsubscribeJobApplications();
      unsubscribeAuditLogs();
    };
  }, []);

  const handleCourseStatus = async (courseId, newStatus) => {
    try {
      // Optimistic state update for instant UI feedback
      setCoursesList(prev => prev.map(c => c.id === courseId ? { ...c, status: newStatus } : c));

      const courseRef = doc(db, "bharatam_courses", courseId);
      await updateDoc(courseRef, {
        approvalStatus: newStatus === 'Approved' ? 'approved' : (newStatus === 'Rejected' ? 'rejected' : 'pending'),
        isApproved: newStatus === 'Approved',
        approvedAt: newStatus === 'Approved' ? new Date() : null,
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      console.error("Failed to update course status", err);
      alert("Failed to update course status");
    }
  };

  const handleMediaStatus = async (courseId, mediaId, type, newStatus) => {
    try {
      // Optimistic state update for instant UI feedback (update immediately)
      setCoursesList(prev => prev.map(course => {
        if (course.id !== courseId) return course;

        const mediaKey = type === 'video' ? 'videos' : (type === 'achievement' ? 'achievements' : 'pdfs');
        const updatedMedia = (course[mediaKey] || []).map(m =>
          m.id === mediaId ? { ...m, status: newStatus, approvalStatus: newStatus === 'Approved' ? 'approved' : (newStatus === 'Rejected' ? 'rejected' : 'pending') } : m
        );

        return { ...course, [mediaKey]: updatedMedia };
      }));

      // Update Firestore
      const courseRef = doc(db, "bharatam_courses", courseId);
      const course = coursesList.find(c => c.id === courseId);
      if (!course) return;

      const mediaArray = type === 'video' ? course.videos : (type === 'achievement' ? course.achievements : course.pdfs);
      const updatedMedia = mediaArray.map(m =>
        m.id === mediaId
          ? {
            ...m,
            status: newStatus,
            approvalStatus: newStatus === 'Approved' ? 'approved' : (newStatus === 'Rejected' ? 'rejected' : 'pending')
          }
          : m
      );

      await updateDoc(courseRef, { updatedAt: serverTimestamp() });

      // Update subcollection document
      try {
        const subcol = type === 'video' ? 'videos' : (type === 'achievement' ? 'achievements' : 'pdfs');
        const mediaDocRef = doc(db, "bharatam_courses", courseId, subcol, mediaId);
        await updateDoc(mediaDocRef, {
          approvalStatus: newStatus === 'Approved' ? 'approved' : (newStatus === 'Rejected' ? 'rejected' : 'pending'),
          approvedAt: newStatus === 'Approved' ? new Date() : null,
          status: newStatus === 'Approved' ? 'active' : 'pending'
        });
      } catch (subErr) {
        console.warn("Failed to update subcollection document:", subErr);
      }
      // If after this change all media for the course are approved, mark the course Approved too
      try {
        const localCourse = coursesList.find(c => c.id === courseId);
        const allVideosApproved = (localCourse?.videos || []).every(m => (m.id === mediaId ? (newStatus === 'Approved') : (m.status === 'Approved')));
        const allPdfsApproved = (localCourse?.pdfs || []).every(m => (m.id === mediaId ? (newStatus === 'Approved') : (m.status === 'Approved')));
        const allAchievementsApproved = (localCourse?.achievements || []).every(m => (m.id === mediaId ? (newStatus === 'Approved') : (m.status === 'Approved')));
        if (allVideosApproved && allPdfsApproved && allAchievementsApproved) {
          const courseRef = doc(db, "bharatam_courses", courseId);
          try {
            await updateDoc(courseRef, {
              approvalStatus: 'approved',
              isApproved: true,
              approvedAt: new Date(),
              updatedAt: serverTimestamp()
            });
            setCoursesList(prev => prev.map(c => c.id === courseId ? { ...c, status: 'Approved', approvalStatus: 'approved' } : c));
          } catch (e) {
            console.warn('Failed to set course Approved after media approvals', e);
          }
        }
      } catch (e) {
        // ignore
      }
    } catch (err) {
      console.error("Failed to update media status", err);
      alert("Failed to update media status");
    }
  };

  const handleRemoveMedia = async (courseId, mediaId, type) => {
    try {
      const course = coursesList.find(c => c.id === courseId);
      if (!course) {
        // If parent course missing, just remove subcollection doc
        await deleteDoc(doc(db, "bharatam_courses", courseId, type === 'video' ? 'videos' : 'pdfs', mediaId));
        return;
      }

      const mediaArray = type === 'video' ? (course.videos || []) : (course.pdfs || []);
      const updatedArray = mediaArray.filter(m => m.id !== mediaId);

      const courseRef = doc(db, "bharatam_courses", courseId);
      await updateDoc(courseRef, { updatedAt: serverTimestamp() });

      try {
        await deleteDoc(doc(db, "bharatam_courses", courseId, type === 'video' ? 'videos' : 'pdfs', mediaId));
      } catch (subErr) {
        console.warn('Failed to delete subcollection doc:', subErr);
      }
    } catch (err) {
      console.error('Failed to remove media:', err);
      alert('Failed to remove media: ' + (err.message || err));
    }
  };

  // No expansion — render all courses and their media inline in a table for easier scanning

  // Approve / reject course and all its media in one action
  const handleApproveCourseAndAllMedia = async (courseId, approve = true) => {
    try {
      const proceed = confirm(`Are you sure you want to ${approve ? 'approve' : 'reject'} this course and ALL its media?`);
      if (!proceed) return;
      const newStatus = approve ? 'Approved' : 'Rejected';
      const courseRef = doc(db, 'bharatam_courses', courseId);
      await updateDoc(courseRef, {
        approvalStatus: approve ? 'approved' : 'rejected',
        isApproved: approve,
        approvedAt: approve ? new Date() : null,
        updatedAt: serverTimestamp()
      });

      // Update media subcollection documents and update parent arrays optimistically
      const course = coursesList.find(c => c.id === courseId) || { videos: [], pdfs: [] };
      const updateMediaDoc = async (media, sub) => {
        try {
          const mediaRef = doc(db, 'bharatam_courses', courseId, sub, media.id);
          await updateDoc(mediaRef, {
            approvalStatus: approve ? 'approved' : 'rejected',
            approvedAt: approve ? new Date() : null,
            status: approve ? 'active' : 'rejected'
          });
        } catch (e) {
          // ignore per-item failures
          console.warn('Failed to update media doc', media.id, e);
        }
      };

      for (const v of (course.videos || [])) await updateMediaDoc(v, 'videos');
      for (const p of (course.pdfs || [])) await updateMediaDoc(p, 'pdfs');

      // Refresh local state
      setCoursesList(prev => prev.map(c => c.id === courseId ? { ...c, status: newStatus, approvalStatus: approve ? 'approved' : 'rejected', videos: (c.videos || []).map(m => ({ ...m, status: newStatus, approvalStatus: approve ? 'approved' : 'rejected' })), pdfs: (c.pdfs || []).map(m => ({ ...m, status: newStatus, approvalStatus: approve ? 'approved' : 'rejected' })) } : c));
      // If we approved, switch to approved courses tab so UI reflects change
      if (approve) setApprovalTab('approved_courses');
    } catch (err) {
      console.error('Failed to approve/reject course and media', err);
      alert('Failed to update course and media: ' + (err.message || err));
    }
  };

  const handleConfirmCourseApproval = async (courseId, commissionVal) => {
    try {
      const newStatus = 'Approved';
      const courseRef = doc(db, 'bharatam_courses', courseId);
      await updateDoc(courseRef, {
        approvalStatus: 'approved',
        isApproved: true,
        approvedAt: new Date(),
        commission: commissionVal,
        updatedAt: serverTimestamp()
      });

      // Update media subcollection documents and update parent arrays optimistically
      const course = coursesList.find(c => c.id === courseId) || { videos: [], pdfs: [] };
      const updateMediaDoc = async (media, sub) => {
        try {
          const mediaRef = doc(db, 'bharatam_courses', courseId, sub, media.id);
          await updateDoc(mediaRef, {
            approvalStatus: 'approved',
            approvedAt: new Date(),
            status: 'active'
          });
        } catch (e) {
          console.warn('Failed to update media doc', media.id, e);
        }
      };

      for (const v of (course.videos || [])) await updateMediaDoc(v, 'videos');
      for (const p of (course.pdfs || [])) await updateMediaDoc(p, 'pdfs');

      // Refresh local state
      setCoursesList(prev => prev.map(c => c.id === courseId ? { 
        ...c, 
        status: newStatus, 
        approvalStatus: 'approved',
        commission: commissionVal,
        videos: (c.videos || []).map(m => ({ ...m, status: newStatus, approvalStatus: 'approved' })), 
        pdfs: (c.pdfs || []).map(m => ({ ...m, status: newStatus, approvalStatus: 'approved' })) 
      } : c));

      setApprovalTab('approved_courses');
      setApproveCourseModal(null);
      alert("Course approved successfully!");
    } catch (err) {
      console.error('Failed to approve course', err);
      alert('Failed to approve course: ' + (err.message || err));
    }
  };

  const handleSaveGlobalCommission = async () => {
    try {
      const parsed = Number(commissionInput);
      if (isNaN(parsed) || parsed < 0 || parsed > 100) {
        alert("Please enter a valid percentage between 0 and 100.");
        return;
      }
      const settingsRef = doc(db, 'bharatam_settings', 'global');
      await setDoc(settingsRef, {
        commissionRate: parsed,
        updatedAt: new Date()
      }, { merge: true });
      setIsEditCommissionOpen(false);
      await logAdminAction('settings', 'Global Commission Updated', 'Platform Commission', `Set default rate to ${parsed}%`);
      alert("Global commission rate updated successfully!");
    } catch (err) {
      console.error("Failed to save global commission:", err);
      alert("Failed to save commission rate: " + err.message);
    }
  };

  const handleSaveGlobalPromo = async () => {
    try {
      if (promoForm.enabled && !promoForm.message.trim()) {
        alert("Please enter a promotion message when enabled.");
        return;
      }
      const settingsRef = doc(db, 'bharatam_settings', 'global');
      await setDoc(settingsRef, {
        promoEnabled: promoForm.enabled,
        promoMessage: promoForm.message.trim(),
        promoCourseId: promoForm.courseId || '',
        promoLinkUrl: promoForm.linkUrl.trim() || '',
        promoEndsAt: promoForm.endsAt || '',
        promoUpdatedAt: new Date()
      }, { merge: true });
      setIsPromoModalOpen(false);
      await logAdminAction('settings', 'Global Notification Updated', 'Promotion Banner', promoForm.enabled ? `Enabled: "${promoForm.message.trim().slice(0, 60)}"` : 'Disabled promo banner');
      alert("Global course promotion notification settings saved successfully!");
    } catch (err) {
      console.error("Failed to save global promo announcement settings:", err);
      alert("Failed to save promo: " + err.message);
    }
  };

  const handleExportTrainerReport = (trainer, walletData) => {
    try {
      const courses = coursesList.filter(c => c.trainerId === trainer.id || c.trainerUid === trainer.id);
      const purchases = purchasesList.filter(p => p.trainerId === trainer.id || p.trainerUid === trainer.id);
      const withdrawals = withdrawalsList.filter(w => w.trainerId === trainer.id);

      const helperFormatDate = (val) => {
        if (!val) return '—';
        let d = null;
        if (typeof val.toDate === 'function') {
          d = val.toDate();
        } else if (val.seconds !== undefined) {
          d = new Date(val.seconds * 1000);
        } else if (val._seconds !== undefined) {
          d = new Date(val._seconds * 1000);
        } else if (val instanceof Date) {
          d = val;
        } else {
          const sec = val.seconds || val._seconds;
          if (sec !== undefined) {
            d = new Date(sec * 1000);
          } else {
            d = new Date(val);
          }
        }
        return !d || isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      };

      const formatPhone = (phone) => {
        if (!phone) return '—';
        const clean = String(phone).trim();
        return `="${clean}"`; // Prevent scientific notation and retain leading zeros
      };

      const formatText = (val) => {
        if (val === undefined || val === null || val === '') return '="—"';
        const cleaned = String(val).replace(/"/g, '""');
        return `="${cleaned}"`;
      };

      const formatCurrency = (val) => {
        const num = Number(val || 0);
        return `="₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}"`;
      };

      let csvContent = "\uFEFF"; // UTF-8 BOM

      // Report Header Title
      csvContent += "BHARTAM E-LEARNING — TRAINER HISTORY & AUDIT REPORT\n";
      csvContent += `Generated On,="${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} ${new Date().toLocaleTimeString('en-IN')}"\n\n`;

      // ── Trainer Profile & Financial Overview in Key-Value format (Columns A & B) ──
      csvContent += "=== TRAINER OVERVIEW ===,\n";
      csvContent += `Trainer Name,${formatText(trainer.fullName || 'Unknown')}\n`;
      csvContent += `Email Address,${formatText(trainer.email || trainer.emailAddress || '—')}\n`;
      csvContent += `Contact Number,${formatPhone(trainer.phoneNumber || trainer.studentContact)}\n`;
      csvContent += `Joined Date,${formatText(helperFormatDate(trainer.createdAt))}\n`;
      csvContent += `Total Earnings,${formatCurrency(walletData.totalEarnings)}\n`;
      csvContent += `Total Withdrawn,${formatCurrency(walletData.withdrawn)}\n`;
      csvContent += `Available Balance,${formatCurrency(walletData.available)}\n`;
      csvContent += `Pending Withdrawal Requests,${formatText(walletData.pending)}\n\n`;

      // ── Tabular Sections (Row tables) ──

      // Section 1: Uploaded Courses
      csvContent += "=== UPLOADED COURSES ===\n";
      csvContent += "Course ID,Title,Category,Price (INR),Status,Commission Rate\n";
      if (courses.length === 0) {
        csvContent += "No courses uploaded,,,,,\n";
      } else {
        courses.forEach(c => {
          const comm = c.commission !== undefined && c.commission !== null ? `${c.commission}%` : `${globalCommission}% (Global)`;
          const priceStr = c.price === 'Free' ? 'Free' : formatCurrency(c.price);
          csvContent += `${formatText(c.id)},${formatText(c.title)},${formatText(c.subject || c.subject || c.category || 'General')},${priceStr},${formatText(c.status || 'Pending')},${formatText(comm)}\n`;
        });
      }
      csvContent += "\n";

      // Section 2: Course Purchases (Sales History)
      csvContent += "=== COURSE PURCHASES (SALES HISTORY) ===\n";
      csvContent += "Transaction ID,Date,Course Title,Student Name,Gross Price (INR),Commission (%),Platform Cut (INR),Net Credited (INR)\n";
      if (purchases.length === 0) {
        csvContent += "No sales transactions found,,,,,,,\n";
      } else {
        purchases.forEach(p => {
          const matchedCourse = coursesList.find(c => c.id === p.courseId);
          const commission = typeof p.commission === 'number'
            ? p.commission
            : ((matchedCourse && typeof matchedCourse.commission === 'number') ? matchedCourse.commission : globalCommission);
          const gross = getPurchaseAmount(p);
          const platformCut = Math.round((gross * commission) / 100);
          const net = gross - platformCut;

          csvContent += `${formatText(p.id)},${formatText(helperFormatDate(p.createdAt))},${formatText(p.courseTitle || matchedCourse?.title || 'Course')},${formatText(p.studentName || 'Learner')},${formatCurrency(gross)},${formatText(commission + '%')},${formatCurrency(platformCut)},${formatCurrency(net)}\n`;
        });
      }
      csvContent += "\n";

      // Section 3: Withdrawal Requests
      csvContent += "=== WITHDRAWAL HISTORY ===\n";
      csvContent += "Request ID,Requested Date,Amount (INR),Method,Status,Approved Date,UTR/Transaction ID\n";
      if (withdrawals.length === 0) {
        csvContent += "No withdrawals requested,,,,,,\n";
      } else {
        withdrawals.forEach(w => {
          csvContent += `${formatText(w.id)},${formatText(helperFormatDate(w.createdAt))},${formatCurrency(w.amount)},${formatText(w.method || 'BankTransfer')},${formatText(w.status || 'pending')},${formatText(helperFormatDate(w.approvedAt))},${formatText(w.utrId || '—')}\n`;
        });
      }

      // Trigger browser download
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `bhartam_trainer_report_${trainer.fullName.toLowerCase().replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("Failed to generate report:", err);
      alert("Failed to generate report: " + err.message);
    }
  };

  const handleExportTrainerPDF = (trainer, walletData) => {
    try {
      const courses = coursesList.filter(c => c.trainerId === trainer.id || c.trainerUid === trainer.id);
      const purchases = purchasesList.filter(p => p.trainerId === trainer.id || p.trainerUid === trainer.id);
      const withdrawals = withdrawalsList.filter(w => w.trainerId === trainer.id);

      const helperFormatDate = (val) => {
        if (!val) return '—';
        let d = null;
        if (typeof val.toDate === 'function') {
          d = val.toDate();
        } else if (val.seconds !== undefined) {
          d = new Date(val.seconds * 1000);
        } else if (val._seconds !== undefined) {
          d = new Date(val._seconds * 1000);
        } else if (val instanceof Date) {
          d = val;
        } else {
          const sec = val.seconds || val._seconds;
          if (sec !== undefined) {
            d = new Date(sec * 1000);
          } else {
            d = new Date(val);
          }
        }
        return !d || isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN');
      };

      const helperFormatDateTime = (val) => {
        if (!val) return '—';
        let d = null;
        if (typeof val.toDate === 'function') {
          d = val.toDate();
        } else if (val.seconds !== undefined) {
          d = new Date(val.seconds * 1000);
        } else if (val._seconds !== undefined) {
          d = new Date(val._seconds * 1000);
        } else if (val instanceof Date) {
          d = val;
        } else {
          const sec = val.seconds || val._seconds;
          if (sec !== undefined) {
            d = new Date(sec * 1000);
          } else {
            d = new Date(val);
          }
        }
        if (!d || isNaN(d.getTime())) return '—';
        const day = String(d.getDate()).padStart(2, '0');
        const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const month = months[d.getMonth()];
        const year = d.getFullYear();
        const hours = String(d.getHours()).padStart(2, '0');
        const minutes = String(d.getMinutes()).padStart(2, '0');
        const seconds = String(d.getSeconds()).padStart(2, '0');
        return `${day}-${month}-${year} ${hours}:${minutes}:${seconds}`;
      };

      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        alert("Pop-up blocker is enabled. Please allow popups to download PDF.");
        return;
      }

      printWindow.document.write(`
        <html>
          <head>
            <title>Bhartam - Trainer History Report (${trainer.fullName || 'Trainer'})</title>
            <style>
              body {
                font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
                color: #1e293b;
                margin: 0;
                padding: 40px;
                background-color: #ffffff;
                line-height: 1.5;
              }
              .header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                border-bottom: 2px solid #ea580c;
                padding-bottom: 20px;
                margin-bottom: 30px;
              }
              .logo-area h1 {
                margin: 0;
                font-size: 24px;
                font-weight: 800;
                color: #0f172a;
                letter-spacing: -0.5px;
              }
              .logo-area p {
                margin: 5px 0 0 0;
                font-size: 11px;
                font-weight: 600;
                color: #ea580c;
                text-transform: uppercase;
                letter-spacing: 1px;
              }
              .report-meta {
                text-align: right;
                font-size: 12px;
                color: #64748b;
              }
              .section-title {
                font-size: 14px;
                font-weight: 800;
                color: #0f172a;
                text-transform: uppercase;
                letter-spacing: 0.5px;
                margin-top: 30px;
                margin-bottom: 15px;
                border-bottom: 1px solid #e2e8f0;
                padding-bottom: 5px;
              }
              .profile-grid {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 15px;
                margin-bottom: 30px;
                background: #f8fafc;
                padding: 20px;
                border-radius: 12px;
                border: 1px solid #f1f5f9;
              }
              .profile-item {
                font-size: 13px;
              }
              .profile-item span {
                font-weight: bold;
                color: #64748b;
                display: block;
                text-transform: uppercase;
                font-size: 10px;
                margin-bottom: 2px;
              }
              .profile-item p {
                margin: 0;
                font-weight: 600;
                color: #0f172a;
              }
              .stats-row {
                display: grid;
                grid-template-columns: repeat(4, 1fr);
                gap: 15px;
                margin-bottom: 30px;
              }
              .stat-card {
                background: #fff;
                border: 1px solid #e2e8f0;
                padding: 15px;
                border-radius: 12px;
                text-align: center;
              }
              .stat-card span {
                font-size: 9px;
                font-weight: bold;
                color: #64748b;
                text-transform: uppercase;
                display: block;
              }
              .stat-card p {
                margin: 5px 0 0 0;
                font-size: 16px;
                font-weight: 800;
                color: #0f172a;
              }
              table {
                width: 100%;
                border-collapse: collapse;
                margin-bottom: 30px;
                font-size: 11px;
              }
              th {
                background: #f8fafc;
                font-weight: bold;
                color: #475569;
                text-transform: uppercase;
                font-size: 9px;
                text-align: left;
                padding: 10px 12px;
                border-bottom: 2px solid #e2e8f0;
              }
              td {
                padding: 10px 12px;
                border-bottom: 1px solid #f1f5f9;
                color: #334155;
              }
              tr:last-child td {
                border-bottom: none;
              }
              .footer {
                margin-top: 50px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                font-size: 11px;
                color: #94a3b8;
                border-top: 1px dashed #e2e8f0;
                padding-top: 20px;
              }
              .signature {
                text-align: center;
                width: 150px;
                border-top: 1px solid #94a3b8;
                padding-top: 5px;
                color: #475569;
                font-weight: 600;
              }
            </style>
          </head>
          <body>
            <div class="header">
              <div class="logo-area">
                <h1>BHARTAM</h1>
                <p>Trainer History & Audit Report</p>
              </div>
              <div class="report-meta">
                Date Generated: ${new Date().toLocaleDateString('en-IN')}<br/>
                Time: ${new Date().toLocaleTimeString('en-IN')}
              </div>
            </div>

            <div class="profile-grid">
              <div class="profile-item">
                <span>Trainer Name</span>
                <p>${trainer.fullName || 'Unknown'}</p>
              </div>
              <div class="profile-item">
                <span>Email Address</span>
                <p>${trainer.email || trainer.emailAddress || '—'}</p>
              </div>
              <div class="profile-item">
                <span>Contact Number</span>
                <p>${trainer.phoneNumber || trainer.studentContact || '—'}</p>
              </div>
              <div class="profile-item">
                <span>Joined Date</span>
                <p>${helperFormatDate(trainer.createdAt)}</p>
              </div>
            </div>

            <div class="section-title">Financial Summary</div>
            <div class="stats-row">
              <div class="stat-card" style="border-left: 4px solid #ea580c;">
                <span>Total Earnings</span>
                <p>₹${walletData.totalEarnings.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
              </div>
              <div class="stat-card" style="border-left: 4px solid #3b82f6;">
                <span>Total Withdrawn</span>
                <p>₹${walletData.withdrawn.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
              </div>
              <div class="stat-card" style="border-left: 4px solid #10b981;">
                <span>Available Balance</span>
                <p>₹${walletData.available.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
              </div>
              <div class="stat-card" style="border-left: 4px solid #f59e0b;">
                <span>Pending Requests</span>
                <p>${walletData.pending}</p>
              </div>
            </div>

            <div class="section-title">Uploaded Courses (${courses.length})</div>
            <table>
              <thead>
                <tr>
                  <th>Course ID</th>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Status</th>
                  <th>Commission Rate</th>
                </tr>
              </thead>
              <tbody>
                ${courses.length === 0 ? `<tr><td colspan="6" style="text-align:center; color:#94a3b8; padding: 20px;">No courses uploaded yet</td></tr>` : courses.map(c => `
                  <tr>
                    <td><code>${c.id}</code></td>
                    <td><strong>${c.title}</strong></td>
                    <td>${c.subject || c.category || 'General'}</td>
                    <td>${c.price === 'Free' ? 'Free' : '₹' + Number(c.price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                    <td>${c.status || 'Pending'}</td>
                    <td>${c.commission !== undefined && c.commission !== null ? `${c.commission}%` : `${globalCommission}% (Global)`}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>

            <div class="section-title">Course Sales History (${purchases.length})</div>
            <table>
              <thead>
                <tr>
                  <th>Transaction ID</th>
                  <th>Date & Time</th>
                  <th>Course Title</th>
                  <th>Student Name</th>
                  <th>Gross Price</th>
                  <th>Commission</th>
                  <th>Platform Cut</th>
                  <th>Net Earnings</th>
                  <th>Payment Method</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${purchases.length === 0 ? `<tr><td colspan="10" style="text-align:center; color:#94a3b8; padding: 20px;">No sales history found</td></tr>` : purchases.map(p => {
                  const matchedCourse = coursesList.find(c => c.id === p.courseId);
                  const commission = typeof p.commission === 'number'
                    ? p.commission
                    : ((matchedCourse && typeof matchedCourse.commission === 'number') ? matchedCourse.commission : globalCommission);
                  const gross = getPurchaseAmount(p);
                  const platformCut = Math.round((gross * commission) / 100);
                  const net = gross - platformCut;

                  return `
                    <tr>
                      <td><code>${p.id}</code></td>
                      <td>${helperFormatDateTime(p.createdAt)}</td>
                      <td><strong>${p.courseTitle || matchedCourse?.title || 'Course'}</strong></td>
                      <td>${p.studentName || 'Learner'}</td>
                      <td>₹${gross.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                      <td>${commission}%</td>
                      <td>₹${platformCut.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                      <td><strong>₹${net.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
                      <td>${p.paymentMethod || p.method || 'Razorpay'}</td>
                      <td><span style="color:#10b981; font-weight:bold;">${p.status || 'Completed'}</span></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>

            <div class="section-title">Withdrawal Requests (${withdrawals.length})</div>
            <table>
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Date Requested</th>
                  <th>Amount</th>
                  <th>Payout Method</th>
                  <th>Status</th>
                  <th>Approved Date</th>
                  <th>UTR/Transaction ID</th>
                </tr>
              </thead>
              <tbody>
                ${withdrawals.length === 0 ? `<tr><td colspan="7" style="text-align:center; color:#94a3b8; padding: 20px;">No withdrawals requested yet</td></tr>` : withdrawals.map(w => `
                  <tr>
                    <td><code>${w.id}</code></td>
                    <td>${helperFormatDate(w.createdAt)}</td>
                    <td><strong>₹${Number(w.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
                    <td>${w.method || 'BankTransfer'}</td>
                    <td>${w.status || 'pending'}</td>
                    <td>${helperFormatDate(w.approvedAt)}</td>
                    <td><code>${w.utrId || '—'}</code></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>

            <div class="footer">
              <div>Bhartam Admin Panel Operations System • Confidential Report</div>
              <div class="signature">Authorized Signature</div>
            </div>

            <script>
              window.onload = function() {
                window.print();
                // Close tab automatically when printer dialog is closed, if supported
                setTimeout(function() { window.close(); }, 500);
              }
            </script>
          </body>
        </html>
      `);
      printWindow.document.close();
    } catch (err) {
      console.error("Failed to generate PDF report:", err);
      alert("Failed to generate PDF: " + err.message);
    }
  };

  const handleExportFilteredTransactions = (filteredList) => {
    try {
      const formatText = (val) => {
        if (val === undefined || val === null || val === '') return '="—"';
        const cleaned = String(val).replace(/"/g, '""');
        return `="${cleaned}"`;
      };

      const formatCurrency = (val) => {
        const num = Number(val || 0);
        return `="₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}"`;
      };

      let csvContent = "\uFEFF"; // UTF-8 BOM

      // Header Row
      csvContent += "=== BHARTAM TRANSACTION REGISTRY ===\n";
      csvContent += `Date Filter Range,${formatText(txStartDate || 'Any Start')} to ${formatText(txEndDate || 'Any End')}\n`;
      csvContent += `Export Date,="${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} ${new Date().toLocaleTimeString('en-IN')}"\n\n`;

      csvContent += "Transaction ID,Student Name,Trainer Name,Course Name,Course Price,Commission Percentage,Admin Commission,Trainer Earnings,Payment Method,Payment Status,Transaction Date & Time\n";

      if (filteredList.length === 0) {
        csvContent += "No transactions matching selected date range found,,,,,,,,,,\n";
      } else {
        filteredList.forEach(p => {
          // Join student info
          const studentId = p.userId || p.studentId || p.learnerId || p.uid;
          const matchedStudent = studentId ? learnersList.find(l => l.id === studentId || l.uid === studentId) : null;
          const studentName = p.studentName || p.userName || p.name || matchedStudent?.fullName || matchedStudent?.name || '—';

          // Join course info
          const courseId = p.courseId || p.course_id;
          const matchedCourse = courseId ? coursesList.find(c => c.id === courseId) : null;
          const courseName = p.courseName || p.courseTitle || matchedCourse?.title || '—';

          // Join trainer info
          const trainerId = p.trainerId || p.trainerUid;
          const matchedTrainer = trainerId ? usersList.find(u => u.id === trainerId || u.uid === trainerId) : null;
          const trainerName = p.trainerName || matchedTrainer?.fullName || matchedTrainer?.name || matchedCourse?.trainerName || '—';

          // Financial breakdowns
          const coursePrice = getPurchaseAmount(p);
          const commission = typeof p.commission === 'number'
            ? p.commission
            : ((matchedCourse && typeof matchedCourse.commission === 'number') ? matchedCourse.commission : globalCommission);
          
          const adminCommission = (coursePrice * commission) / 100;
          const trainerEarnings = coursePrice - adminCommission;
          const paymentMethod = p.paymentMethod || p.method || 'Razorpay';
          const paymentStatus = p.status || 'Completed';

          // Date & Time Formatting (DD-MMM-YYYY HH:mm:ss)
          const dateVal = p.createdAt || p.purchasedAt || p.timestamp;
          let dateTimeStr = '—';
          if (dateVal) {
            const d = dateVal.seconds ? new Date(dateVal.seconds * 1000) : new Date(dateVal);
            const day = String(d.getDate()).padStart(2, '0');
            const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
            const month = months[d.getMonth()];
            const year = d.getFullYear();
            const hours = String(d.getHours()).padStart(2, '0');
            const minutes = String(d.getMinutes()).padStart(2, '0');
            const seconds = String(d.getSeconds()).padStart(2, '0');
            dateTimeStr = `${day}-${month}-${year} ${hours}:${minutes}:${seconds}`;
          }

          csvContent += `${formatText(p.id)},${formatText(studentName)},${formatText(trainerName)},${formatText(courseName)},${formatCurrency(coursePrice)},${formatText(commission + '%')},${formatCurrency(adminCommission)},${formatCurrency(trainerEarnings)},${formatText(paymentMethod)},${formatText(paymentStatus)},${formatText(dateTimeStr)}\n`;
        });
      }

      // Trigger browser download
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `bhartam_transactions_report_${txStartDate || 'all'}_to_${txEndDate || 'all'}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      alert("Failed to export transactions: " + err.message);
    }
  };

  // ── Audit Log & System Settings Handlers ──────────────────────────────
  const logAdminAction = async (category, action, target, details = '') => {
    const entry = {
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      category,
      action,
      target,
      details,
      actor: user?.fullName || user?.name || 'Super Admin',
      actorEmail: user?.email || 'bhartam123@gmail.com',
      createdAt: new Date().toISOString(),
    };
    setAuditLogsList(prev => {
      const next = [entry, ...prev].slice(0, 200);
      try {
        localStorage.setItem('bharatam_audit_logs', JSON.stringify(next));
      } catch (e) {
        console.warn('Failed to persist local audit logs:', e);
      }
      return next;
    });
    try {
      await addDoc(collection(db, 'bharatam_audit_logs'), {
        category: entry.category,
        action: entry.action,
        target: entry.target,
        details: entry.details,
        actor: entry.actor,
        actorEmail: entry.actorEmail,
        createdAt: entry.createdAt,
      });
    } catch (err) {
      console.warn('Firestore audit log write skipped:', err?.message);
    }
  };

  const handleUpdateUserRole = async (targetUser, newRole) => {
    if (!targetUser?.id || !newRole) return;
    setUpdatingUserRoleId(targetUser.id);
    const previousRole = targetUser.role || 'student';
    try {
      setUsersList(prev => prev.map(u => u.id === targetUser.id ? { ...u, role: newRole } : u));
      await updateDoc(doc(db, 'bharatam_users', targetUser.id), {
        role: newRole,
        updatedAt: new Date(),
      });
      await logAdminAction(
        'security',
        'Role Updated',
        targetUser.fullName || targetUser.name || targetUser.email || targetUser.id,
        `Changed role from "${previousRole}" to "${newRole}"`
      );
    } catch (err) {
      console.error('Failed to update user role:', err);
      alert('Failed to update user role: ' + err.message);
    } finally {
      setUpdatingUserRoleId(null);
    }
  };

  const handleClearCacheReset = async () => {
    setIsResettingCache(true);
    try {
      const cacheKeysToRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key !== 'eLearningUser') {
          cacheKeysToRemove.push(key);
        }
      }
      cacheKeysToRemove.forEach(k => localStorage.removeItem(k));

      if (typeof window !== 'undefined' && 'caches' in window) {
        const cacheNames = await window.caches.keys();
        await Promise.all(cacheNames.map(name => window.caches.delete(name)));
      }

      setBrokenAdIds({});
      setBackupStatus(null);
      setRestoreStatus(null);
      setSearchQuery('');
      setIsPromoDismissed(false);
      setLastBackupAt('');
      setAuditLogsList([]);

      await logAdminAction(
        'system',
        'Platform Cache Reset',
        'Browser & Local Cache',
        `Cleared ${cacheKeysToRemove.length} cached storage entries and reset temporary dashboard state.`
      );

      setIsResetCacheModalOpen(false);
      setCacheResetBanner('Platform cache and temporary data cleared successfully.');
      setTimeout(() => setCacheResetBanner(null), 5000);
    } catch (err) {
      console.error('Failed to clear cache:', err);
      alert('Failed to clear cache: ' + err.message);
    } finally {
      setIsResettingCache(false);
    }
  };

  const handleExportAuditLogs = (logs) => {
    try {
      let csv = '\uFEFFDate,Category,Action,Target,Actor,Details\n';
      logs.forEach(log => {
        const dt = log.createdAt?.seconds
          ? new Date(log.createdAt.seconds * 1000).toLocaleString('en-IN')
          : (log.createdAt ? new Date(log.createdAt).toLocaleString('en-IN') : '—');
        const esc = (v) => `"${String(v || '—').replace(/"/g, '""')}"`;
        csv += `${esc(dt)},${esc(log.category)},${esc(log.action)},${esc(log.target)},${esc(log.actor)},${esc(log.details)}\n`;
      });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `bhartam_audit_logs_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      alert('Failed to export audit logs: ' + err.message);
    }
  };

  // ── Backup & Restore Handlers ──────────────────────────────────────────
  const handleCreateBackup = async () => {
    setIsBackingUp(true);
    setBackupStatus(null);
    const result = await createBackup();
    if (result.success) {
       const nowIso = new Date().toISOString();
       setLastBackupAt(nowIso);
       try {
         localStorage.setItem('bharatam_last_backup_at', nowIso);
       } catch (e) {
         console.warn('Could not save backup timestamp:', e);
       }
       setBackupStatus({ type: 'success', message: `Backup created successfully at ${new Date().toLocaleString()}` });
       await logAdminAction('system', 'Data Backup Created', 'Full Platform Export', 'Downloaded full Firestore JSON backup');
    } else {
       setBackupStatus({ type: 'error', message: `Backup failed: ${result.error}` });
    }
    setIsBackingUp(false);
  };

  const handleRestoreBackup = async () => {
    if (!restoreFile) return;
    if (!confirm('Are you sure you want to restore data from this backup? Existing data will not be overwritten.')) return;
    
    setIsRestoring(true);
    setRestoreStatus(null);
    const result = await restoreBackup(restoreFile);
    if (result.success) {
       setRestoreStatus({ type: 'success', message: `Restore completed! Restored: ${result.restoredCount}, Skipped: ${result.skippedCount}` });
       setRestoreFile(null);
    } else {
       setRestoreStatus({ type: 'error', message: `Restore failed: ${result.error}` });
    }
    setIsRestoring(false);
  };

  // ── Support & FAQ Handlers ────────────────────────────────────────────
  const handleReplyQuery = async (queryId) => {
    if (!replyText.trim()) return;
    try {
      await updateDoc(doc(db, 'bharatam_support_queries', queryId), {
        answer: replyText.trim(),
        status: 'answered',
        answeredAt: new Date().toISOString(),
        answeredBy: user?.fullName || 'Support Team',
      });
      setReplyQueryId(null);
      setReplyText('');
    } catch (err) {
      console.error('Failed to reply:', err);
      alert('Failed to send reply: ' + err.message);
    }
  };

  const handleDeleteQuery = async (queryId) => {
    if (!confirm('Are you sure you want to delete this support query?')) return;
    try {
      await deleteDoc(doc(db, 'bharatam_support_queries', queryId));
      if (selectedQueryId === queryId) {
        setSelectedQueryId(null);
      }
    } catch (err) {
      console.error('Failed to delete query:', err);
      alert('Failed to delete query: ' + err.message);
    }
  };

  const handleToggleSolvedQuery = async (queryId, currentStatus) => {
    try {
      const nextStatus = currentStatus === 'solved' ? 'pending' : 'solved';
      await updateDoc(doc(db, 'bharatam_support_queries', queryId), {
        status: nextStatus
      });
    } catch (err) {
      console.error('Failed to update query status:', err);
      alert('Failed to update status: ' + err.message);
    }
  };

  const handleAddFaq = async () => {
    if (!newFaqForm.question.trim() || !newFaqForm.answer.trim()) return;
    try {
      await addDoc(collection(db, 'bharatam_faqs'), {
        question: newFaqForm.question.trim(),
        answer: newFaqForm.answer.trim(),
        category: newFaqForm.category || 'general',
        createdAt: new Date().toISOString(),
        clicks: 0
      });
      setNewFaqForm({ question: '', answer: '', category: 'general' });
      setIsFaqFormOpen(false);
    } catch (err) {
      console.error('Failed to add FAQ:', err);
      alert('Failed to add FAQ: ' + err.message);
    }
  };

  const handleDeleteFaq = async (faqId) => {
    if (!confirm('Delete this FAQ?')) return;
    try {
      await deleteDoc(doc(db, 'bharatam_faqs', faqId));
    } catch (err) {
      console.error('Failed to delete FAQ:', err);
      alert('Failed to delete FAQ: ' + err.message);
    }
  };
  // ─────────────────────────────────────────────────────────────────────

  const pendingCourses = coursesList.filter(c => c.status === 'Pending Review' || c.status === 'Pending' || c.status !== 'Approved');
  const approvedCourses = coursesList.filter(c => c.status === 'Approved');

  // Dynamic filtering - items that are pending (not approved)
  let pendingMedia = [];
  coursesList.forEach(course => {
    (course.videos || []).forEach(v => {
      const videoStatus = v.status || 'Pending';
      if (videoStatus !== 'Approved' && videoStatus !== 'active') {
        pendingMedia.push({ ...v, courseId: course.id, courseTitle: course.title, trainerName: course.trainerName, type: 'video' });
      }
    });
    (course.pdfs || []).forEach(p => {
      const pdfStatus = p.status || 'Pending';
      if (pdfStatus !== 'Approved' && pdfStatus !== 'active') {
        pendingMedia.push({ ...p, courseId: course.id, courseTitle: course.title, trainerName: course.trainerName, type: 'pdf' });
      }
    });
  });

  // Flatten all videos for the 'All' table view
  const allVideos = [];
  coursesList.forEach(course => {
    (course.videos || []).forEach(v => {
      allVideos.push({
        ...v,
        courseId: course.id,
        courseTitle: course.title,
        trainerName: course.trainerName,
      });
    });
  });

  // Approved media (videos/pdf) - items that are approved
  const approvedMedia = [];
  coursesList.forEach(course => {
    (course.videos || []).forEach(v => {
      const videoStatus = v.status || 'Pending';
      if (videoStatus === 'Approved' || videoStatus === 'active') {
        approvedMedia.push({ ...v, courseId: course.id, courseTitle: course.title, trainerName: course.trainerName, type: 'video' });
      }
    });
    (course.pdfs || []).forEach(p => {
      const pdfStatus = p.status || 'Pending';
      if (pdfStatus === 'Approved' || pdfStatus === 'active') {
        approvedMedia.push({ ...p, courseId: course.id, courseTitle: course.title, trainerName: course.trainerName, type: 'pdf' });
      }
    });
  });

  // Unified List Mappings for Unified Approvals Table
  const formatDate = (dateVal) => {
    if (!dateVal) return '';
    try {
      const d = dateVal.seconds ? new Date(dateVal.seconds * 1000) : new Date(dateVal);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch { return ''; }
  };

  const formatStatus = (s) => {
    if (!s) return 'Pending';
    const str = String(s || '');
    if (str.toLowerCase() === 'active') return 'Approved';
    return str.split('_').map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
  };

  const getNextMediaOrder = (items = []) => {
    const maxOrder = items.reduce((max, item) => {
      const order = Number(item?.order || 0);
      return Number.isFinite(order) && order > max ? order : max;
    }, 0);
    return Math.max(maxOrder, items.length) + 1;
  };

  const getNextOrderForSelectedMedia = () => {
    const course = coursesList.find(c => c.id === newMediaForm.courseId);
    if (!course) return '';
    const mediaKey = newMediaForm.type === 'video' ? 'videos' : 'pdfs';
    return getNextMediaOrder(course[mediaKey] || []);
  };

  const isApprovedStatus = (s) => {
    const v = (s || '').toString().toLowerCase();
    return v === 'approved' || v === 'active';
  };

  const mapCourseToUnified = (c) => ({
    id: c.id,
    unifiedType: 'course',
    typeLabel: 'Course',
    title: c.title,
    courseId: c.id,
    courseTitle: '',
    trainerName: c.trainerName || 'Unknown',
    price: c.price === 'Free' || c.price === '0' || !c.price ? 'Free' : `₹${c.price}`,
    category: c.subject || c.category || 'General',
    thumbnail: c.thumbnail || '',
    previewUrl: '',
    status: c.status || 'Pending',
    createdAt: c.createdAt || '',
    originalItem: c
  });

  const mapMediaToUnified = (m, course) => ({
    id: m.id,
    unifiedType: m.contentType === 'pdf' || m.type === 'pdf' ? 'pdf' : 'video',
    typeLabel: m.contentType === 'pdf' || m.type === 'pdf' ? 'PDF' : 'Video',
    title: m.title || m.fileName || '',
    courseId: course.id,
    courseTitle: course.title,
    trainerName: course.trainerName || 'Unknown',
    price: m.price === 'Free' || m.price === '0' || !m.price ? 'Free' : `₹${m.price}`,
    category: course.subject || course.category || 'General',
    thumbnail: course.thumbnail || '',
    previewUrl: m.url || m.storageUrl || '',
    status: m.status || 'Pending',
    createdAt: m.addedAt || m.createdAt || '',
    originalItem: m
  });

  const allUnified = [];
  coursesList.forEach(course => {
    allUnified.push(mapCourseToUnified(course));
    (course.videos || []).forEach(v => allUnified.push(mapMediaToUnified(v, course)));
    (course.pdfs || []).forEach(p => allUnified.push(mapMediaToUnified(p, course)));
  });

  const pendingUnified = allUnified.filter(item => {
    const itemStatus = item.status || 'Pending';
    return itemStatus !== 'Approved' && itemStatus !== 'active';
  });

  const approvedUnified = allUnified.filter(item => {
    const itemStatus = item.status || 'Pending';
    return itemStatus === 'Approved' || itemStatus === 'active';
  });

  const filterUnifiedList = (list) => {
    if (!searchQuery) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(item =>
      (item.title || '').toLowerCase().includes(q) ||
      (item.courseTitle || '').toLowerCase().includes(q) ||
      (item.trainerName || '').toLowerCase().includes(q) ||
      (item.typeLabel || '').toLowerCase().includes(q) ||
      (item.category || '').toLowerCase().includes(q)
    );
  };


  const renderUnifiedTable = (items, emptyMessage) => {
    const filteredItems = filterUnifiedList(items);

    return (
      <div className="w-full overflow-x-auto bg-white rounded-2xl border border-gray-100 shadow-sm">
        <table className="min-w-[900px] w-full">
          <thead>
            <tr className="bg-gray-50/80">
              <th className="text-left text-[11px] font-bold text-gray-400 uppercase tracking-wider px-5 py-3.5 first:rounded-tl-2xl">Content</th>
              <th className="text-left text-[11px] font-bold text-gray-400 uppercase tracking-wider px-4 py-3.5">Trainer</th>
              <th className="text-left text-[11px] font-bold text-gray-400 uppercase tracking-wider px-4 py-3.5">Category</th>
              <th className="text-left text-[11px] font-bold text-gray-400 uppercase tracking-wider px-4 py-3.5">Price</th>
              <th className="text-left text-[11px] font-bold text-gray-400 uppercase tracking-wider px-4 py-3.5">Status</th>
              <th className="text-right text-[11px] font-bold text-gray-400 uppercase tracking-wider px-5 py-3.5 last:rounded-tr-2xl">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filteredItems.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-20 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <BookOpen className="w-8 h-8 text-gray-200" />
                    <p className="text-gray-400 font-semibold text-sm">{emptyMessage}</p>
                  </div>
                </td>
              </tr>
            ) : (
              filteredItems.map((item, idx) => {
                const isCourse = item.unifiedType === 'course';
                const isVideo = item.unifiedType === 'video';
                const isPdf = item.unifiedType === 'pdf';
                const dateStr = formatDate(item.createdAt);

                return (
                  <tr key={`${item.unifiedType}-${item.id}`} className="hover:bg-orange-50/30 transition-colors group">
                    {/* Content — Type badge + Title + Course */}
                    <td className="px-5 py-4 align-middle">
                      <div className="flex items-center gap-3">
                        {/* Thumbnail / Icon */}
                        <div className="flex-shrink-0">
                          {isCourse ? (
                            item.thumbnail ? (
                              <img src={item.thumbnail} alt="" className="w-10 h-10 rounded-xl object-cover border border-gray-100" />
                            ) : (
                              <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center border border-blue-100">
                                <BookOpen className="w-4.5 h-4.5 text-blue-400" />
                              </div>
                            )
                          ) : isVideo ? (
                            item.previewUrl ? (
                              <div
                                onClick={() => openPreview(item.previewUrl, item.title)}
                                className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center border border-purple-100 cursor-pointer hover:bg-purple-100 transition-colors"
                              >
                                <Video className="w-4.5 h-4.5 text-purple-500" />
                              </div>
                            ) : (
                              <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center border border-purple-100">
                                <Video className="w-4.5 h-4.5 text-purple-400" />
                              </div>
                            )
                          ) : (
                            item.previewUrl ? (
                              <button onClick={() => openPreview(item.previewUrl, item.title)} className="block">
                                <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center border border-rose-100 hover:bg-rose-100 transition-colors">
                                  <FileText className="w-4.5 h-4.5 text-rose-500" />
                                </div>
                              </button>
                            ) : (
                              <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center border border-rose-100">
                                <FileText className="w-4.5 h-4.5 text-rose-400" />
                              </div>
                            )
                          )}
                        </div>
                        {/* Text Info */}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider rounded ${isCourse ? 'bg-blue-100 text-blue-600' :
                                isVideo ? 'bg-purple-100 text-purple-600' :
                                  'bg-rose-100 text-rose-600'
                              }`}>
                              {item.typeLabel}
                            </span>
                            {dateStr && (
                              <span className="text-[10px] text-gray-300 font-medium">{dateStr}</span>
                            )}
                          </div>
                          <p className="text-sm font-bold text-gray-800 truncate max-w-[260px]" title={item.title}>
                            {item.title}
                          </p>
                          {!isCourse && item.courseTitle && (
                            <p className="text-[11px] text-gray-400 font-medium truncate max-w-[240px]" title={item.courseTitle}>
                              in {item.courseTitle}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Trainer */}
                    <td className="px-4 py-4 align-middle">
                      <span className="text-sm font-semibold text-gray-600">{item.trainerName}</span>
                    </td>

                    {/* Category */}
                    <td className="px-4 py-4 align-middle">
                      <span className="px-2.5 py-1 bg-orange-50 text-orange-600 text-[10px] font-bold uppercase tracking-wider rounded-md">
                        {item.category}
                      </span>
                    </td>

                    {/* Price */}
                    <td className="px-4 py-4 align-middle">
                      <span className={`text-sm font-bold ${item.price === 'Free' ? 'text-emerald-500' : 'text-gray-800'}`}>
                        {item.price}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-4 align-middle">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-full ${isApprovedStatus(item.status) ? 'bg-emerald-50 text-emerald-600' : item.status === 'Rejected' ? 'bg-red-50 text-red-500' : 'bg-amber-50 text-amber-600'}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${isApprovedStatus(item.status) ? 'bg-emerald-500' : item.status === 'Rejected' ? 'bg-red-500' : 'bg-amber-500'}`}></span>
                        {formatStatus(item.status)}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-4 align-middle">
                      <div className="flex justify-end items-center gap-2">
                        {(!isApprovedStatus(item.status)) && (
                          <button
                            onClick={() => isCourse ? handleCourseStatus(item.id, 'Approved') : handleMediaStatus(item.courseId, item.id, item.unifiedType, 'Approved')}
                            className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold shadow-sm transition-all active:scale-95"
                          >
                            Approve
                          </button>
                        )}
                        {(!isApprovedStatus(item.status) && (item.status || '').toString().toLowerCase() !== 'rejected') && (
                          <button
                            onClick={() => isCourse ? handleCourseStatus(item.id, 'Rejected') : handleMediaStatus(item.courseId, item.id, item.unifiedType, 'Rejected')}
                            className="px-3.5 py-1.5 bg-white border border-red-200 text-red-500 hover:bg-red-50 rounded-lg text-xs font-bold transition-all active:scale-95"
                          >
                            Reject
                          </button>
                        )}
                        {(isApprovedStatus(item.status)) && (
                          <button
                            onClick={() => isCourse ? handleCourseStatus(item.id, 'Pending Review') : handleMediaStatus(item.courseId, item.id, item.unifiedType, 'Pending Review')}
                            className="px-3.5 py-1.5 bg-white border border-amber-200 text-amber-600 hover:bg-amber-50 rounded-lg text-xs font-bold transition-all active:scale-95"
                          >
                            Revoke
                          </button>
                        )}
                        {!isCourse && (
                          <button
                            onClick={() => handleRemoveMedia(item.courseId, item.id, item.unifiedType)}
                            className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                            title="Remove"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    );
  };

  // Render courses with expandable media lists for easier Superadmin review
  const renderCourseApprovalList = (coursesToRender, emptyMessage) => {
    if (!coursesToRender || coursesToRender.length === 0) {
      return (
        <div className="w-full overflow-x-auto bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center text-gray-400 font-bold">
          {emptyMessage}
        </div>
      );
    }

    return (
      <div className="w-full overflow-x-auto bg-white rounded-2xl border border-gray-100 shadow-sm">
        <table className="min-w-full">
          <thead>
            <tr className="bg-gray-50">
              <th className="text-left text-xs font-bold text-gray-400 uppercase px-4 py-3">Course</th>
              <th className="text-left text-xs font-bold text-gray-400 uppercase px-4 py-3">Trainer</th>
              <th className="text-left text-xs font-bold text-gray-400 uppercase px-4 py-3">Category</th>
              <th className="text-left text-xs font-bold text-gray-400 uppercase px-4 py-3">Price</th>
              <th className="text-left text-xs font-bold text-gray-400 uppercase px-4 py-3">Media Type</th>
              <th className="text-left text-xs font-bold text-gray-400 uppercase px-4 py-3">Title</th>
              <th className="text-left text-xs font-bold text-gray-400 uppercase px-4 py-3">Added</th>
              <th className="text-left text-xs font-bold text-gray-400 uppercase px-4 py-3">Status</th>
              <th className="text-right text-xs font-bold text-gray-400 uppercase px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {coursesToRender.map(course => {
              const mediaRows = [
                ...(course.videos || []).map(m => ({ ...m, mediaType: 'video' })),
                ...(course.pdfs || []).map(m => ({ ...m, mediaType: 'pdf' })),
                ...(course.achievements || []).map(m => ({ ...m, mediaType: 'achievement' }))
              ];
              const rowSpan = Math.max(1, mediaRows.length);

              if (mediaRows.length === 0) {
                return (
                  <tr key={`course-${course.id}`} className="border-t">
                    <td className="px-4 py-3 font-bold">{course.title}</td>
                    <td className="px-4 py-3">{course.trainerName || 'Unknown'}</td>
                    <td className="px-4 py-3"><span className="px-2 py-1 bg-orange-50 text-orange-600 text-[10px] font-bold uppercase rounded">{course.subject || course.category || 'General'}</span></td>
                    <td className="px-4 py-3">{course.price === 'Free' ? 'Free' : (course.price ? `₹${course.price}` : '—')}</td>
                    <td className="px-4 py-3 text-sm text-gray-400">—</td>
                    <td className="px-4 py-3 text-sm text-gray-700">—</td>
                    <td className="px-4 py-3 text-sm text-gray-400">—</td>
                    <td className="px-4 py-3"><span className={`inline-flex items-center gap-2 text-[11px] font-bold px-2 py-1 rounded-full ${isApprovedStatus(course.status) ? 'bg-emerald-50 text-emerald-600' : (course.status === 'Rejected' ? 'bg-red-50 text-red-500' : 'bg-amber-50 text-amber-600')}`}>{formatStatus(course.status)}</span></td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => handleApproveCourseAndAllMedia(course.id, true)} className="px-3 py-1 bg-emerald-600 text-white rounded text-xs font-bold mr-2">Approve All</button>
                      <button onClick={() => handleApproveCourseAndAllMedia(course.id, false)} className="px-3 py-1 bg-white border border-red-200 text-red-500 rounded text-xs font-bold">Reject All</button>
                    </td>
                  </tr>
                );
              }

              return (
                <>
                  {mediaRows.map((m, idx) => (
                    <tr key={`${course.id}-${m.id}`} className={`border-t ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                      {idx === 0 && (
                        <td rowSpan={rowSpan} className="px-4 py-3 font-bold align-top">{course.title}</td>
                      )}
                      {idx === 0 && (
                        <td rowSpan={rowSpan} className="px-4 py-3 align-top">{course.trainerName || 'Unknown'}</td>
                      )}
                      {idx === 0 && (
                        <td rowSpan={rowSpan} className="px-4 py-3 align-top"><span className="px-2 py-1 bg-orange-50 text-orange-600 text-[10px] font-bold uppercase rounded">{course.subject || course.category || 'General'}</span></td>
                      )}
                      {idx === 0 && (
                        <td rowSpan={rowSpan} className="px-4 py-3 align-top">{course.price === 'Free' ? 'Free' : (course.price ? `₹${course.price}` : '—')}</td>
                      )}

                      <td className="px-4 py-3 text-sm font-bold">{m.mediaType.toUpperCase()}</td>
                      <td className="px-4 py-3 text-sm text-gray-700">{m.title}</td>
                      <td className="px-4 py-3 text-sm text-gray-400">{m.addedAt}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-2 text-[11px] font-bold px-2 py-1 rounded-full ${isApprovedStatus(m.status) ? 'bg-emerald-50 text-emerald-600' : (m.status === 'Rejected' ? 'bg-red-50 text-red-500' : 'bg-amber-50 text-amber-600')}`}>
                          <span className={`w-2 h-2 rounded-full ${isApprovedStatus(m.status) ? 'bg-emerald-500' : (m.status === 'Rejected' ? 'bg-red-500' : 'bg-amber-500')}`}></span>
                          {formatStatus(m.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {m.mediaType === 'video' ? (
                            <button onClick={() => openPreview(m.url, m.title)} className="px-3 py-1 bg-blue-50 text-blue-600 rounded text-xs font-bold">Preview</button>
                          ) : (
                            <button onClick={() => openPreview(m.url, m.title)} className="px-3 py-1 bg-gray-50 text-gray-600 rounded text-xs font-bold">Open</button>
                          )}
                          {m.status !== 'Approved' && m.url && m.url !== '' && <button onClick={() => handleMediaStatus(course.id, m.id, m.mediaType, 'Approved')} className="px-3 py-1 bg-emerald-500 text-white rounded text-xs font-bold">Approve</button>}
                          {m.status !== 'Rejected' && <button onClick={() => handleMediaStatus(course.id, m.id, m.mediaType, 'Rejected')} className="px-3 py-1 bg-white border border-red-200 text-red-500 rounded text-xs font-bold">Reject</button>}
                          <button onClick={() => handleRemoveMedia(course.id, m.id, m.mediaType)} className="px-2 py-1 text-gray-400 hover:text-red-500">Remove</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  const renderGroupedCourseApprovalList = (coursesToRender, emptyMessage) => {
    if (!coursesToRender || coursesToRender.length === 0) {
      return (
        <div className="w-full bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center">
          <BookOpen className="w-9 h-9 text-gray-200 mx-auto mb-3" />
          <p className="text-gray-400 font-bold">{emptyMessage}</p>
        </div>
      );
    }

    const getCourseCategory = (course) => course.subject || course.category || 'General';
    const getCoursePrice = (course) => (
      course.price === 'Free' ? 'Free' : (course.price ? `₹${course.price}` : '-')
    );
    const getCourseMediaRows = (course) => [
      ...(course.videos || []).map(m => ({ ...m, mediaType: 'video' })),
      ...(course.pdfs || []).map(m => ({ ...m, mediaType: 'pdf' })),
      ...(course.achievements || []).map(m => ({ ...m, mediaType: 'achievement' }))
    ];

    const categoryGroups = Object.entries(
      coursesToRender.reduce((groups, course) => {
        const category = getCourseCategory(course);
        if (!groups[category]) groups[category] = [];
        groups[category].push(course);
        return groups;
      }, {})
    )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([category, courses]) => {
        const mediaCount = courses.reduce((total, course) => total + getCourseMediaRows(course).length, 0);
        const pendingCount = courses.filter(course => {
          const mediaRows = getCourseMediaRows(course);
          return !isApprovedStatus(course.status) || mediaRows.some(m => !isApprovedStatus(m.status));
        }).length;
        const approvedCount = courses.filter(course => {
          const mediaRows = getCourseMediaRows(course);
          return isApprovedStatus(course.status) && mediaRows.every(m => isApprovedStatus(m.status));
        }).length;

        return { category, courses, mediaCount, pendingCount, approvedCount };
      });

    const handleCategoryDecision = async (courses, approve = true) => {
      const proceed = confirm(`Are you sure you want to ${approve ? 'approve' : 'reject'} all courses in this category group?`);
      if (!proceed) return;
      for (const course of courses) {
        await handleApproveCourseAndAllMedia(course.id, approve);
      }
    };

    return (
      <div className="space-y-5">
        {categoryGroups.map(group => (
          <section key={group.category} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 px-5 py-4 bg-gray-50/70 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h5 className="text-base font-black text-gray-900">{group.category}</h5>
                  <p className="text-xs font-semibold text-gray-400">
                    {group.courses.length} course{group.courses.length === 1 ? '' : 's'} · {group.mediaCount} material{group.mediaCount === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-600 text-[11px] font-bold">
                  {group.pendingCount} Pending
                </span>
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-600 text-[11px] font-bold">
                  {group.approvedCount} Approved
                </span>
                <button onClick={() => handleCategoryDecision(group.courses, true)} className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold shadow-sm">
                  Approve Group
                </button>
                <button onClick={() => handleCategoryDecision(group.courses, false)} className="px-3 py-1.5 bg-white border border-red-200 text-red-500 rounded-lg text-xs font-bold">
                  Reject Group
                </button>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <table className="min-w-[980px] w-full">
                <thead>
                  <tr className="bg-white">
                    <th className="text-left text-[11px] font-bold text-gray-400 uppercase tracking-wider px-5 py-3">Course</th>
                    <th className="text-left text-[11px] font-bold text-gray-400 uppercase tracking-wider px-4 py-3">Trainer</th>
                    <th className="text-left text-[11px] font-bold text-gray-400 uppercase tracking-wider px-4 py-3">Price</th>
                    <th className="text-left text-[11px] font-bold text-gray-400 uppercase tracking-wider px-4 py-3">Material</th>
                    <th className="text-left text-[11px] font-bold text-gray-400 uppercase tracking-wider px-4 py-3">Added</th>
                    <th className="text-left text-[11px] font-bold text-gray-400 uppercase tracking-wider px-4 py-3">Status</th>
                    <th className="text-right text-[11px] font-bold text-gray-400 uppercase tracking-wider px-5 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {group.courses.map(course => {
                    const mediaRows = getCourseMediaRows(course);
                    const rowSpan = Math.max(1, mediaRows.length);

                    if (mediaRows.length === 0) {
                      return (
                        <tr key={`course-${course.id}`} className="hover:bg-orange-50/20 transition-colors">
                          <td className="px-5 py-4">
                            <p className="text-sm font-black text-gray-800">{course.title}</p>
                            <p className="text-[11px] font-semibold text-gray-400">Course only</p>
                          </td>
                          <td className="px-4 py-4 text-sm font-semibold text-gray-600">{course.trainerName || 'Unknown'}</td>
                          <td className="px-4 py-4 text-sm font-bold text-gray-800">{getCoursePrice(course)}</td>
                          <td className="px-4 py-4 text-sm text-gray-400">No material</td>
                          <td className="px-4 py-4 text-sm text-gray-400">-</td>
                          <td className="px-4 py-4">
                            <span className={`inline-flex items-center gap-2 text-[11px] font-bold px-2 py-1 rounded-full ${isApprovedStatus(course.status) ? 'bg-emerald-50 text-emerald-600' : (course.status === 'Rejected' ? 'bg-red-50 text-red-500' : 'bg-amber-50 text-amber-600')}`}>
                              <span className={`w-2 h-2 rounded-full ${isApprovedStatus(course.status) ? 'bg-emerald-500' : (course.status === 'Rejected' ? 'bg-red-500' : 'bg-amber-500')}`}></span>
                              {formatStatus(course.status)}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <button onClick={() => handleApproveCourseAndAllMedia(course.id, true)} className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold mr-2">Approve All</button>
                            <button onClick={() => handleApproveCourseAndAllMedia(course.id, false)} className="px-3 py-1.5 bg-white border border-red-200 text-red-500 rounded-lg text-xs font-bold">Reject All</button>
                          </td>
                        </tr>
                      );
                    }

                    return mediaRows.map((m, idx) => (
                      <tr key={`${course.id}-${m.id}`} className="hover:bg-orange-50/20 transition-colors">
                        {idx === 0 && (
                          <td rowSpan={rowSpan} className="px-5 py-4 align-top">
                            <p className="text-sm font-black text-gray-800">{course.title}</p>
                            <p className="text-[11px] font-semibold text-gray-400">{mediaRows.length} material{mediaRows.length === 1 ? '' : 's'}</p>
                          </td>
                        )}
                        {idx === 0 && (
                          <td rowSpan={rowSpan} className="px-4 py-4 align-top text-sm font-semibold text-gray-600">{course.trainerName || 'Unknown'}</td>
                        )}
                        {idx === 0 && (
                          <td rowSpan={rowSpan} className="px-4 py-4 align-top text-sm font-bold text-gray-800">{getCoursePrice(course)}</td>
                        )}
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2">
                            <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-wider ${m.mediaType === 'video' ? 'bg-purple-50 text-purple-600' : 'bg-rose-50 text-rose-600'}`}>
                              {m.mediaType === 'video' ? <Video className="w-3 h-3" /> : <FileText className="w-3 h-3" />}
                              {m.mediaType}
                            </span>
                            <span className="text-sm font-semibold text-gray-700">{m.title || m.fileName || 'Untitled'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-sm text-gray-400">{formatDate(m.addedAt || m.createdAt)}</td>
                        <td className="px-4 py-4">
                          <span className={`inline-flex items-center gap-2 text-[11px] font-bold px-2 py-1 rounded-full ${isApprovedStatus(m.status) ? 'bg-emerald-50 text-emerald-600' : (m.status === 'Rejected' ? 'bg-red-50 text-red-500' : 'bg-amber-50 text-amber-600')}`}>
                            <span className={`w-2 h-2 rounded-full ${isApprovedStatus(m.status) ? 'bg-emerald-500' : (m.status === 'Rejected' ? 'bg-red-500' : 'bg-amber-500')}`}></span>
                            {formatStatus(m.status)}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {m.mediaType === 'video' ? (
                              <button onClick={() => openPreview(m.url, m.title)} className="px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg text-xs font-bold">Preview</button>
                            ) : (
                              <button onClick={() => openPreview(m.url, m.title)} className="px-3 py-1.5 bg-gray-50 text-gray-600 rounded-lg text-xs font-bold">Open</button>
                            )}
                            {m.status !== 'Approved' && m.url && m.url !== '' && <button onClick={() => handleMediaStatus(course.id, m.id, m.mediaType, 'Approved')} className="px-3 py-1.5 bg-emerald-500 text-white rounded-lg text-xs font-bold">Approve</button>}
                            {m.status !== 'Rejected' && <button onClick={() => handleMediaStatus(course.id, m.id, m.mediaType, 'Rejected')} className="px-3 py-1.5 bg-white border border-red-200 text-red-500 rounded-lg text-xs font-bold">Reject</button>}
                            <button onClick={() => handleRemoveMedia(course.id, m.id, m.mediaType)} className="px-2 py-1 text-gray-400 hover:text-red-500">Remove</button>
                            {idx === 0 && (
                              <button onClick={() => handleApproveCourseAndAllMedia(course.id, true)} className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold">Approve All</button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ));
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    );
  };

  const renderSimpleGroupedCourseApprovalList = (coursesToRender, emptyMessage) => {
    if (!coursesToRender || coursesToRender.length === 0) {
      return (
        <div className="w-full bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center">
          <BookOpen className="w-9 h-9 text-gray-200 mx-auto mb-3" />
          <p className="text-gray-400 font-bold">{emptyMessage}</p>
        </div>
      );
    }

    const uniqueCourses = Array.from(
      new Map(coursesToRender.map(course => [
        course.id || `${course.trainerName || 'Unknown'}-${course.title}-${course.subject || course.category || 'General'}`,
        course
      ])).values()
    );

    const categoryGroups = Object.entries(
      uniqueCourses.reduce((groups, course) => {
        const category = course.subject || course.category || 'General';
        if (!groups[category]) groups[category] = [];
        groups[category].push(course);
        return groups;
      }, {})
    ).sort(([a], [b]) => a.localeCompare(b));

    const getCoursePrice = (course) => (
      course.price === 'Free' ? 'Free' : (course.price ? `₹${course.price}` : '-')
    );
    const getCourseMaterials = (course) => [
      ...(course.videos || []).map(item => ({ ...item, materialType: 'Video' })),
      ...(course.pdfs || []).map(item => ({ ...item, materialType: 'PDF' }))
    ];
    const getTrainerName = (course) => course.trainerName || course.trainer || 'Unknown';
    let serialNumber = 0;

    return (
      <div className="space-y-5">
        {categoryGroups.map(([category, courses]) => (
          <section key={category} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between gap-4 px-5 py-4 bg-gray-50/70 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h5 className="text-base font-black text-gray-900">{category}</h5>
                  <p className="text-xs font-semibold text-gray-400">{courses.length} course{courses.length === 1 ? '' : 's'}</p>
                </div>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <table className="min-w-[760px] w-full">
                <thead>
                  <tr className="bg-white">
                    <th className="text-left text-[11px] font-bold text-gray-400 uppercase tracking-wider px-5 py-3">Trainer Name</th>
                    <th className="text-left text-[11px] font-bold text-gray-400 uppercase tracking-wider px-4 py-3">Course Name</th>
                    <th className="text-left text-[11px] font-bold text-gray-400 uppercase tracking-wider px-4 py-3">Price</th>
                    <th className="text-left text-[11px] font-bold text-gray-400 uppercase tracking-wider px-4 py-3">Status</th>
                    <th className="text-right text-[11px] font-bold text-gray-400 uppercase tracking-wider px-5 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {courses.map(course => {
                    const courseKey = course.id || `${course.trainerName}-${course.title}`;
                    const isExpanded = expandedCourseId === courseKey;
                    const materials = getCourseMaterials(course);

                    return (
                      <>
                        <tr key={courseKey} className="hover:bg-orange-50/20 transition-colors">
                          <td className="px-5 py-4 text-sm font-semibold text-gray-700">{course.trainerName || 'Unknown'}</td>
                          <td className="px-4 py-4">
                            <button
                              onClick={() => setExpandedCourseId(isExpanded ? null : courseKey)}
                              className="text-sm font-black text-orange-600 hover:text-orange-700 hover:underline"
                            >
                              {course.title}
                            </button>
                          </td>
                          <td className="px-4 py-4 text-sm font-bold text-gray-800">{getCoursePrice(course)}</td>
                          <td className="px-4 py-4">
                            <span className={`inline-flex items-center gap-2 text-[11px] font-bold px-2 py-1 rounded-full ${isApprovedStatus(course.status) ? 'bg-emerald-50 text-emerald-600' : (course.status === 'Rejected' ? 'bg-red-50 text-red-500' : 'bg-amber-50 text-amber-600')}`}>
                              <span className={`w-2 h-2 rounded-full ${isApprovedStatus(course.status) ? 'bg-emerald-500' : (course.status === 'Rejected' ? 'bg-red-500' : 'bg-amber-500')}`}></span>
                              {formatStatus(course.status)}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <button onClick={() => handleApproveCourseAndAllMedia(course.id, true)} className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold mr-2">Approve</button>
                            <button onClick={() => handleApproveCourseAndAllMedia(course.id, false)} className="px-3 py-1.5 bg-white border border-red-200 text-red-500 rounded-lg text-xs font-bold">Reject</button>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr key={`${courseKey}-details`} className="bg-orange-50/20">
                            <td colSpan={5} className="px-5 py-4">
                              <div className="rounded-xl border border-orange-100 bg-white overflow-hidden">
                                <div className="px-4 py-3 border-b border-gray-100">
                                  <h6 className="text-sm font-black text-gray-900">{course.title} Details</h6>
                                </div>
                                <table className="w-full min-w-[640px]">
                                  <thead>
                                    <tr className="bg-gray-50">
                                      <th className="text-left text-[10px] font-bold text-gray-400 uppercase px-4 py-2">Type</th>
                                      <th className="text-left text-[10px] font-bold text-gray-400 uppercase px-4 py-2">Title</th>
                                      <th className="text-left text-[10px] font-bold text-gray-400 uppercase px-4 py-2">Added</th>
                                      <th className="text-left text-[10px] font-bold text-gray-400 uppercase px-4 py-2">Status</th>
                                      <th className="text-right text-[10px] font-bold text-gray-400 uppercase px-4 py-2">Action</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-50">
                                    {materials.length === 0 ? (
                                      <tr>
                                        <td colSpan={5} className="px-4 py-5 text-center text-sm font-semibold text-gray-400">No course material added.</td>
                                      </tr>
                                    ) : materials.map(material => (
                                      <tr key={material.id || material.title}>
                                        <td className="px-4 py-3 text-sm font-bold text-gray-700">{material.materialType}</td>
                                        <td className="px-4 py-3 text-sm text-gray-700">{material.title || material.fileName || 'Untitled'}</td>
                                        <td className="px-4 py-3 text-sm text-gray-400">{formatDate(material.addedAt || material.createdAt)}</td>
                                        <td className="px-4 py-3">
                                          <span className={`inline-flex items-center gap-2 text-[11px] font-bold px-2 py-1 rounded-full ${isApprovedStatus(material.status) ? 'bg-emerald-50 text-emerald-600' : (material.status === 'Rejected' ? 'bg-red-50 text-red-500' : 'bg-amber-50 text-amber-600')}`}>
                                            <span className={`w-2 h-2 rounded-full ${isApprovedStatus(material.status) ? 'bg-emerald-500' : (material.status === 'Rejected' ? 'bg-red-500' : 'bg-amber-500')}`}></span>
                                            {formatStatus(material.status)}
                                          </span>
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                          <button onClick={() => openPreview(material.url || material.storageUrl || material.bunnyVideoId, material.title || material.fileName, material.materialType.toLowerCase())} className="px-3 py-1.5 bg-gray-50 text-gray-600 rounded-lg text-xs font-bold">Open</button>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    );
  };

  const renderTableGroupedCourseApprovalList = (coursesToRender, emptyMessage) => {
    if (!coursesToRender || coursesToRender.length === 0) {
      return (
        <div className="w-full bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center">
          <BookOpen className="w-9 h-9 text-gray-200 mx-auto mb-3" />
          <p className="text-gray-400 font-bold">{emptyMessage}</p>
        </div>
      );
    }

    const uniqueCourses = Array.from(
      new Map(coursesToRender.map(course => [
        course.id || `${course.trainerName || 'Unknown'}-${course.title}-${course.subject || course.category || 'General'}`,
        course
      ])).values()
    );

    const getCoursePrice = (course) => (
      course.price === 'Free' ? 'Free' : (course.price ? course.price : '-')
    );
    const getCourseCategory = (course) => course.subject || course.category || 'General';
    const getTrainerName = (course) => course.trainerName || course.trainer || 'Unknown';
    const getCourseMaterials = (course) => [
      ...(course.videos || []).map(item => ({ ...item, materialType: 'Video' })),
      ...(course.pdfs || []).map(item => ({ ...item, materialType: 'PDF' }))
    ];

    const sortedCourses = [...uniqueCourses].sort((a, b) => {
      const categoryCompare = getCourseCategory(a).localeCompare(getCourseCategory(b));
      if (categoryCompare !== 0) return categoryCompare;
      const trainerCompare = getTrainerName(a).localeCompare(getTrainerName(b));
      if (trainerCompare !== 0) return trainerCompare;
      return (a.title || '').localeCompare(b.title || '');
    });
    const coursesPerPage = 5;
    const totalPages = Math.max(1, Math.ceil(sortedCourses.length / coursesPerPage));
    const safeCoursePage = Math.min(coursePage, totalPages);
    const startIndex = (safeCoursePage - 1) * coursesPerPage;
    const paginatedCourses = sortedCourses.slice(startIndex, startIndex + coursesPerPage);

    return (
      <div className="w-full overflow-hidden bg-white rounded-xl border border-slate-200 shadow-sm">
        <div className="w-full overflow-hidden">
          <table className="w-full table-fixed">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="w-[6%] text-left text-[10px] lg:text-[11px] font-black text-slate-500 uppercase px-3 lg:px-5 py-3.5">Sr No</th>
                <th className="w-[13%] text-left text-[10px] lg:text-[11px] font-black text-slate-500 uppercase px-3 lg:px-4 py-3.5">Trainer</th>
                <th className="w-[17%] text-left text-[10px] lg:text-[11px] font-black text-slate-500 uppercase px-3 lg:px-4 py-3.5">Course</th>
                <th className="w-[18%] text-left text-[10px] lg:text-[11px] font-black text-slate-500 uppercase px-3 lg:px-4 py-3.5">Category</th>
                <th className="w-[7%] text-left text-[10px] lg:text-[11px] font-black text-slate-500 uppercase px-3 lg:px-4 py-3.5">Price</th>
                <th className="w-[12%] text-left text-[10px] lg:text-[11px] font-black text-slate-500 uppercase px-3 lg:px-4 py-3.5">Status</th>
                <th className="w-[6%] text-center text-[10px] lg:text-[11px] font-black text-slate-500 uppercase px-3 lg:px-4 py-3.5">View</th>
                <th className="w-[21%] text-right text-[10px] lg:text-[11px] font-black text-slate-500 uppercase px-3 lg:px-5 py-3.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {paginatedCourses.map((course, index) => {
                const courseKey = course.id || `${getTrainerName(course)}-${course.title}`;
                const materials = getCourseMaterials(course);
                const category = getCourseCategory(course);

                return (
                  <Fragment key={courseKey}>
                    <tr className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-3 lg:px-5 py-4 text-sm font-black text-slate-500">{startIndex + index + 1}</td>
                      <td className="px-3 lg:px-4 py-4 text-sm font-semibold text-gray-700 break-words">{getTrainerName(course)}</td>
                      <td className="px-3 lg:px-4 py-4">
                        <button
                          onClick={() => {
                            setSelectedCourseId(course.id);
                            setMaterialFilter('all');
                          }}
                          className="text-sm font-black text-gray-900 hover:text-orange-600 text-left break-words"
                        >
                          {course.title}
                        </button>
                        <p className="mt-1 text-[11px] font-semibold text-gray-400">{materials.length} material{materials.length === 1 ? '' : 's'}</p>
                      </td>
                      <td className="px-3 lg:px-4 py-4">
                        <span className="inline-flex max-w-full px-2.5 py-1 rounded-md bg-orange-50 text-orange-600 text-[11px] font-black break-words whitespace-normal">{category}</span>
                      </td>
                      <td className="px-3 lg:px-4 py-4 text-sm font-bold text-gray-800 break-words">{getCoursePrice(course)}</td>
                      <td className="px-3 lg:px-4 py-4">
                        <span className={`inline-flex items-center gap-1.5 text-[10px] lg:text-[11px] font-bold px-2 py-1 rounded-full whitespace-normal ${isApprovedStatus(course.status) ? 'bg-emerald-50 text-emerald-600' : (course.status === 'Rejected' ? 'bg-red-50 text-red-500' : 'bg-amber-50 text-amber-600')}`}>
                          <span className={`w-2 h-2 rounded-full ${isApprovedStatus(course.status) ? 'bg-emerald-500' : (course.status === 'Rejected' ? 'bg-red-500' : 'bg-amber-500')}`}></span>
                          {formatStatus(course.status)}
                        </span>
                      </td>
                      {/* Eye icon — view course materials */}
                      <td className="px-3 lg:px-4 py-4 text-center">
                        <button
                          type="button"
                          title={`View materials for ${course.title}`}
                          onClick={() => {
                            setSelectedCourseId(course.id);
                            setMaterialFilter('all');
                          }}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-500 hover:text-blue-700 transition-all active:scale-95 shadow-sm"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                      <td className="px-3 lg:px-5 py-4">
                        <div className="flex justify-end gap-2 flex-wrap">
                          <button
                            onClick={() => {
                              setApproveCourseModal(course);
                              setApproveCommissionInput(course.commission !== undefined && course.commission !== null ? course.commission : globalCommission);
                              setUseCustomCommission(course.commission !== undefined && course.commission !== null);
                            }}
                            className="px-3 lg:px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-black shadow-sm"
                          >
                            Approve
                          </button>
                          <button onClick={() => handleApproveCourseAndAllMedia(course.id, false)} className="px-3 lg:px-3.5 py-2 bg-white border border-red-200 text-red-500 hover:bg-red-50 rounded-lg text-xs font-black">Reject</button>
                        </div>
                      </td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {sortedCourses.length > coursesPerPage && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 py-4 border-t border-slate-100 bg-white">
            <p className="text-xs font-bold text-gray-400">
              Showing {startIndex + 1}-{Math.min(startIndex + coursesPerPage, sortedCourses.length)} of {sortedCourses.length}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCoursePage(page => Math.max(1, page - 1))}
                disabled={safeCoursePage === 1}
                className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-black text-gray-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                Previous
              </button>
              <span className="px-3 py-1.5 rounded-lg bg-orange-50 text-orange-600 text-xs font-black">
                {safeCoursePage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCoursePage(page => Math.min(totalPages, page + 1))}
                disabled={safeCoursePage === totalPages}
                className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-black text-gray-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderCourseMaterialsPage = (course) => {
    if (!course) return null;

    const videos = (course.videos || []).map(item => ({ ...item, materialType: 'video' }));
    const pdfs = (course.pdfs || []).map(item => ({ ...item, materialType: 'pdf' }));
    const achievements = (course.achievements || []).map(item => ({ ...item, materialType: 'achievement' }));
    const allMaterials = [...videos, ...pdfs, ...achievements].sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
    const filteredMaterials = materialFilter === 'all'
      ? allMaterials
      : allMaterials.filter(item => item.materialType === materialFilter);

    const courseCategory = course.subject || course.category || 'General';
    const coursePrice = course.price === 'Free' ? 'Free' : (course.price ? course.price : '-');

    return (
      <div className="space-y-5">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-5">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => setSelectedCourseId(null)}
                className="inline-flex items-center gap-2 text-sm font-black text-slate-500 hover:text-orange-600 mb-4"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to courses
              </button>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <h3 className="text-2xl font-black text-slate-950 break-words">{course.title || 'Untitled Course'}</h3>
                <span className={`w-fit inline-flex items-center gap-2 text-[11px] font-bold px-2.5 py-1 rounded-full ${isApprovedStatus(course.status) ? 'bg-emerald-50 text-emerald-600' : (course.status === 'Rejected' ? 'bg-red-50 text-red-500' : 'bg-amber-50 text-amber-600')}`}>
                  <span className={`w-2 h-2 rounded-full ${isApprovedStatus(course.status) ? 'bg-emerald-500' : (course.status === 'Rejected' ? 'bg-red-500' : 'bg-amber-500')}`}></span>
                  {formatStatus(course.status)}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
                <span className="px-2.5 py-1 rounded-lg bg-slate-50 text-slate-600">{course.trainerName || course.trainer || 'Unknown Trainer'}</span>
                <span className="px-2.5 py-1 rounded-lg bg-orange-50 text-orange-600">{courseCategory}</span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-600">{coursePrice}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:min-w-[360px]">
              {[
                { id: 'all', count: allMaterials.length, label: 'Total', bg: 'bg-slate-50', text: 'text-slate-950', sub: 'text-slate-400', activeRing: 'ring-2 ring-slate-400 border-slate-400' },
                { id: 'video', count: videos.length, label: 'Videos', bg: 'bg-purple-50', text: 'text-purple-700', sub: 'text-purple-400', activeRing: 'ring-2 ring-purple-400 border-purple-400' },
                { id: 'pdf', count: pdfs.length, label: 'PDFs', bg: 'bg-rose-50', text: 'text-rose-700', sub: 'text-rose-400', activeRing: 'ring-2 ring-rose-400 border-rose-400' },
                { id: 'achievement', count: achievements.length, label: 'Achievements', bg: 'bg-blue-50', text: 'text-blue-700', sub: 'text-blue-400', activeRing: 'ring-2 ring-blue-400 border-blue-400' }
              ].map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => setMaterialFilter(tile.id)}
                  className={`rounded-xl ${tile.bg} p-3 text-center border transition-all cursor-pointer hover:shadow-sm hover:-translate-y-0.5 active:scale-[0.98] ${
                    materialFilter === tile.id ? tile.activeRing : 'border-transparent'
                  }`}
                >
                  <p className={`text-xl font-black ${tile.text}`}>{tile.count}</p>
                  <p className={`text-[10px] font-bold uppercase ${tile.sub}`}>{tile.label}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-3 sm:p-4">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'all', label: 'All Materials', count: allMaterials.length, icon: BookOpen },
              { id: 'video', label: 'Videos', count: videos.length, icon: Video },
              { id: 'pdf', label: 'PDFs', count: pdfs.length, icon: FileText },
              { id: 'achievement', label: 'Achievements', count: achievements.length, icon: Award }
            ].map(filter => (
              <button
                key={filter.id}
                type="button"
                onClick={() => setMaterialFilter(filter.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-black transition-colors ${materialFilter === filter.id
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'bg-slate-50 text-slate-500 hover:bg-orange-50 hover:text-orange-600'
                  }`}
              >
                <filter.icon className="w-4 h-4" />
                {filter.label}
                <span className={`px-1.5 py-0.5 rounded text-[10px] ${materialFilter === filter.id ? 'bg-white/20 text-white' : 'bg-white text-slate-400'}`}>{filter.count}</span>
              </button>
            ))}
          </div>
        </div>

        {filteredMaterials.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-10 text-center">
            <BookOpen className="w-10 h-10 text-slate-200 mx-auto mb-3" />
            <p className="text-sm font-bold text-slate-400">No materials found for this filter.</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="w-full overflow-hidden">
              <table className="w-full table-fixed">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th className="w-[9%] text-left text-[10px] lg:text-[11px] font-black text-slate-500 uppercase px-3 lg:px-5 py-3.5">Order</th>
                    <th className="w-[13%] text-left text-[10px] lg:text-[11px] font-black text-slate-500 uppercase px-3 lg:px-4 py-3.5">Type</th>
                    <th className="w-[31%] text-left text-[10px] lg:text-[11px] font-black text-slate-500 uppercase px-3 lg:px-4 py-3.5">Title</th>
                    <th className="w-[13%] text-left text-[10px] lg:text-[11px] font-black text-slate-500 uppercase px-3 lg:px-4 py-3.5">Added</th>
                    <th className="w-[15%] text-left text-[10px] lg:text-[11px] font-black text-slate-500 uppercase px-3 lg:px-4 py-3.5">Status</th>
                    <th className="w-[19%] text-right text-[10px] lg:text-[11px] font-black text-slate-500 uppercase px-3 lg:px-5 py-3.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMaterials.map(material => {
                    const isPdf = material.materialType === 'pdf';
                    const isAchievement = material.materialType === 'achievement';
                    const title = material.title || material.fileName || 'Untitled';
                    const previewUrl = material.url || material.storageUrl || material.bunnyVideoId || '';
                    return (
                      <tr key={`${material.materialType}-${material.id || title}`} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-3 lg:px-5 py-4 text-sm font-black text-slate-500">{Number(material.order || 0) || '-'}</td>
                        <td className="px-3 lg:px-4 py-4">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase ${
                            isPdf ? 'bg-rose-50 text-rose-600' : (isAchievement ? 'bg-blue-50 text-blue-600' : 'bg-purple-50 text-purple-600')
                          }`}>
                            {isPdf ? <FileText className="w-3.5 h-3.5" /> : (isAchievement ? <Award className="w-3.5 h-3.5" /> : <Video className="w-3.5 h-3.5" />)}
                            {isPdf ? 'PDF' : (isAchievement ? 'Achievement' : 'Video')}
                          </span>
                        </td>
                        <td className="px-3 lg:px-4 py-4">
                          <p className="text-sm font-black text-slate-950 break-words">{title}</p>
                        </td>
                        <td className="px-3 lg:px-4 py-4 text-xs lg:text-sm font-semibold text-slate-500 break-words">
                          {formatDate(material.addedAt || material.createdAt) || '-'}
                        </td>
                        <td className="px-3 lg:px-4 py-4">
                          <span className={`inline-flex items-center gap-1.5 text-[10px] lg:text-[11px] font-bold px-2 py-1 rounded-full whitespace-normal ${isApprovedStatus(material.status) ? 'bg-emerald-50 text-emerald-600' : (material.status === 'Rejected' ? 'bg-red-50 text-red-500' : 'bg-amber-50 text-amber-600')}`}>
                            <span className={`w-2 h-2 rounded-full ${isApprovedStatus(material.status) ? 'bg-emerald-500' : (material.status === 'Rejected' ? 'bg-red-500' : 'bg-amber-500')}`}></span>
                            {formatStatus(material.status)}
                          </span>
                        </td>
                        <td className="px-3 lg:px-5 py-4">
                          <div className="flex justify-end gap-2 flex-wrap">
                            {previewUrl && (
                              <button
                                type="button"
                                onClick={() => openPreview(previewUrl, title, material.materialType)}
                                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black"
                              >
                                Open
                              </button>
                            )}
                            {!isApprovedStatus(material.status) && (
                              <button
                                type="button"
                                onClick={() => handleMediaStatus(course.id, material.id, material.materialType, 'Approved')}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black"
                              >
                                Approve
                              </button>
                            )}
                            {!isApprovedStatus(material.status) && material.status !== 'Rejected' && (
                              <button
                                type="button"
                                onClick={() => handleMediaStatus(course.id, material.id, material.materialType, 'Rejected')}
                                className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-red-500 hover:bg-red-50 text-xs font-black"
                              >
                                Reject
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  };

  // Dynamic Chart Data based on user registration
  const getDynamicChartData = () => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const data = Array(12).fill(0);

    usersList.forEach(user => {
      if (user.createdAt) {
        const date = user.createdAt.seconds ? new Date(user.createdAt.seconds * 1000) : new Date(user.createdAt);
        if (date.getFullYear() === new Date().getFullYear()) {
          data[date.getMonth()] += 1;
        }
      }
    });

    const maxVal = Math.max(...data, 10);

    return {
      chartData: data.map((val, i) => ({ label: months[i], value: val })),
      maxChartValue: maxVal
    };
  };

  const { chartData, maxChartValue } = getDynamicChartData();

  const handleThumbnailUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewCourseForm({ ...newCourseForm, thumbnail: reader.result, thumbnailFile: file });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleBlockUser = async (userId, currentStatus) => {
    try {
      const userRef = doc(db, "bharatam_users", userId);
      await updateDoc(userRef, { isBlocked: !currentStatus });
      const targetUser = usersList.find(u => u.id === userId) || learnersList.find(u => u.id === userId);
      await logAdminAction(
        'security',
        !currentStatus ? 'User Blocked' : 'User Unblocked',
        targetUser?.fullName || targetUser?.name || targetUser?.email || userId,
        !currentStatus ? 'Suspended user access' : 'Restored user access'
      );
    } catch (err) {
      console.error("Failed to block user", err);
      alert("Failed to update user status");
    }
  };

  const getCategoryEmoji = (cat) => {
    const mapping = {
      'Vedic Math': '🔢',
      'Maths': '🔢',
      'Science': '🧪',
      'History': '🏛️',
      'English': '📚',
      'Computer Science': '💻',
      'Physics': '🌌',
      'Chemistry': '🧪',
      'Biology': '🧬',
      'Yoga': '🧘'
    };
    return mapping[cat] || '📚';
  };

  const handleAdminCreateCourse = async () => {
    if (!newCourseForm.title || !newCourseForm.category) {
      alert("Title and Category are required!");
      return;
    }

    try {
      let thumbnailUrl = '';
      if (newCourseForm.thumbnailFile) {
        // Upload the thumbnail image to Bunny.net
        const { cdnUrl } = await uploadToBunny(newCourseForm.thumbnailFile, 'bharatm_library/thumbnails');
        thumbnailUrl = cdnUrl;
      } else {
        thumbnailUrl = newCourseForm.thumbnail || '';
      }

      const categoryEmoji = getCategoryEmoji(newCourseForm.category);
      const priceVal = Number(newCourseForm.price || 0);

      const newCourseData = {
        approvalStatus: 'approved',
        approvedAt: serverTimestamp(),
        category: newCourseForm.category,
        contentApprovalStatus: 'approved',
        courseName: newCourseForm.title,
        createdAt: serverTimestamp(),
        description: newCourseForm.description || '',
        hasPendingContent: false,
        isApproved: true,
        lifetimePrice: priceVal,
        limitedTimeDays: 30,
        limitedTimePrice: priceVal,
        oneTimePrice: newCourseForm.isFree ? 0 : priceVal,
        thumbnailUrl: thumbnailUrl,
        trainerId: user?.uid || 'admin',
        trainerName: user?.fullName || 'Super Admin',
        updatedAt: serverTimestamp()
      };

      await addDoc(collection(db, "bharatam_courses"), newCourseData);
      alert("Course published successfully!");
      setIsCreateCourseOpen(false);
      setNewCourseForm({ title: '', description: '', category: '', price: '', isFree: false, thumbnail: null, thumbnailFile: null });
    } catch (err) {
      console.error(err);
      alert("Failed to publish course: " + err.message);
    }
  };

  const handleAddCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) {
      alert("Please enter a category name");
      return;
    }

    try {
      const now = new Date();
      await addDoc(collection(db, "bharatam_categories"), {
        name,
        normalizedName: name.trim().toLowerCase(),
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
      setNewCategoryName('');
    } catch (err) {
      console.error(err);
      alert("Failed to add category: " + err.message);
    }
  };

  const handleToggleCategoryActive = async (categoryId, currentIsActive) => {
    try {
      await updateDoc(doc(db, "bharatam_categories", categoryId), {
        isActive: !currentIsActive,
        updatedAt: new Date(),
      });
    } catch (err) {
      console.error("Failed to toggle category:", err);
      alert("Failed to update category: " + err.message);
    }
  };

  const handleDeleteCategory = async (categoryId) => {
    if (!confirm("Delete this category? This cannot be undone.")) return;
    try {
      await deleteDoc(doc(db, "bharatam_categories", categoryId));
    } catch (err) {
      console.error("Failed to delete category:", err);
      alert("Failed to delete category: " + err.message);
    }
  };

  const handleAddTag = async () => {
    const name = newTagName.trim();
    if (!name) {
      alert("Please enter a tag name");
      return;
    }
    try {
      const now = new Date();
      await addDoc(collection(db, "bharatam_tags"), {
        name,
        createdAt: now,
      });
      setNewTagName('');
    } catch (err) {
      console.error("Failed to add tag:", err);
      alert("Failed to add tag: " + err.message);
    }
  };

  const handleDeleteTag = async (tagId) => {
    if (!confirm("Delete this tag? This cannot be undone.")) return;
    try {
      await deleteDoc(doc(db, "bharatam_tags", tagId));
    } catch (err) {
      console.error("Failed to delete tag:", err);
      alert("Failed to delete tag: " + err.message);
    }
  };

  const handleSavePolicies = async () => {
    setIsSavingPolicies(true);
    try {
      await setDoc(doc(db, 'bharatam_settings', 'policies'), {
        ...policiesInput,
        updatedAt: new Date(),
      }, { merge: true });
      setIsPoliciesModalOpen(false);
    } catch (err) {
      console.error("Failed to save policies:", err);
      alert("Failed to save policies: " + err.message);
    } finally {
      setIsSavingPolicies(false);
    }
  };

  // Helper: Resolve advertisement image URL safely across all field names
  const resolveAdImageUrl = (ad) => {
    const raw = ad?.imageUrl || ad?.bannerUrl || ad?.image || ad?.url || ad?.cdnUrl || '';
    if (!raw) return '';
    if (/^(https?:|data:|blob:|\/)/i.test(raw)) return raw;
    return normalizeBunnyUrl(raw);
  };

  // Helper: Verify image URL actually loads in browser
  const probeImageLoads = (src) => new Promise((resolve) => {
    if (!src) return resolve(false);
    const img = new Image();
    const timer = setTimeout(() => resolve(false), 5000);
    img.onload = () => { clearTimeout(timer); resolve(true); };
    img.onerror = () => { clearTimeout(timer); resolve(false); };
    img.src = src;
  });

  // Helper: Compress image file to compact Data URL for reliable banner fallback
  const compressImageToDataUrl = (file, maxWidth = 1280, quality = 0.82) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read selected image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(reader.result);
      img.onload = () => {
        try {
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(reader.result);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  const handleQuickAddAdvertisement = async (e, replaceAdId = null) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      if (replaceAdId) {
        setReplacingAdId(replaceAdId);
      } else {
        setIsUploadingAd(true);
      }

      let finalImageUrl = '';
      try {
        const { cdnUrl } = await uploadToBunny(file, 'bharatm_library/advertisements');
        if (cdnUrl && await probeImageLoads(cdnUrl)) {
          finalImageUrl = cdnUrl;
        }
      } catch (uploadErr) {
        console.warn('Bunny upload unavailable, using compressed banner image fallback:', uploadErr?.message);
      }

      if (!finalImageUrl) {
        finalImageUrl = await compressImageToDataUrl(file);
      }

      if (replaceAdId) {
        await updateDoc(doc(db, "advertisements", replaceAdId), {
          imageUrl: finalImageUrl,
          updatedAt: new Date().toISOString()
        });
        setBrokenAdIds(prev => {
          const next = { ...prev };
          delete next[replaceAdId];
          return next;
        });
        setAdvertisements(prev => prev.map(ad => ad.id === replaceAdId ? { ...ad, imageUrl: finalImageUrl } : ad));
        alert("Banner image updated successfully!");
      } else {
        await addDoc(collection(db, "advertisements"), {
          title: file.name ? file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ') : 'Advertisement Banner',
          imageUrl: finalImageUrl,
          linkUrl: '',
          status: 'active',
          isActive: true,
          createdAt: new Date().toISOString()
        });
        alert("Advertisement added successfully!");
      }
    } catch (err) {
      console.error(err);
      alert("Failed to add advertisement: " + err.message);
    } finally {
      setIsUploadingAd(false);
      setReplacingAdId(null);
      e.target.value = '';
    }
  };

  const handleAddAdvertisement = async () => {
    if (!newAdForm.title.trim() || !newAdForm.imageUrl.trim()) {
      alert("Ad title and image URL are required");
      return;
    }

    try {
      await addDoc(collection(db, "advertisements"), {
        title: newAdForm.title.trim(),
        imageUrl: newAdForm.imageUrl.trim(),
        linkUrl: newAdForm.linkUrl.trim(),
        status: 'active',
        createdAt: new Date().toISOString()
      });
      alert("Advertisement added successfully!");
      setNewAdForm({ title: '', imageUrl: '', linkUrl: '' });
      setIsAdFormOpen(false);
    } catch (err) {
      console.error(err);
      alert("Failed to add advertisement: " + err.message);
    }
  };

  const handleDeleteAdvertisement = async (adId) => {
    if (!confirm("Delete this advertisement?")) return;

    try {
      await deleteDoc(doc(db, "advertisements", adId));
    } catch (err) {
      console.error(err);
      alert("Failed to delete advertisement: " + err.message);
    }
  };

  const handleAddWebinar = async (e, isQuickPublish = false) => {
    e?.preventDefault?.();
    const finalTitle = newWebinar.title?.trim() || 'New Webinar Session';
    const timeFormatted = newWebinar.timeStr || (newWebinar.startTime && newWebinar.endTime ? `${newWebinar.startTime} - ${newWebinar.endTime}` : (newWebinar.startTime || '3:43 PM - 5:43 PM'));
    const finalDateStr = newWebinar.launchDate || newWebinar.dateStr || new Date().toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
    const item = {
      title: finalTitle,
      subtitle: (newWebinar.subtitle || '').trim(),
      description: (newWebinar.description || '').trim(),
      language: newWebinar.language || 'English',
      difficulty: newWebinar.difficulty || 'Intermediate',
      speakerName: newWebinar.speakerName.trim() || 'Admin Host',
      speakerRole: newWebinar.speakerRole.trim() || 'Lead Instructor',
      creatorType: newWebinar.creatorType || 'Admin Team',
      streamService: newWebinar.streamService || 'In-App Stream (Bunny.net)',
      joinUrl: newWebinar.joinUrl?.trim() || '',
      meetingId: newWebinar.meetingId?.trim() || '',
      passcode: newWebinar.passcode?.trim() || '',
      enableRecording: Boolean(newWebinar.enableRecording),
      autoSeatConfirm: Boolean(newWebinar.autoSeatConfirm),
      isFree: Boolean(newWebinar.isFree),
      price: newWebinar.isFree ? 0 : Number(newWebinar.price || 0),
      dateStr: finalDateStr,
      launchDate: finalDateStr,
      timeStr: timeFormatted,
      startTime: newWebinar.startTime || '3:43 PM',
      endTime: newWebinar.endTime || '5:43 PM',
      duration: newWebinar.duration.trim() || '2.0 Hours',
      totalSeats: Number(newWebinar.totalSeats || 300),
      enrolledSeats: Number(newWebinar.enrolledSeats || 0),
      status: (newWebinar.status || 'LIVE').toUpperCase(),
      hostConsoleUrl: newWebinar.joinUrl?.trim() || newWebinar.hostConsoleUrl?.trim() || 'https://video.bunnycdn.com',
      bannerUrl: newWebinar.bannerUrl?.trim() || defaultWebinarBanner,
      createdAt: new Date().toISOString()
    };
    try {
      const docRef = await addDoc(collection(db, "bharatam_webinars"), item);
      setWebinarsList(prev => [{ id: docRef.id, ...item }, ...prev.filter(w => w.id !== docRef.id)]);
      alert(isQuickPublish ? "Webinar Quick-Published successfully!" : "Webinar published successfully!");
    } catch (err) {
      console.warn("Firestore save failed, saved locally:", err);
      setWebinarsList(prev => [{ id: `web-${Date.now()}`, ...item }, ...prev]);
      alert(isQuickPublish ? "Webinar Quick-Published successfully!" : "Webinar published successfully!");
    }
    setNewWebinar({
      title: '',
      subtitle: '',
      description: '',
      speakerName: 'Admin Host',
      speakerRole: 'Lead Instructor',
      language: 'English',
      difficulty: 'Intermediate',
      isFree: true,
      price: 0,
      totalSeats: 300,
      enrolledSeats: 0,
      launchDate: 'Thursday, 05 November 2026',
      startTime: '3:43 PM',
      endTime: '5:43 PM',
      streamService: 'In-App Stream (Bunny.net)',
      joinUrl: '',
      meetingId: '',
      passcode: '',
      enableRecording: true,
      autoSeatConfirm: true,
      creatorType: 'Admin Team',
      duration: '2.0 Hours',
      status: 'LIVE',
      hostConsoleUrl: '',
      bannerUrl: ''
    });
    setWebinarStep(1);
    setIsAddWebinarOpen(false);
  };

  const handleSaveDraft = async (e) => {
    e?.preventDefault?.();
    const finalTitle = newWebinar.title?.trim() || 'Draft Webinar Session';
    const timeFormatted = newWebinar.timeStr || (newWebinar.startTime && newWebinar.endTime ? `${newWebinar.startTime} - ${newWebinar.endTime}` : (newWebinar.startTime || '3:43 PM - 5:43 PM'));
    const finalDateStr = newWebinar.launchDate || newWebinar.dateStr || new Date().toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
    const item = {
      title: finalTitle,
      subtitle: (newWebinar.subtitle || '').trim(),
      description: (newWebinar.description || '').trim(),
      language: newWebinar.language || 'English',
      difficulty: newWebinar.difficulty || 'Intermediate',
      speakerName: newWebinar.speakerName.trim() || 'Admin Host',
      speakerRole: newWebinar.speakerRole.trim() || 'Lead Instructor',
      creatorType: newWebinar.creatorType || 'Admin Team',
      streamService: newWebinar.streamService || 'In-App Stream (Bunny.net)',
      joinUrl: newWebinar.joinUrl?.trim() || '',
      meetingId: newWebinar.meetingId?.trim() || '',
      passcode: newWebinar.passcode?.trim() || '',
      enableRecording: Boolean(newWebinar.enableRecording),
      autoSeatConfirm: Boolean(newWebinar.autoSeatConfirm),
      isFree: Boolean(newWebinar.isFree),
      price: newWebinar.isFree ? 0 : Number(newWebinar.price || 0),
      dateStr: finalDateStr,
      launchDate: finalDateStr,
      timeStr: timeFormatted,
      startTime: newWebinar.startTime || '3:43 PM',
      endTime: newWebinar.endTime || '5:43 PM',
      duration: newWebinar.duration.trim() || '2.0 Hours',
      totalSeats: Number(newWebinar.totalSeats || 300),
      enrolledSeats: Number(newWebinar.enrolledSeats || 0),
      status: 'DRAFT',
      hostConsoleUrl: newWebinar.joinUrl?.trim() || newWebinar.hostConsoleUrl?.trim() || 'https://video.bunnycdn.com',
      bannerUrl: newWebinar.bannerUrl?.trim() || defaultWebinarBanner,
      createdAt: new Date().toISOString()
    };
    try {
      const docRef = await addDoc(collection(db, "bharatam_webinars"), item);
      setWebinarsList(prev => [{ id: docRef.id, ...item }, ...prev.filter(w => w.id !== docRef.id)]);
      alert("Webinar saved as draft successfully!");
    } catch (err) {
      console.warn("Firestore save failed, saved locally:", err);
      setWebinarsList(prev => [{ id: `web-${Date.now()}`, ...item }, ...prev]);
      alert("Webinar saved as draft successfully!");
    }
    setNewWebinar({
      title: '',
      subtitle: '',
      description: '',
      speakerName: 'Admin Host',
      speakerRole: 'Lead Instructor',
      language: 'English',
      difficulty: 'Intermediate',
      isFree: true,
      price: 0,
      totalSeats: 300,
      enrolledSeats: 0,
      launchDate: 'Thursday, 05 November 2026',
      startTime: '3:43 PM',
      endTime: '5:43 PM',
      streamService: 'In-App Stream (Bunny.net)',
      joinUrl: '',
      meetingId: '',
      passcode: '',
      enableRecording: true,
      autoSeatConfirm: true,
      creatorType: 'Admin Team',
      duration: '2.0 Hours',
      status: 'LIVE',
      hostConsoleUrl: '',
      bannerUrl: ''
    });
    setWebinarStep(1);
    setIsAddWebinarOpen(false);
  };

  const formatWebinarDate = (dateObj) => {
    const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const weekday = weekdays[dateObj.getDay()];
    const day = String(dateObj.getDate()).padStart(2, '0');
    const month = months[dateObj.getMonth()];
    const year = dateObj.getFullYear();
    return `${weekday}, ${day} ${month} ${year}`;
  };

  const parseTimeString = (timeStr) => {
    if (!timeStr) return { hour: 3, minute: 43, period: 'PM' };
    const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)?/i);
    if (!match) return { hour: 3, minute: 43, period: 'PM' };
    let hour = parseInt(match[1], 10);
    const minute = parseInt(match[2], 10);
    let period = match[3] ? match[3].toUpperCase() : 'PM';
    if (hour > 12) {
      hour = hour - 12;
      period = 'PM';
    } else if (hour === 0) {
      hour = 12;
      period = 'AM';
    }
    return { hour: hour || 12, minute: isNaN(minute) ? 0 : minute, period };
  };

  const openDatePicker = () => {
    let d = new Date();
    if (newWebinar.launchDate) {
      const parsed = Date.parse(newWebinar.launchDate);
      if (!isNaN(parsed)) d = new Date(parsed);
    }
    setCalendarViewDate(d);
    setIsDatePickerOpen(true);
  };

  const openClockPicker = (field) => {
    setClockTarget(field);
    const timeVal = newWebinar[field] || (field === 'startTime' ? '3:43 PM' : '5:43 PM');
    const { hour, minute, period } = parseTimeString(timeVal);
    setClockHour(hour);
    setClockMinute(minute);
    setClockPeriod(period);
    setClockMode('hour');
    setIsClockOpen(true);
  };

  const applyClockTime = () => {
    const formatted = `${clockHour}:${String(clockMinute).padStart(2, '0')} ${clockPeriod}`;
    setNewWebinar(prev => ({ ...prev, [clockTarget]: formatted }));
    setIsClockOpen(false);
  };

  const handleGoToLive = (webinar) => {
    const targetUrl = webinar.joinUrl || webinar.hostConsoleUrl || 'https://video.bunnycdn.com';
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
    setActiveWebinarMenuId(null);
  };

  const handleCopyMeetingLink = (webinar) => {
    const link = webinar.joinUrl || webinar.hostConsoleUrl || `${window.location.origin}/webinar/${webinar.id}`;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(link).then(() => {
        alert("Meeting link copied to clipboard:\n" + link);
      }).catch(() => {
        prompt("Copy meeting link:", link);
      });
    } else {
      prompt("Copy meeting link:", link);
    }
    setActiveWebinarMenuId(null);
  };

  const handleToggleWebinarStatus = async (id, currentStatus) => {
    const nextStatus = currentStatus === 'LIVE' ? 'ENDED' : (currentStatus === 'ENDED' ? 'UPCOMING' : 'LIVE');
    try {
      await updateDoc(doc(db, "bharatam_webinars", id), { status: nextStatus });
    } catch (err) {
      console.warn("Firestore update status failed:", err);
    }
    setWebinarsList(prev => prev.map(w => w.id === id ? { ...w, status: nextStatus } : w));
    setActiveWebinarMenuId(null);
  };

  const handleDeleteWebinar = async (id) => {
    if (!confirm("Are you sure you want to delete this webinar?")) return;
    try {
      await deleteDoc(doc(db, "bharatam_webinars", id));
    } catch (err) {
      console.warn("Firestore delete failed:", err);
    }
    setWebinarsList(prev => prev.filter(w => w.id !== id));
    setActiveWebinarMenuId(null);
  };

  const handleAddSubscription = async (e) => {
    e?.preventDefault();
    if (!newSubscription.name.trim() || !newSubscription.price) {
      alert("Please enter plan name and price");
      return;
    }

    const validity = Number(newSubscription.validityDays) || 30;
    const durationLabel = validity >= 365
      ? `${Math.round(validity / 365)} Year`
      : (validity >= 30 ? `${Math.round(validity / 30)} Month${Math.round(validity / 30) > 1 ? 's' : ''}` : `${validity} Days`);

    const plan = {
      name: newSubscription.name.trim(),
      description: (newSubscription.description || '').trim(),
      price: Number(newSubscription.price) || 0,
      duration: durationLabel,
      validityDays: validity,
      commission: Number(newSubscription.commission) || 20.0,
      courseLimit: Number(newSubscription.courseLimit) || 10,
      webinarLimit: Number(newSubscription.webinarLimit) || 5,
      ribbonTag: (newSubscription.ribbonTag || '').trim(),
      features: [
        `Up to ${newSubscription.courseLimit || 10} Courses Access`,
        `Up to ${newSubscription.webinarLimit || 5} Live Webinars`,
        `${validity} Days Full Validity`,
        newSubscription.description ? newSubscription.description.slice(0, 45) : 'Full Test Series & Mock Analytics'
      ],
      status: newSubscription.status || 'Active',
      createdAt: new Date().toISOString()
    };
    if (editingPlanId) {
      try {
        await updateDoc(doc(db, "bharatam_subscriptions", editingPlanId), plan);
      } catch (err) {
        console.warn("Firestore update failed:", err);
      }
      setSubscriptionsList(prev => prev.map(s => s.id === editingPlanId ? { ...s, ...plan } : s));
      alert("Subscription plan updated successfully!");
      setEditingPlanId(null);
    } else {
      try {
        const docRef = await addDoc(collection(db, "bharatam_subscriptions"), plan);
        setSubscriptionsList(prev => [{ id: docRef.id, ...plan }, ...prev.filter(s => s.id !== docRef.id)]);
        alert("Subscription plan created successfully!");
      } catch (err) {
        console.warn("Firestore save failed, saved locally:", err);
        setSubscriptionsList(prev => [{ id: `sub-${Date.now()}`, ...plan }, ...prev]);
        alert("Subscription plan created successfully!");
      }
    }
    setNewSubscription({
      name: '',
      description: '',
      status: 'Active',
      validityDays: 30,
      commission: 20.0,
      courseLimit: 10,
      webinarLimit: 5,
      price: 299,
      ribbonTag: ''
    });
    setIsAddSubscriptionOpen(false);
  };

  const handleOpenEditSubscription = (plan) => {
    setEditingPlanId(plan.id);
    setNewSubscription({
      name: plan.name || '',
      description: plan.description || '',
      status: plan.status || 'Active',
      validityDays: plan.validityDays || 10,
      commission: plan.commission || 20.0,
      courseLimit: plan.courseLimit || 10,
      webinarLimit: plan.webinarLimit || 5,
      price: plan.price || 299,
      ribbonTag: plan.ribbonTag || ''
    });
    setIsAddSubscriptionOpen(true);
  };

  const handleDuplicatePlan = async (plan) => {
    const duplicatedPlan = {
      name: `${plan.name} (Copy)`,
      description: plan.description || '',
      status: plan.status || 'Active',
      validityDays: Number(plan.validityDays) || 30,
      commission: Number(plan.commission) || 20,
      courseLimit: Number(plan.courseLimit) || 10,
      webinarLimit: Number(plan.webinarLimit) || 5,
      price: Number(plan.price) || 299,
      ribbonTag: plan.ribbonTag || ''
    };
    try {
      const docRef = await addDoc(collection(db, "bharatam_subscriptions"), {
        ...duplicatedPlan,
        createdAt: serverTimestamp()
      });
      setSubscriptionsList(prev => [{ id: docRef.id, ...duplicatedPlan }, ...prev]);
    } catch (err) {
      console.warn("Firestore plan duplicate failed, saving locally:", err);
      setSubscriptionsList(prev => [{ id: `sub-${Date.now()}`, ...duplicatedPlan }, ...prev]);
    }
    setActivePlanMenuId(null);
    alert(`Plan "${plan.name}" duplicated as "${duplicatedPlan.name}"!`);
  };

  const handleTogglePlanStatus = async (id, currentStatus) => {
    const nextStatus = currentStatus === 'Active' ? 'Inactive' : 'Active';
    try {
      await updateDoc(doc(db, "bharatam_subscriptions", id), { status: nextStatus });
    } catch (err) {
      console.warn("Firestore status update failed:", err);
    }
    setSubscriptionsList(prev => prev.map(s => s.id === id ? { ...s, status: nextStatus } : s));
  };

  const handleToggleMemberStatus = (id) => {
    setMembershipsList(prev => prev.map(m => {
      if (m.id === id) {
        const next = m.status === 'Active' ? 'Suspended' : 'Active';
        return { ...m, status: next };
      }
      return m;
    }));
  };

  const handleRenewMembership = (id) => {
    setMembershipsList(prev => prev.map(m => {
      if (m.id === id) {
        return { ...m, daysRemaining: (m.daysRemaining || 0) + 30, status: 'Active' };
      }
      return m;
    }));
    alert("Membership renewed with 30 days added!");
  };

  const handleDeleteMembership = (id) => {
    if (!confirm("Are you sure you want to remove this trainer membership?")) return;
    setMembershipsList(prev => prev.filter(m => m.id !== id));
  };

  const handleTrainerIdChange = (id) => {
    const trimmedId = (id || '').trim();
    const found = usersList.find(u => 
      (u.id && u.id === trimmedId) || 
      (u.uid && u.uid === trimmedId) || 
      (u.customId && u.customId === trimmedId) || 
      (u.email && u.email.toLowerCase() === trimmedId.toLowerCase())
    );
    if (found) {
      setGiftData(prev => ({
        ...prev,
        trainerId: id,
        trainerName: found.name || found.fullName || found.displayName || prev.trainerName
      }));
    } else {
      setGiftData(prev => ({ ...prev, trainerId: id }));
    }
  };

  const handleSaveGiftMembership = (e) => {
    e?.preventDefault();
    if (!giftData.trainerName?.trim()) {
      alert("Please enter or select a trainer name");
      return;
    }
    const newMem = {
      id: `mem-${Date.now()}`,
      trainerId: giftData.trainerId?.trim() || `TR-${Math.floor(1000 + Math.random() * 9000)}`,
      trainerName: giftData.trainerName.trim(),
      planName: giftData.planName || 'Gift Membership',
      status: 'Active',
      daysRemaining: Number(giftData.validityDays) || 30,
      expiresAt: new Date(Date.now() + (Number(giftData.validityDays) || 30) * 86400000).toLocaleDateString('en-GB')
    };
    setMembershipsList(prev => [newMem, ...prev]);
    setIsGiftMembershipOpen(false);
    setGiftData({ trainerId: '', trainerName: '', planName: 'Gift Membership', validityDays: 30 });
    alert(`Gift membership granted to ${newMem.trainerName}!`);
  };

  const handleDeleteSubscription = async (id) => {
    if (!confirm("Are you sure you want to delete this subscription plan?")) return;
    try {
      await deleteDoc(doc(db, "bharatam_subscriptions", id));
    } catch (err) {
      console.warn("Firestore delete failed:", err);
    }
    setSubscriptionsList(prev => prev.filter(s => s.id !== id));
  };

  const handleAddGuidance = async (e) => {
    e?.preventDefault();
    if (!newGuidance.title.trim()) {
      alert("Please enter session/resource title");
      return;
    }
    const item = {
      title: newGuidance.title.trim(),
      mentor: newGuidance.mentor.trim() || 'Senior Mentor',
      category: newGuidance.category || 'Interview Prep',
      link: newGuidance.link.trim() || '',
      description: newGuidance.description.trim() || '',
      status: newGuidance.status || 'Active',
      createdAt: new Date().toISOString()
    };
    try {
      const docRef = await addDoc(collection(db, "bharatam_career_guidance"), item);
      setCareerGuidanceList(prev => [{ id: docRef.id, ...item }, ...prev.filter(g => g.id !== docRef.id)]);
      alert("Career guidance resource added successfully!");
    } catch (err) {
      console.warn("Firestore save failed, saved locally:", err);
      setCareerGuidanceList(prev => [{ id: `cg-${Date.now()}`, ...item }, ...prev]);
      alert("Career guidance resource added successfully!");
    }
    setNewGuidance({ title: '', mentor: '', category: 'Interview Prep', link: '', description: '', status: 'Active' });
    setIsAddGuidanceOpen(false);
  };

  const handleDeleteGuidance = async (id) => {
    if (!confirm("Are you sure you want to delete this guidance item?")) return;
    try {
      await deleteDoc(doc(db, "bharatam_career_guidance", id));
    } catch (err) {
      console.warn("Firestore delete failed:", err);
    }
    setCareerGuidanceList(prev => prev.filter(g => g.id !== id));
  };

  // Sync job application status changes to storage and Firestore
  const syncJobApplicationStatus = async (studentId, newStatus) => {
    try {
      const raw = localStorage.getItem('bharatam_job_applications');
      if (raw) {
        const stored = JSON.parse(raw);
        const updated = stored.map(a => a.id === studentId ? { ...a, status: newStatus } : a);
        localStorage.setItem('bharatam_job_applications', JSON.stringify(updated));
      }
    } catch (e) {
      console.warn("Could not update local job application status:", e);
    }
    if (db) {
      try {
        await updateDoc(doc(db, "bharatam_job_applications", studentId), {
          status: newStatus,
          updatedAt: serverTimestamp()
        });
      } catch (err) {
        // Document may not exist in Firestore for mock items
      }
    }
  };

  // Student Career Details Handlers
  const handleVerifyCareerResume = (studentId) => {
    setCareerStudentsList(prev => prev.map(s => {
      if (s.id === studentId) {
        return {
          ...s,
          verified: true,
          status: 'Verified',
          resume: { ...s.resume, status: 'Verified' }
        };
      }
      return s;
    }));
    syncJobApplicationStatus(studentId, 'Verified');
    alert("Student resume marked as Verified!");
  };

  const handleRequestCareerModification = (studentId) => {
    const reason = prompt("Enter instructions for resume modification:", "Please update your professional summary and project details.");
    if (!reason) return;
    const newUpdate = {
      id: `up-${Date.now()}`,
      date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
      author: user?.fullName || 'Bharatam Admin',
      note: `Requested Modification: ${reason}`
    };
    setCareerStudentsList(prev => prev.map(s => {
      if (s.id === studentId) {
        return {
          ...s,
          verified: false,
          status: 'Needs Modification',
          resume: { ...s.resume, status: 'Needs Modification' },
          notepadUpdates: [newUpdate, ...(s.notepadUpdates || [])]
        };
      }
      return s;
    }));
    syncJobApplicationStatus(studentId, 'Needs Modification');
    alert("Modification request recorded!");
  };

  const handleSaveCareerNotepadUpdate = (studentId) => {
    if (!careerNotepadInput.trim()) {
      alert("Please enter a note before saving.");
      return;
    }
    const newUpdate = {
      id: `up-${Date.now()}`,
      date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
      author: user?.fullName || 'Bharatam Admin',
      note: careerNotepadInput.trim()
    };
    setCareerStudentsList(prev => prev.map(s => {
      if (s.id === studentId) {
        return {
          ...s,
          notepadUpdates: [newUpdate, ...(s.notepadUpdates || [])]
        };
      }
      return s;
    }));
    setCareerNotepadInput('');
    alert("Career update saved to digital notepad!");
  };

  const handleSendCareerEmailSubmit = (e) => {
    e?.preventDefault();
    if (!selectedCareerStudentId) return;
    const student = careerStudentsList.find(s => s.id === selectedCareerStudentId);
    if (!student) return;

    const newEmail = {
      id: `em-${Date.now()}`,
      date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
      status: 'SENT',
      subject: careerEmailForm.subject || 'Career Guidance & Placement Opportunity',
      body: careerEmailForm.body || ''
    };

    setCareerStudentsList(prev => prev.map(s => {
      if (s.id === selectedCareerStudentId) {
        return {
          ...s,
          emailHistory: [newEmail, ...(s.emailHistory || [])]
        };
      }
      return s;
    }));
    setIsSendCareerEmailOpen(false);
    alert(`Email successfully recorded and sent to ${student.email}!`);
  };

  // ── Company / Recruiter Management Handlers ──
  const handleOpenAddCompanyModal = () => {
    setEditingCompanyId(null);
    setCompanyFormData(initialCompanyFormData);
    setIsAddCompanyOpen(true);
  };

  const handleOpenEditCompanyModal = (company) => {
    setEditingCompanyId(company.id);
    setCompanyFormData({
      name: company.name || '',
      logoUrl: company.logoUrl || '',
      email: company.email || '',
      password: company.password || '',
      website: company.website || '',
      location: company.location || '',
      description: company.description || '',
      tagline: company.tagline || 'Innovating Tomorrow, Together...',
      industry: company.industry || 'Banking',
      phone: company.phone || '',
      contactPerson: company.contactPerson || '',
      targetCourse: company.targetCourse || 'banking course',
      jobPositions: company.jobPositions || '',
      requiredSkills: company.requiredSkills || '',
      salaryPackage: company.salaryPackage || '',
      jobType: company.jobType || 'Full Time',
      experienceRequired: company.experienceRequired || 'Fresher / Experienced',
      eligibility: company.eligibility || 'BCA, BCS, B.Sc, BE, B.Tech',
      minPercentage: company.minPercentage || '60%',
      lastDateToApply: company.lastDateToApply || '',
      responsibilities: company.responsibilities || 'Develop, test, and deploy robust and maintainable frontend and backend code.\nCollaborate with product designers and engineering teams in fast-paced sprints.\nTroubleshoot and resolve software issues, optimizing for performance and scalability.\nParticipate actively in architectural reviews, system design, and quality assurance.',
      benefits: company.benefits || 'Competitive Salary\nHealth Insurance\nLearning & Growth Opportunities\nFlexible Work Culture',
      customFields: Array.isArray(company.customFields) ? company.customFields : [],
      status: company.status || 'Active'
    });
    setIsAddCompanyOpen(true);
  };

  const handleAddCustomField = () => {
    setCompanyFormData(prev => ({
      ...prev,
      customFields: [...(prev.customFields || []), { id: `cf-${Date.now()}`, label: '', value: '' }]
    }));
  };

  const handleRemoveCustomField = (indexToRemove) => {
    setCompanyFormData(prev => ({
      ...prev,
      customFields: (prev.customFields || []).filter((_, idx) => idx !== indexToRemove)
    }));
  };

  const handleCustomFieldChange = (index, key, val) => {
    setCompanyFormData(prev => ({
      ...prev,
      customFields: (prev.customFields || []).map((cf, idx) => idx === index ? { ...cf, [key]: val } : cf)
    }));
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Auto-compress any logo image using canvas so it is lightweight (<30KB) and never crashes storage
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const maxDim = 320;
          let width = img.width;
          let height = img.height;
          if (width > height) {
            if (width > maxDim) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            }
          } else {
            if (height > maxDim) {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
          setCompanyFormData(prev => ({ ...prev, logoUrl: compressedDataUrl }));
        } catch {
          // Fallback to raw result if canvas fails
          setCompanyFormData(prev => ({ ...prev, logoUrl: event.target.result }));
        }
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleResetCompanyForm = () => {
    setCompanyFormData(initialCompanyFormData);
  };

  const handleSaveCompanySubmit = async (e) => {
    e?.preventDefault();

    const companyName = (companyFormData.name || '').trim();
    if (!companyName) {
      alert("Please enter a Company Name.");
      return;
    }

    // Auto-generate fallback email if not provided
    let companyEmail = (companyFormData.email || '').trim();
    if (!companyEmail) {
      const slug = companyName.toLowerCase().replace(/[^a-z0-9]/g, '');
      companyEmail = `recruiter@${slug || 'partner'}.com`;
    }

    // Auto-generate fallback password if not provided
    let finalPassword = (companyFormData.password || '').trim();
    if (!finalPassword) {
      const randomNum = Math.floor(1000 + Math.random() * 9000);
      finalPassword = `Company@${randomNum}`;
    }

    const preparedCompany = {
      ...companyFormData,
      name: companyName,
      email: companyEmail,
      password: finalPassword,
      website: (companyFormData.website || '').trim(),
      candidatesCount: companyFormData.candidatesCount || 2,
      updatedAt: new Date().toISOString()
    };

    if (editingCompanyId) {
      setCompaniesList(prev => prev.map(c => c.id === editingCompanyId ? { ...c, ...preparedCompany } : c));
      try {
        await setDoc(doc(db, "bharatam_partner_companies", editingCompanyId), preparedCompany, { merge: true });
      } catch (err) {
        console.warn("Firestore company update warning:", err);
      }
      alert(`Company "${companyName}" updated successfully!`);
    } else {
      const newId = `comp-${Date.now()}`;
      const newComp = {
        id: newId,
        ...preparedCompany
      };
      setCompaniesList(prev => [newComp, ...prev]);
      try {
        await setDoc(doc(db, "bharatam_partner_companies", newId), newComp);
      } catch (err) {
        console.warn("Firestore company save warning:", err);
      }
      alert(`New hiring partner company "${companyName}" created successfully!\n\nEmail: ${companyEmail}\nPassword: ${finalPassword}`);
    }

    // Immediately switch to the companies view so the new company is visible on screen!
    setCareerSubTab('companies');
    setCompanyFilterIndustry('All');
    setIsAddCompanyOpen(false);
    setEditingCompanyId(null);
  };

  const handleDeleteCompany = async (companyId, companyName) => {
    if (window.confirm(`Are you sure you want to remove "${companyName}" from hiring partners?`)) {
      setCompaniesList(prev => prev.filter(c => c.id !== companyId));
      try {
        await deleteDoc(doc(db, "bharatam_partner_companies", companyId));
      } catch (err) {
        console.warn("Firestore delete warning:", err);
      }
      alert(`Company "${companyName}" removed.`);
    }
  };

  const handleCopyCompanyCredentials = (company) => {
    const credText = `🏢 Company: ${company.name}\n🌐 Domain: ${company.industry}\n📧 Login Email: ${company.email}\n🔑 Password: ${company.password}\n🔗 Portal: Bharatam Recruiter Portal`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(credText).then(() => {
        setCompanyCopiedId(company.id);
        setTimeout(() => setCompanyCopiedId(null), 2500);
        alert(`Credentials for ${company.name} copied to clipboard!\n\nEmail: ${company.email}\nPassword: ${company.password}\n\nYou can share these with their HR.`);
      }).catch(() => {
        alert(`Credentials for ${company.name}:\n\nEmail: ${company.email}\nPassword: ${company.password}`);
      });
    } else {
      alert(`Credentials for ${company.name}:\n\nEmail: ${company.email}\nPassword: ${company.password}`);
    }
  };

  const handleGeneratePassword = () => {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const prefixes = ['Hiring', 'Partner', 'Recruit', 'Portal', 'Bharatam'];
    const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
    const generated = `${prefix}@${randomNum}`;
    setCompanyFormData(prev => ({ ...prev, password: generated }));
  };

  const handleTestLoginAsCompany = (company) => {
    const companyUser = {
      uid: company.id,
      fullName: company.contactPerson || company.name,
      name: company.name,
      role: 'company',
      email: company.email,
      industry: company.industry,
      companyData: company
    };
    sessionStorage.setItem('eLearningUser', JSON.stringify(companyUser));
    alert(`Switching to Recruiter Portal as ${company.name}...`);
    window.location.reload();
  };

  const handleAdminUploadMedia = async () => {
    if (!newMediaForm.courseId || !newMediaForm.title) {
      alert("Please select a Course and enter a Title");
      return;
    }
    if (!selectedFile && !newMediaForm.url) {
      alert("Please either upload a file or paste a CDN URL");
      return;
    }

    try {
      setIsUploading(true);
      setUploadProgress(0);

      let finalUrl = newMediaForm.url ? normalizeBunnyUrl(newMediaForm.url) : '';

      // If a file was selected, upload to Bunny.net first
      if (selectedFile) {
        if (newMediaForm.type === 'video') {
          // Try secure server-side upload first
          try {
            const fd = new FormData();
            fd.append('file', selectedFile, selectedFile.name);
            fd.append('title', newMediaForm.title || selectedFile.name);

            const proxyRes = await fetch('/api/upload', { method: 'POST', body: fd });
            if (proxyRes.ok) {
              const json = await proxyRes.json();
              finalUrl = json.embed || json.playback || json.url || (json.guid ? `https://iframe.mediadelivery.net/embed/${json.guid}` : '');
            } else {
              console.warn('Server proxy upload failed, falling back to client Stream upload', await proxyRes.text());
              throw new Error('Server proxy upload failed');
            }
          } catch (err) {
            console.warn('Server upload proxy error, falling back to client-side upload', err);
            // Upload directly to Bunny Stream Video Library
            const streamResp = await uploadToBunnyStream(selectedFile, newMediaForm.title, undefined, (pct) => {
              setUploadProgress(pct);
            });
            finalUrl = streamResp.url || streamResp.playbackUrl || streamResp.embedUrl || (streamResp.videoId ? `https://iframe.mediadelivery.net/embed/${streamResp.videoId}` : '');
          }
        } else {
          // Upload PDFs/others to Bunny Storage
          const { cdnUrl } = await uploadToBunny(selectedFile, 'pdfs', (pct) => {
            setUploadProgress(pct);
          });
          finalUrl = cdnUrl;
        }
      }

      const courseRef = doc(db, "bharatam_courses", newMediaForm.courseId);
      const course = coursesList.find(c => c.id === newMediaForm.courseId);
      if (!course) return;

      const subcolRef = collection(db, "bharatam_courses", newMediaForm.courseId, newMediaForm.type === 'video' ? 'videos' : 'pdfs');
      const newDocRef = doc(subcolRef);
      const generatedId = newDocRef.id;
      const arrayKey = newMediaForm.type === 'video' ? 'videos' : 'pdfs';
      const nextOrder = getNextMediaOrder(course[arrayKey] || []);

      const newMediaItem = {
        id: generatedId,
        title: newMediaForm.title,
        url: finalUrl,
        duration: newMediaForm.duration || '',
        price: newMediaForm.price || '',
        moduleId: newMediaForm.moduleId || '',
        order: nextOrder,
        status: 'Approved',
        createdAt: new Date().toISOString()
      };

      const firestoreMediaDoc = {
        approvalStatus: 'approved',
        approvedAt: new Date(),
        bunnyVideoId: newMediaForm.type === 'video' ? finalUrl : '',
        storageUrl: finalUrl,
        contentType: newMediaForm.type,
        createdAt: new Date(),
        updatedAt: new Date(),
        durationMinutes: Number(newMediaForm.duration || 0),
        fileName: newMediaForm.title,
        title: newMediaForm.title,
        thumbnailUrl: '',
        views: 0,
        isFree: newMediaForm.price === 'Free' || newMediaForm.price === '0' || !newMediaForm.price,
        order: nextOrder,
        status: 'active'
      };

      await setDoc(newDocRef, firestoreMediaDoc);

      if (newMediaForm.type === 'pdf') {
        try {
          const subcolRefPdf = collection(db, "bharatam_courses", newMediaForm.courseId, "pdf");
          const newDocRefPdf = doc(subcolRefPdf, generatedId);
          await setDoc(newDocRefPdf, firestoreMediaDoc);
        } catch (subErr) {
          console.warn("Failed to write to pdf subcol:", subErr);
        }
      }

      await updateDoc(courseRef, { updatedAt: serverTimestamp() });

      alert("Content published successfully!");
      setIsUploadMediaOpen(false);
      setSelectedFile(null);
      setUploadProgress(0);
      setIsUploading(false);
      setNewMediaForm({ courseId: '', title: '', url: '', duration: '', price: '', moduleId: '', order: '', type: 'video' });
    } catch (err) {
      console.error(err);
      setIsUploading(false);
      alert("Failed to publish content: " + err.message);
    }
  };

  return (
    <>
      <div className="h-screen bg-slate-50 flex overflow-hidden font-sans text-slate-900">

        {/* Sidebar */}
        <aside className="fixed left-0 top-0 bottom-0 w-64 bg-white border-r border-slate-200 flex-col hidden md:flex z-20">
          <div className="px-6 py-6 flex items-center gap-3">
            <div className="w-11 h-11 bg-orange-50 rounded-xl flex items-center justify-center border border-orange-100">
              <ShieldCheck className="text-orange-500 w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-black text-slate-950 tracking-tight leading-none">Super <span className="text-orange-500">Admin</span></h1>
              <p className="text-[10px] font-bold text-slate-400 uppercase mt-1">Control Panel</p>
            </div>
          </div>

          <nav className="flex-1 px-3 space-y-1 overflow-y-auto min-h-0">
            {menuItems.map((item) => {
              if (item.isGroup) {
                const isGroupActive = item.children.some(c => activeTab === c.id);
                const isOpen = transactionMenuOpen || isGroupActive;
                return (
                  <div key={item.id}>
                    <button
                      onClick={() => setTransactionMenuOpen(prev => !prev)}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${isGroupActive
                          ? 'bg-orange-50 text-orange-600'
                          : 'text-slate-500 hover:bg-orange-50 hover:text-orange-600'
                        }`}
                    >
                      <item.icon className={`w-5 h-5 ${isGroupActive ? 'text-orange-500' : 'text-slate-400'}`} />
                      <span className="flex-1 text-left">{item.label}</span>
                      {isOpen
                        ? <ChevronUp className="w-4 h-4 opacity-50" />
                        : <ChevronDown className="w-4 h-4 opacity-50" />}
                    </button>
                    {isOpen && (
                      <div className="ml-4 mt-0.5 space-y-0.5 border-l-2 border-orange-100 pl-2">
                        {item.children.map(child => (
                          <button
                            key={child.id}
                            onClick={() => { setActiveTab(child.id); }}
                            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-bold text-sm transition-all ${activeTab === child.id
                                ? 'bg-orange-500 text-white shadow-sm'
                                : 'text-slate-500 hover:bg-orange-50 hover:text-orange-600'
                              }`}
                          >
                            <child.icon className={`w-4 h-4 ${activeTab === child.id ? 'text-white' : 'text-slate-400'}`} />
                            {child.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              }
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    if (item.id === 'webinars') {
                      setSelectedWebinarDetail(null);
                    }
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${activeTab === item.id
                      ? 'bg-orange-500 text-white shadow-sm'
                      : 'text-slate-500 hover:bg-orange-50 hover:text-orange-600'
                    }`}
                >
                  <item.icon className={`w-5 h-5 ${activeTab === item.id ? 'text-white' : 'text-slate-400'}`} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-slate-100 shrink-0 bg-white">
            <button
              onClick={onLogout}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl font-black text-sm text-red-600 bg-red-50 hover:bg-red-100 hover:text-red-700 transition-all group cursor-pointer border border-red-100 shadow-2xs"
            >
              <LogOut className="w-5 h-5 text-red-500 group-hover:scale-105 transition-transform" />
              <span>Logout</span>
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 overflow-y-auto pb-24 md:pb-0 relative md:ml-64">
          {promoSettings.enabled && !isPromoDismissed && (!promoSettings.endsAt || new Date(promoSettings.endsAt) > new Date()) && (
            <div className="bg-gradient-to-r from-orange-600 to-amber-500 text-white px-4 py-2.5 flex items-center justify-between text-xs font-bold shadow-md relative z-40 transition-all">
              <div className="flex-1 flex items-center justify-center gap-2 flex-wrap">
                <span className="bg-white/20 px-2 py-0.5 rounded text-[10px] uppercase tracking-wider">Promotion</span>
                <span>{promoSettings.message}</span>
                {(() => {
                  if (!promoSettings.endsAt) return null;
                  const diffMs = new Date(promoSettings.endsAt) - new Date();
                  if (diffMs <= 0) return null;
                  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
                  let countdownText = '';
                  if (diffDays >= 1) {
                    countdownText = `${diffDays + 1} days left`;
                  } else {
                    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
                    if (diffHours >= 1) {
                      countdownText = `${diffHours} hours left`;
                    } else {
                      const diffMinutes = Math.floor(diffMs / (1000 * 60));
                      countdownText = `${diffMinutes} mins left`;
                    }
                  }
                  return (
                    <span className="bg-red-500/80 px-2.5 py-0.5 rounded-full text-[10px] uppercase tracking-wider font-black flex items-center gap-1 animate-pulse border border-red-400/30">
                      ⏳ {countdownText}
                    </span>
                  );
                })()}
                {promoSettings.courseId && (
                  <button
                    onClick={() => {
                      setActiveTab('approvals');
                    }}
                    className="ml-2 bg-white text-orange-600 hover:bg-orange-50 px-2.5 py-0.5 rounded-lg transition-all"
                  >
                    View Details
                  </button>
                )}
                {promoSettings.linkUrl && (
                  <a
                    href={promoSettings.linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-2 bg-white text-orange-600 hover:bg-orange-50 px-2.5 py-0.5 rounded-lg transition-all inline-flex items-center gap-1"
                  >
                    Learn More <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <button 
                onClick={() => setIsPromoDismissed(true)}
                className="text-white/80 hover:text-white hover:bg-white/10 p-1 rounded-full transition-colors"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </div>
          )}

          <header className="bg-white/90 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-4 sticky top-0 z-30">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-xl sm:text-2xl font-black text-slate-950 capitalize flex items-center gap-2">
                  {activeTab === 'overview' && <LayoutDashboard className="w-6 h-6 text-orange-500" />}
                  {activeTab === 'approvals' && <CheckSquare className="w-6 h-6 text-orange-500" />}
                  {activeTab === 'people' && <Users className="w-6 h-6 text-orange-500" />}
                  {activeTab === 'webinars' && <Video className="w-6 h-6 text-orange-500" />}
                  {activeTab === 'subscription' && <Award className="w-6 h-6 text-orange-500" />}
                  {activeTab === 'career_guidance' && <BookOpen className="w-6 h-6 text-orange-500" />}
                  {activeTab === 'advertisements' && <Megaphone className="w-6 h-6 text-orange-500" />}
                  {activeTab === 'reviews' && <MessageSquare className="w-6 h-6 text-orange-500" />}
                  {activeTab === 'settings' && <Settings className="w-6 h-6 text-orange-500" />}
                  {activeTab === 'transactions' && <DollarSign className="w-6 h-6 text-orange-500" />}
                  {activeTab === 'withdrawals' && <ArrowDownLeft className="w-6 h-6 text-orange-500" />}
                  {activeTab === 'trainer_wallet' && <Wallet className="w-6 h-6 text-orange-500" />}
                  {activeTab === 'support' && <ShieldAlert className="w-6 h-6 text-orange-500" />}
                  {activeTab === 'backup_restore' && <Database className="w-6 h-6 text-orange-500" />}
                  {activeTab === 'trainer_wallet'
                    ? 'Trainer Wallet'
                    : activeTab === 'career_guidance'
                      ? 'Career Guidance'
                      : activeTab === 'advertisements'
                        ? 'Manage Advertisement'
                        : activeTab.replace(/_/g, ' ')}
                </h2>
              </div>
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="relative flex-1 md:flex-none">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search anything..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="bg-slate-50 pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-orange-300 focus:bg-white outline-none w-full md:w-72 transition-all text-sm font-bold text-slate-900 placeholder:text-slate-400"
                  />
                </div>
                <div className="flex items-center gap-3 sm:pl-4 sm:border-l border-slate-200">
                  <div className="text-right hidden sm:block">
                    <p className="text-sm font-bold text-slate-900 leading-none">{user?.fullName || "System Admin"}</p>
                    <p className="text-[10px] font-bold text-orange-500 uppercase mt-1 tracking-wider">Super Admin</p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-orange-500 border border-orange-100">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <button
                    onClick={onLogout}
                    className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 active:scale-95 text-red-600 font-black text-xs transition-all border border-red-200/80 cursor-pointer shadow-xs"
                    title="Sign Out from Super Admin"
                  >
                    <LogOut className="w-4 h-4 text-red-500 stroke-[2.5]" />
                    <span className="hidden sm:inline font-black">Logout</span>
                  </button>
                </div>
              </div>
            </div>
          </header>

          <div className="px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1500px] mx-auto">
            <AnimatePresence mode="wait">
              {activeTab === 'overview' && (
                <motion.div
                  key="overview"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-6"
                >
                  {/* ── Welcome Header ── */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <h2 className="text-2xl font-bold text-slate-900">Welcome back, {user?.fullName?.split(' ')[0] || 'Admin'}! 👋</h2>
                      <p className="text-sm text-slate-400 mt-0.5">Here's what's happening with your platform today.</p>
                    </div>
                    <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 shadow-sm self-start sm:self-auto">
                      <span>📅</span>
                      <span>{new Date().toLocaleDateString('en-IN', { month: 'short', day: '2-digit', year: 'numeric' })}</span>
                    </div>
                  </div>

                  {/* ── Stat Cards with Sparklines ── */}
                  {(() => {
                    // Total Students now comes from learners collection
                    const totalStudents = learnersList.length;
                    const activeCourses = coursesList.filter(c => c.status === 'Approved').length;
                    const totalRevenue = purchasesList.reduce((sum, purchase) => sum + getPurchaseAmount(purchase), 0);
                    const totalEnrollments = coursesList.reduce((s, c) => s + (c.enrollmentCount || c.studentsEnrolled || 0), 0) || purchasesList.length;

                    const getBezierPath = (pts) => {
                      if (pts.length < 2) return '';
                      let path = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
                      for (let i = 0; i < pts.length - 1; i++) {
                        const p0 = pts[i];
                        const p1 = pts[i + 1];
                        const cpX1 = p0.x + (p1.x - p0.x) / 2;
                        const cpY1 = p0.y;
                        const cpX2 = p0.x + (p1.x - p0.x) / 2;
                        const cpY2 = p1.y;
                        path += ` C${cpX1.toFixed(1)},${cpY1.toFixed(1)} ${cpX2.toFixed(1)},${cpY2.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
                      }
                      return path;
                    };


                    const Spark = ({ data, color, active }) => {
                      const max = Math.max(...data, 1); const W = 90, H = 36;
                      const pts = data.map((v, i) => ({ x: (i / (data.length - 1)) * W, y: H - 4 - ((v / max) * (H - 8)) }));
                      const line = getBezierPath(pts);
                      const area = `${line} L${W},${H} L0,${H} Z`;
                      return (
                        <svg viewBox={`0 0 ${W} ${H}`} className="w-24 h-10" preserveAspectRatio="none">
                          <defs>
                            <linearGradient id={`spg-${color}`} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor={color} stopOpacity="0.2" />
                              <stop offset="100%" stopColor={color} stopOpacity="0.0" />
                            </linearGradient>
                          </defs>
                          <path d={area} fill={`url(#spg-${color})`} />
                          <path d={line} fill="none" stroke={color} strokeWidth={active ? 2.5 : 1.8} strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      );
                    };

                    const cards = [
                      { id: 'earnings', title: 'Total Earnings', value: `₹${totalRevenue.toLocaleString()}`, icon: '💰', spark: weeklySeries(purchasesList, getPurchaseAmount), color: '#10b981', iconBg: 'bg-emerald-50 border-emerald-100 text-emerald-600', ringColor: 'border-emerald-400 shadow-emerald-100 ring-emerald-200 hover:border-emerald-200' },
                      { id: 'students', title: 'Total Students', value: totalStudents, icon: '👥', spark: weeklySeries(learnersList), color: '#6366f1', iconBg: 'bg-indigo-50 border-indigo-100 text-indigo-600', ringColor: 'border-indigo-400 shadow-indigo-100 ring-indigo-200 hover:border-indigo-200' },
                      { id: 'courses', title: 'Active Courses', value: activeCourses, icon: '📚', spark: weeklySeries(coursesList.filter(c => c.status === 'Approved')), color: '#f59e0b', iconBg: 'bg-amber-50 border-amber-100 text-amber-600', ringColor: 'border-amber-400 shadow-amber-100 ring-amber-200 hover:border-amber-200' },
                      { id: 'enrollments', title: 'Total Enrollments', value: totalEnrollments, icon: '📊', spark: weeklySeries(purchasesList), color: '#8b5cf6', iconBg: 'bg-violet-50 border-violet-100 text-violet-600', ringColor: 'border-violet-400 shadow-violet-100 ring-violet-200 hover:border-violet-200' },
                    ];
                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                        {cards.map((c, i) => {
                          const isActive = activeOverviewCard === c.id;
                          return (
                            <div
                              key={i}
                              onClick={() => setActiveOverviewCard(prev => prev === c.id ? null : c.id)}
                              className={`bg-white rounded-2xl border shadow-sm p-5 flex items-center cursor-pointer transition-all select-none
                              ${isActive ? c.ringColor : 'border-slate-100 hover:shadow-md hover:-translate-y-0.5'}`}
                            >
                              <div className="flex items-center gap-3.5">
                                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl flex-shrink-0 border transition-colors ${c.iconBg}`}>{c.icon}</div>
                                <div>
                                  <p className="text-[10px] font-bold text-slate-405 uppercase tracking-wider">{c.title}</p>
                                  <p className={`text-2xl font-black leading-tight mt-1 transition-colors ${isActive ? 'text-slate-950' : 'text-slate-855'}`}>{c.value}</p>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {/* ── Charts Row ── */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Earnings Overview */}
                    {(() => {
                      const isActive = activeOverviewCard === 'earnings';
                      // Build weekly buckets from real purchase data
                      const now = new Date();
                      const weekLabels = Array.from({ length: 5 }, (_, i) => {
                        const d = new Date(now); d.setDate(d.getDate() - (4 - i) * 7);
                        return d.toLocaleDateString('en-IN', { month: 'short', day: '2-digit' });
                      });
                      const pts = weeklySeries(purchasesList, getPurchaseAmount, now);
                      const maxV = Math.max(...pts, 1);
                      const W = 300, H = 120, pL = 36, pB = 22, pT = 12, cH = H - pB - pT, cW = W - pL - 8;
                      const points = pts.map((v, i) => ({ x: pL + (i / (pts.length - 1)) * cW, y: pT + cH - (v / maxV) * cH }));
                      const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
                      const area = `${line} L${points[pts.length - 1].x.toFixed(1)},${(pT + cH).toFixed(1)} L${points[0].x.toFixed(1)},${(pT + cH).toFixed(1)} Z`;
                      const totalEarnings = purchasesList.reduce((s, p) => s + getPurchaseAmount(p), 0);
                      // Y-axis labels based on real max
                      const yMax = Math.ceil(maxV / 1000) * 1000 || 1000;
                      const yLbls = Array.from({ length: 5 }, (_, i) => {
                        const v = Math.round((i / (4)) * yMax);
                        return v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`;
                      });
                      return (
                        <motion.div
                          animate={{ borderColor: isActive ? '#f97316' : '#e2e8f0', boxShadow: isActive ? '0 4px 24px 0 #fed7aa80' : '0 1px 3px 0 #0001' }}
                          transition={{ duration: 0.3 }}
                          className="bg-white rounded-2xl border shadow-sm p-5"
                        >
                          <div className="flex items-center justify-between mb-1">
                            <div>
                              <h4 className="text-sm font-semibold text-slate-900">Earnings Overview</h4>
                              {isActive && (
                                <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="text-xs text-orange-500 font-medium mt-0.5">
                                  Total: ₹{totalEarnings.toLocaleString()}
                                </motion.p>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              {isActive && <span className="w-2 h-2 bg-orange-500 rounded-full animate-pulse" />}
                              <span className="text-xs font-medium text-slate-500 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg">This Month ▾</span>
                            </div>
                          </div>
                          <svg viewBox={`0 0 ${W} ${H}`} className="w-full mt-3" style={{ height: '160px' }} preserveAspectRatio="none">
                            <defs>
                              <linearGradient id="eg2" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#f97316" stopOpacity={isActive ? 0.35 : 0.2} />
                                <stop offset="100%" stopColor="#f97316" stopOpacity="0.02" />
                              </linearGradient>
                            </defs>
                            {yLbls.map((l, i) => { const y = pT + cH - (i / (yLbls.length - 1)) * cH; return (<g key={i}><line x1={pL} y1={y} x2={W - 8} y2={y} stroke={isActive ? '#fed7aa' : '#f1f5f9'} strokeWidth="1" /><text x={pL - 4} y={y + 3} fontSize="7" fill="#94a3b8" textAnchor="end">{l}</text></g>); })}
                            <path d={area} fill="url(#eg2)" />
                            <motion.path
                              d={line}
                              fill="none"
                              stroke="#f97316"
                              strokeWidth={isActive ? 3 : 2.5}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              animate={{ strokeWidth: isActive ? 3 : 2.5 }}
                            />
                            {points.map((p, i) => (
                              <circle
                                key={i}
                                cx={p.x}
                                cy={p.y}
                                r={isActive ? 4.5 : 3.5}
                                fill="white"
                                stroke="#f97316"
                                strokeWidth={isActive ? 2.5 : 2}
                                style={{ transition: 'r 0.25s ease, stroke-width 0.25s ease' }}
                              >
                                {isActive && (
                                  <title>₹{pts[i].toLocaleString()}</title>
                                )}
                              </circle>
                            ))}
                          </svg>
                          <div className="flex justify-between mt-1">{weekLabels.map((m, i) => <span key={i} className="text-[10px] font-medium text-slate-400">{m}</span>)}</div>
                        </motion.div>
                      );
                    })()}
                    {/* Student Growth */}
                    {(() => {
                      const isActive = activeOverviewCard === 'students';
                      const now = new Date();
                      const weekLabels = Array.from({ length: 5 }, (_, i) => {
                        const d = new Date(now); d.setDate(d.getDate() - (4 - i) * 7);
                        return d.toLocaleDateString('en-IN', { month: 'short', day: '2-digit' });
                      });
                      // Use learnersList for real student data
                      const vals = weeklySeries(learnersList, undefined, now);
                      const maxV = Math.max(...vals, 1);
                      const yTicks = [0, Math.round(maxV * 0.33), Math.round(maxV * 0.66), maxV];
                      return (
                        <motion.div
                          animate={{ borderColor: isActive ? '#f97316' : '#e2e8f0', boxShadow: isActive ? '0 4px 24px 0 #fed7aa80' : '0 1px 3px 0 #0001' }}
                          transition={{ duration: 0.3 }}
                          className="bg-white rounded-2xl border shadow-sm p-5"
                        >
                          <div className="flex items-center justify-between mb-1">
                            <div>
                              <h4 className="text-sm font-semibold text-slate-900">Student Growth</h4>
                              {isActive && (
                                <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="text-xs text-orange-500 font-medium mt-0.5">
                                  Total: {learnersList.length} students
                                </motion.p>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              {isActive && <span className="w-2 h-2 bg-orange-500 rounded-full animate-pulse" />}
                              <span className="text-xs font-medium text-slate-500 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg">This Month ▾</span>
                            </div>
                          </div>
                          <div className="flex gap-2 mt-3" style={{ height: '160px' }}>
                            <div className="flex flex-col justify-between pb-6 shrink-0">{[...yTicks].reverse().map((t, i) => <span key={i} className="text-[9px] font-medium text-slate-300 text-right w-5">{t}</span>)}</div>
                            <div className="flex-1 flex items-end gap-2 pb-6">
                              {vals.map((v, i) => (
                                <div key={i} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5">
                                  <motion.div
                                    initial={{ scaleY: 0 }}
                                    animate={{ scaleY: 1, height: `${(v / maxV) * 100}%` }}
                                    transition={{ duration: 0.5, delay: i * 0.08, ease: 'easeOut' }}
                                    style={{ transformOrigin: 'bottom' }}
                                    className={`w-full rounded-t-lg transition-colors ${isActive
                                        ? (i === vals.length - 1 ? 'bg-orange-600' : 'bg-orange-400')
                                        : (i === vals.length - 1 ? 'bg-orange-500' : 'bg-orange-300')
                                      }`}
                                  />
                                  <span className="text-[9px] font-medium text-slate-400 leading-none whitespace-nowrap">{weekLabels[i]}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </motion.div>
                      );
                    })()}
                  </div>

                  {/* ── Recent Course Uploads + Revenue Breakdown ── */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-50">
                        <h4 className="text-sm font-semibold text-slate-900">Recent Course Uploads</h4>
                        <button onClick={() => setActiveTab('approvals')} className="text-sm font-medium text-orange-500 hover:text-orange-600 transition-colors">View All</button>
                      </div>
                      <div className="divide-y divide-slate-50">
                        {coursesList.length === 0 ? (<div className="py-10 text-center text-slate-400 text-sm">No courses yet</div>) : coursesList.slice(0, 5).map((course) => {
                          const isApproved = course.status === 'Approved'; const isPending = course.status === 'Pending Review' || course.status === 'Pending';
                          const dateStr = course.createdAt ? (() => { try { const d = course.createdAt.seconds ? new Date(course.createdAt.seconds * 1000) : new Date(course.createdAt); return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' }); } catch { return ''; } })() : '';
                          return (<div key={course.id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50/60 transition-colors">
                            <div className="w-9 h-9 rounded-xl overflow-hidden bg-orange-50 flex-shrink-0 border border-orange-100">{course.thumbnail ? <img src={course.thumbnail} alt="" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-base">📚</div>}</div>
                            <div className="flex-1 min-w-0"><p className="text-sm font-medium text-slate-900 truncate">{course.title}</p><p className="text-xs text-slate-400 truncate">{course.subject || course.category || 'General'}</p></div>
                            <span className={`flex-shrink-0 text-[10px] font-semibold uppercase tracking-wide px-2.5 py-1 rounded-full border ${isApproved ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : isPending ? 'bg-amber-50 text-amber-600 border-amber-100' : 'bg-slate-50 text-slate-500 border-slate-100'}`}>{isApproved ? 'Approved' : isPending ? 'Pending Review' : course.status || 'Draft'}</span>
                            {dateStr && <span className="flex-shrink-0 text-xs text-slate-400 hidden sm:block">{dateStr}</span>}
                          </div>);
                        })}
                      </div>
                    </div>
                    {/* Revenue Breakdown Donut */}
                    {(() => {
                      const catMap = {};
                      coursesList.forEach(c => {
                        const cat = c.subject || c.category || 'General';
                        const price = Number(c.price) || 0;
                        catMap[cat] = (catMap[cat] || 0) + price;
                      });
                      const entries = Object.entries(catMap).sort((a, b) => b[1] - a[1]).slice(0, 4);
                      const total = entries.reduce((s, [, v]) => s + v, 0) || 1;
                      const colors = ['#f97316', '#fb923c', '#fdba74', '#fed7aa'];

                      const DonutChart = () => {
                        const R = 52, cx = 64, cy = 64, stroke = 18, circ = 2 * Math.PI * R;
                        let offset = 0;
                        return (
                          <svg viewBox="0 0 128 128" className="w-36 h-36 flex-shrink-0">
                            {entries.map(([, val], i) => {
                              const pct = val / total;
                              const dash = pct * circ;
                              const gap = circ - dash;
                              const seg = <circle key={i} cx={cx} cy={cy} r={R} fill="none" stroke={colors[i]} strokeWidth={stroke} strokeDasharray={`${dash} ${gap}`} strokeDashoffset={-offset * circ} style={{ transform: 'rotate(-90deg)', transformOrigin: '50% 50%' }} />;
                              offset += pct;
                              return seg;
                            })}
                            <text x={cx} y={cy - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">₹{total.toLocaleString()}</text>
                            <text x={cx} y={cy + 8} textAnchor="middle" fontSize="7" fill="#94a3b8">Total Revenue</text>
                          </svg>
                        );
                      };

                      return (
                        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                          <div className="px-5 py-4 border-b border-slate-50">
                            <h4 className="text-sm font-semibold text-slate-900">Revenue Breakdown</h4>
                          </div>
                          <div className="p-5">
                            <div className="flex items-center gap-5 mb-4">
                              <DonutChart />
                              <div className="flex-1 min-w-0 space-y-2.5">
                                {entries.length === 0 ? (
                                  <p className="text-sm text-slate-400">No revenue data yet</p>
                                ) : entries.map(([cat, val], i) => (
                                  <div key={i} className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0 flex-1">
                                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: colors[i] }} />
                                      <span className="text-xs font-medium text-slate-600 truncate">{cat}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 flex-shrink-0">
                                      <span className="text-xs font-semibold text-slate-900 whitespace-nowrap">₹{val.toLocaleString()}</span>
                                      <span className="text-[10px] text-slate-400 whitespace-nowrap">({Math.round(val / total * 100)}%)</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                            <button onClick={() => setActiveTab('approvals')} className="w-full flex items-center justify-center gap-2 py-2.5 border border-orange-200 text-orange-500 text-xs font-medium rounded-xl hover:bg-orange-50 transition-colors">
                              <ArrowRight className="w-3.5 h-3.5" /> View Full Report
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* ── Bottom Summary Stats ── */}
                  {(() => {
                    // Total Students from learners collection
                    const totalStudents = learnersList.length;

                    // CALCULATE REAL TOTAL REVENUE from purchases
                    const totalRevenue = purchasesList.reduce((sum, purchase) => {
                      return sum + getPurchaseAmount(purchase);
                    }, 0);

                    // CALCULATE REAL TOTAL PAYOUTS
                    // Method 1: Sum of actual completed payouts from payouts collection
                    const actualPayouts = payoutsList.reduce((sum, payout) => {
                      const amount = Number(payout.amount || 0);
                      // Only count completed/approved/paid payouts
                      if (payout.status === 'completed' || payout.status === 'approved' || payout.status === 'paid') {
                        return sum + amount;
                      }
                      return sum;
                    }, 0);

                    // Calculate based on dynamic course commissions or global commission
                    const estimatedPayouts = purchasesList.reduce((sum, p) => {
                      const amount = getPurchaseAmount(p);
                      const matchedCourse = coursesList.find(c => c.id === p.courseId);
                      const commission = typeof p.commission === 'number'
                        ? p.commission
                        : ((matchedCourse && typeof matchedCourse.commission === 'number') ? matchedCourse.commission : globalCommission);
                      const trainerShare = (100 - commission) / 100;
                      return sum + Math.round(amount * trainerShare);
                    }, 0) || Math.round(totalRevenue * ((100 - globalCommission) / 100));

                    // Use actual payouts if available, otherwise show estimated
                    const totalPayouts = actualPayouts > 0 ? actualPayouts : estimatedPayouts;

                    const scrollMainTop = () => {
                      const mainEl = document.querySelector('main');
                      if (mainEl) mainEl.scrollTo({ top: 0, behavior: 'smooth' });
                    };

                    const bottomStatCards = [
                      {
                        icon: '🎓',
                        label: 'Total Courses',
                        value: coursesList.length,
                        title: 'View all courses',
                        action: () => {
                          setSelectedCourseId(null);
                          setApprovalTab('all');
                          setActiveTab('approvals');
                          scrollMainTop();
                        }
                      },
                      {
                        icon: '👥',
                        label: 'Total Students',
                        value: totalStudents,
                        title: 'View all students',
                        action: () => {
                          setPeopleTab('students');
                          setActiveTab('people');
                          scrollMainTop();
                        }
                      },
                      {
                        icon: '💰',
                        label: 'Total Revenue',
                        value: `₹${totalRevenue.toLocaleString()}`,
                        title: 'View platform revenue & transactions',
                        action: () => {
                          setTransactionMenuOpen(true);
                          setActiveTab('transactions');
                          scrollMainTop();
                        }
                      },
                      {
                        icon: '💸',
                        label: 'Total Payouts',
                        value: `₹${totalPayouts.toLocaleString()}`,
                        title: 'View payouts & withdrawal requests',
                        action: () => {
                          setTransactionMenuOpen(true);
                          setActiveTab('withdrawals');
                          scrollMainTop();
                        }
                      }
                    ];

                    return (<div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      {bottomStatCards.map((s, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={s.action}
                          title={s.title}
                          className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 flex items-center justify-between gap-3 hover:border-orange-300 hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] transition-all cursor-pointer text-left w-full group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center text-xl flex-shrink-0 border border-orange-100 group-hover:scale-105 transition-transform">{s.icon}</div>
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-slate-400 group-hover:text-orange-600 transition-colors truncate">{s.label}</p>
                              <p className="text-xl font-bold text-slate-900 leading-tight truncate">{s.value}</p>
                            </div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-orange-500 group-hover:translate-x-0.5 transition-all flex-shrink-0" />
                        </button>
                      ))}
                    </div>);
                  })()}

                  {/* ── Quick Actions ── */}
                  <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
                    <h3 className="text-sm font-semibold text-slate-900 mb-4">Quick Actions</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[{ label: 'Create Course', icon: BookOpen, bg: 'bg-orange-50', color: 'text-orange-600', border: 'border-orange-100', action: () => setIsCreateCourseOpen(true) }, { label: 'Manage Ads', icon: Megaphone, bg: 'bg-sky-50', color: 'text-sky-600', border: 'border-sky-100', action: () => setIsManageAdsOpen(true) }, { label: 'Add Category', icon: Tags, bg: 'bg-amber-50', color: 'text-amber-600', border: 'border-amber-100', action: () => setIsAddCategoryOpen(true) }, { label: 'View People', icon: Users, bg: 'bg-violet-50', color: 'text-violet-600', border: 'border-violet-100', action: () => { setActiveTab('people'); const mainEl = document.querySelector('main'); if (mainEl) mainEl.scrollTo({ top: 0, behavior: 'smooth' }); } }].map((a, i) => (
                        <button key={i} type="button" onClick={a.action} className={`flex items-center gap-3 px-4 py-3.5 rounded-xl border ${a.border} ${a.bg} hover:brightness-95 hover:shadow-sm hover:-translate-y-0.5 active:scale-[0.98] transition-all cursor-pointer group`}>
                          <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center shadow-sm flex-shrink-0 group-hover:scale-105 transition-transform"><a.icon className={`w-4 h-4 ${a.color}`} /></div>
                          <span className={`text-sm font-medium ${a.color} text-left leading-tight`}>{a.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                </motion.div>
              )}

              {activeTab === 'approvals' && (
                <motion.div
                  key="approvals"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-6"
                >
                  <div className="bg-white p-3 sm:p-4 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => setApprovalTab('all')}
                        className={`px-3.5 py-2 rounded-lg font-bold text-sm transition-colors flex items-center gap-2 ${approvalTab === 'all' ? 'bg-orange-500 text-white shadow-sm' : 'bg-slate-50 text-slate-500 hover:bg-orange-50 hover:text-orange-500'}`}>
                        <Users className="w-4 h-4" /> All
                      </button>
                      <button
                        onClick={() => setApprovalTab('pending')}
                        className={`px-3.5 py-2 rounded-lg font-bold text-sm transition-colors flex items-center gap-2 ${approvalTab === 'pending' ? 'bg-orange-500 text-white shadow-sm' : 'bg-slate-50 text-slate-500 hover:bg-orange-50 hover:text-orange-500'}`}>
                        <Clock className="w-4 h-4" /> Pending
                      </button>
                      <button
                        onClick={() => setApprovalTab('approved_courses')}
                        className={`px-3.5 py-2 rounded-lg font-bold text-sm transition-colors flex items-center gap-2 ${approvalTab === 'approved_courses' ? 'bg-emerald-500 text-white shadow-sm' : 'bg-slate-50 text-slate-500 hover:bg-emerald-50 hover:text-emerald-500'}`}>
                        <CheckCircle className="w-4 h-4" /> Approved Courses
                      </button>
                    </div>
                  </div>

                  {selectedCourseId ? (
                    renderCourseMaterialsPage(coursesList.find(c => c.id === selectedCourseId))
                  ) : isLoading ? (
                    <div className="py-20 text-center text-gray-400 font-bold text-lg">Loading...</div>
                  ) : (
                    <div className="w-full">
                      {approvalTab === 'all' && (
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 mb-2">
                            <Users className="w-5 h-5 text-orange-500" />
                            <h4 className="text-lg font-black text-gray-900">All Courses</h4>
                          </div>
                          {renderTableGroupedCourseApprovalList(coursesList, 'No courses currently exist on the platform.')}
                        </div>
                      )}

                      {approvalTab === 'pending' && (
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 mb-2">
                            <Clock className="w-5 h-5 text-orange-500" />
                            <h4 className="text-lg font-black text-gray-900">Pending Review</h4>
                          </div>
                          {(() => {
                            const pendingList = coursesList.filter(c => {
                              if (!c) return false;
                              const videos = (c.videos || []);
                              const pdfs = (c.pdfs || []);
                              const allVideosApproved = videos.length === 0 ? true : videos.every(v => isApprovedStatus(v.status));
                              const allPdfsApproved = pdfs.length === 0 ? true : pdfs.every(p => isApprovedStatus(p.status));
                              const courseApproved = isApprovedStatus(c.status) && allVideosApproved && allPdfsApproved;
                              return !courseApproved; // include only courses that are NOT fully approved
                            });
                            return renderTableGroupedCourseApprovalList(pendingList, 'No pending courses require review.');
                          })()}
                        </div>
                      )}

                      {approvalTab === 'approved_courses' && (
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 mb-2">
                            <CheckCircle className="w-5 h-5 text-emerald-500" />
                            <h4 className="text-lg font-black text-gray-900">Officially Approved Courses</h4>
                          </div>
                          {(() => {
                            const approvedList = coursesList.filter(c => {
                              if (!c) return false;
                              const videos = (c.videos || []);
                              const pdfs = (c.pdfs || []);
                              const allVideosApproved = videos.length === 0 ? true : videos.every(v => isApprovedStatus(v.status));
                              const allPdfsApproved = pdfs.length === 0 ? true : pdfs.every(p => isApprovedStatus(p.status));
                              return isApprovedStatus(c.status) && allVideosApproved && allPdfsApproved;
                            });
                            return renderTableGroupedCourseApprovalList(approvedList, 'No approved courses yet.');
                          })()}
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              )}

              {activeTab === 'people' && (
                <motion.div
                  key="people"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-6"
                >
                  {/* Stats Row (Clickable Tabs) */}
                  {(() => {
                    // Use learnersList for students count
                    const students = learnersList;
                    const trainers = usersList.filter(u => (u.role || '').toLowerCase() === 'trainer');
                    const totalUsers = learnersList.length + trainers.length;
                    const blocked = [...learnersList, ...trainers].filter(u => u.isBlocked);
                    const active = totalUsers - blocked.length;

                    const peopleStatCards = [
                      {
                        key: 'total',
                        label: 'Total Users',
                        value: totalUsers,
                        bg: 'bg-violet-50',
                        activeBorder: 'border-violet-400 ring-2 ring-violet-100 shadow-md',
                        icon: '👥',
                        isActive: peopleTab === 'all' && peopleStatusFilter === 'all',
                        action: () => {
                          setPeopleTab('all');
                          setPeopleStatusFilter('all');
                        }
                      },
                      {
                        key: 'students',
                        label: 'Students',
                        value: students.length,
                        bg: 'bg-blue-50',
                        activeBorder: 'border-blue-400 ring-2 ring-blue-100 shadow-md',
                        icon: '🎓',
                        isActive: peopleTab === 'students' && peopleStatusFilter === 'all',
                        action: () => {
                          setPeopleTab('students');
                          setPeopleStatusFilter('all');
                        }
                      },
                      {
                        key: 'trainers',
                        label: 'Trainers',
                        value: trainers.length,
                        bg: 'bg-orange-50',
                        activeBorder: 'border-orange-400 ring-2 ring-orange-100 shadow-md',
                        icon: '🏫',
                        isActive: peopleTab === 'trainers' && peopleStatusFilter === 'all',
                        action: () => {
                          setPeopleTab('trainers');
                          setPeopleStatusFilter('all');
                        }
                      },
                      {
                        key: 'active',
                        label: 'Active',
                        value: active,
                        bg: 'bg-emerald-50',
                        activeBorder: 'border-emerald-400 ring-2 ring-emerald-100 shadow-md',
                        icon: '✅',
                        isActive: peopleStatusFilter === 'active',
                        action: () => {
                          if (peopleStatusFilter === 'active') {
                            setPeopleStatusFilter('all');
                          } else {
                            setPeopleTab('all');
                            setPeopleStatusFilter('active');
                          }
                        }
                      },
                    ];

                    return (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {peopleStatCards.map(stat => (
                          <button
                            key={stat.key}
                            type="button"
                            onClick={stat.action}
                            className={`bg-white rounded-2xl p-4 border shadow-sm flex items-center gap-3 text-left w-full transition-all cursor-pointer hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] ${
                              stat.isActive ? stat.activeBorder : 'border-gray-100 hover:border-orange-200'
                            }`}
                          >
                            <div className={`w-11 h-11 ${stat.bg} rounded-xl flex items-center justify-center text-xl flex-shrink-0`}>{stat.icon}</div>
                            <div className="min-w-0">
                              <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider truncate">{stat.label}</p>
                              <p className="text-2xl font-black text-gray-900 leading-tight">{stat.value}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    );
                  })()}

                  {/* Header: Tabs + Search */}
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-3 flex flex-col md:flex-row items-center gap-3">
                    <div className="flex flex-wrap gap-1 bg-gray-50 p-1 rounded-xl w-full md:w-auto">
                      {[
                        { key: 'all', label: 'All Users', icon: '👥' },
                        { key: 'students', label: 'Students', icon: '🎓' },
                        { key: 'trainers', label: 'Trainers', icon: '🏫' },
                      ].map(tab => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setPeopleTab(tab.key)}
                          className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg font-bold text-sm transition-all cursor-pointer ${peopleTab === tab.key
                              ? 'bg-white text-gray-900 shadow-sm border border-gray-100'
                              : 'text-gray-400 hover:text-gray-600'
                            }`}
                        >
                          <span>{tab.icon}</span> {tab.label}
                          <span className={`ml-1 px-1.5 py-0.5 rounded-md text-[10px] font-black ${peopleTab === tab.key ? 'bg-orange-100 text-orange-600' : 'bg-gray-100 text-gray-400'
                            }`}>
                            {tab.key === 'all'
                              ? learnersList.length + usersList.filter(u => (u.role || '').toLowerCase() === 'trainer').length
                              : tab.key === 'students'
                                ? learnersList.length
                                : usersList.filter(u => (u.role || '').toLowerCase() === 'trainer').length}
                          </span>
                        </button>
                      ))}
                    </div>
                    {peopleStatusFilter === 'active' && (
                      <button
                        type="button"
                        onClick={() => setPeopleStatusFilter('all')}
                        className="px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-100 transition-colors cursor-pointer shrink-0"
                        title="Clear active-only filter"
                      >
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        <span>Active Only</span>
                        <XCircle className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <div className="relative flex-1 w-full">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300" />
                      <input
                        type="text"
                        placeholder={peopleTab === 'all' ? 'Search all users...' : `Search ${peopleTab}...`}
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-100 rounded-xl text-sm font-semibold text-gray-700 placeholder:text-gray-300 outline-none focus:border-orange-300 focus:bg-white transition-all"
                      />
                    </div>
                  </div>

                  {/* People Table */}
                  {(() => {
                    // Use learnersList for students, usersList for trainers
                    const trainerUsers = usersList.filter(u => (u.role || '').toLowerCase() === 'trainer');
                    const peopleList = peopleTab === 'all'
                      ? [
                          ...learnersList.map(u => ({ ...u, _displayRole: 'Student' })),
                          ...trainerUsers.map(u => ({ ...u, _displayRole: 'Trainer' }))
                        ]
                      : peopleTab === 'students'
                        ? learnersList.map(u => ({ ...u, _displayRole: 'Student' }))
                        : trainerUsers.map(u => ({ ...u, _displayRole: 'Trainer' }));

                    const filtered = peopleList.filter(u => {
                      if (peopleStatusFilter === 'active' && u.isBlocked) return false;
                      const q = searchQuery.toLowerCase();
                      const matchesSearch = !q ||
                        (u.fullName || u.name || '').toLowerCase().includes(q) ||
                        (u.email || '').toLowerCase().includes(q) ||
                        (u.phoneNumber || '').toLowerCase().includes(q);
                      return matchesSearch;
                    });

                    const avatarColors = ['bg-violet-100 text-violet-600', 'bg-blue-100 text-blue-600', 'bg-emerald-100 text-emerald-600', 'bg-amber-100 text-amber-600', 'bg-rose-100 text-rose-600', 'bg-indigo-100 text-indigo-600'];

                    return (
                      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[640px]">
                            <thead>
                              <tr className="bg-gray-50 border-b border-gray-100">
                                <th className="text-left text-[11px] font-black text-gray-400 uppercase tracking-widest px-5 py-3.5">#</th>
                                <th className="text-left text-[11px] font-black text-gray-400 uppercase tracking-widest px-4 py-3.5">User</th>
                                <th className="text-left text-[11px] font-black text-gray-400 uppercase tracking-widest px-4 py-3.5">Contact</th>
                                {peopleTab === 'trainers' && (
                                  <th className="text-left text-[11px] font-black text-gray-400 uppercase tracking-widest px-4 py-3.5">Courses</th>
                                )}
                                <th className="text-left text-[11px] font-black text-gray-400 uppercase tracking-widest px-4 py-3.5">Joined</th>
                                <th className="text-left text-[11px] font-black text-gray-400 uppercase tracking-widest px-4 py-3.5">Status</th>
                                <th className="text-right text-[11px] font-black text-gray-400 uppercase tracking-widest px-5 py-3.5">Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                              {filtered.length === 0 ? (
                                <tr>
                                  <td colSpan={peopleTab === 'trainers' ? 7 : 6} className="py-16 text-center">
                                    <div className="flex flex-col items-center gap-2">
                                      <span className="text-4xl">{peopleTab === 'all' ? '👥' : peopleTab === 'students' ? '🎓' : '🏫'}</span>
                                      <p className="font-bold text-gray-400 text-sm">
                                        No {peopleStatusFilter === 'active' ? 'active ' : ''}{peopleTab === 'all' ? 'users' : peopleTab} found
                                      </p>
                                      {searchQuery && <p className="text-xs text-gray-300">Try a different search term</p>}
                                    </div>
                                  </td>
                                </tr>
                              ) : (
                                filtered.map((person, idx) => {
                                  const initials = (person.fullName || person.name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
                                  const colorClass = avatarColors[idx % avatarColors.length];
                                  return (
                                    <tr 
                                      key={person.id} 
                                      onClick={() => {
                                        setSelectedInspectUser(person);
                                        setInspectActiveTab((person._displayRole === 'Trainer' || peopleTab === 'trainers') ? 'courses' : 'enrollments');
                                      }}
                                      className="hover:bg-slate-50/80 cursor-pointer transition-colors group"
                                    >
                                      {/* # */}
                                      <td className="px-5 py-3.5 text-xs font-bold text-gray-300 w-10">{idx + 1}</td>

                                      {/* User */}
                                      <td className="px-4 py-3.5">
                                        <div className="flex items-center gap-3">
                                          <div className="relative flex-shrink-0">
                                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm overflow-hidden ${colorClass}`}>
                                              {person.profileUrl
                                                ? <img src={person.profileUrl} alt="" className="w-full h-full object-cover" />
                                                : initials
                                              }
                                            </div>
                                            <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${person.isBlocked ? 'bg-red-400' : 'bg-emerald-400'}`} />
                                          </div>
                                          <div className="min-w-0">
                                            <div className="flex items-center gap-1.5">
                                              <p className="text-sm font-bold text-gray-900 truncate max-w-[160px]">
                                                {person.fullName || person.name || 'Unknown User'}
                                              </p>
                                              {peopleTab === 'all' && person._displayRole && (
                                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider shrink-0 ${
                                                  person._displayRole === 'Trainer'
                                                    ? 'bg-orange-50 text-orange-600 border border-orange-100'
                                                    : 'bg-blue-50 text-blue-600 border border-blue-100'
                                                }`}>
                                                  {person._displayRole}
                                                </span>
                                              )}
                                            </div>
                                            {person.email && (
                                              <p className="text-[11px] text-gray-400 font-medium truncate max-w-[180px]">{person.email}</p>
                                            )}
                                          </div>
                                        </div>
                                      </td>

                                      {/* Contact */}
                                      <td className="px-4 py-3.5">
                                        <span className="text-sm font-semibold text-gray-500">
                                          {person.phoneNumber || '—'}
                                        </span>
                                      </td>

                                      {/* Courses (trainers only) */}
                                      {peopleTab === 'trainers' && (
                                        <td className="px-4 py-3.5">
                                          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-orange-50 text-orange-600 text-xs font-bold rounded-lg">
                                            <BookOpen className="w-3 h-3" />
                                            {person.courseCount || coursesList.filter(c => c.trainerId === person.id || c.trainerName === (person.fullName || person.name)).length || 0}
                                          </span>
                                        </td>
                                      )}

                                      {/* Joined */}
                                      <td className="px-4 py-3.5">
                                        <span className="text-xs font-semibold text-gray-400">{getJoinDate(person.createdAt)}</span>
                                      </td>

                                      {/* Status */}
                                      <td className="px-4 py-3.5">
                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${person.isBlocked
                                            ? 'bg-red-50 text-red-500'
                                            : 'bg-emerald-50 text-emerald-600'
                                          }`}>
                                          <span className={`w-1.5 h-1.5 rounded-full ${person.isBlocked ? 'bg-red-400' : 'bg-emerald-400'}`} />
                                          {person.isBlocked ? 'Blocked' : 'Active'}
                                        </span>
                                      </td>

                                      {/* Action */}
                                      <td className="px-5 py-3.5 text-right">
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleBlockUser(person.id, person.isBlocked);
                                          }}
                                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95 ${person.isBlocked
                                              ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                                              : 'bg-red-50 text-red-500 hover:bg-red-100'
                                            }`}
                                        >
                                          {person.isBlocked
                                            ? <><CheckCircle className="w-3.5 h-3.5" /> Unblock</>
                                            : <><XCircle className="w-3.5 h-3.5" /> Block</>
                                          }
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </tbody>
                          </table>
                        </div>

                        {/* Table Footer */}
                        {filtered.length > 0 && (
                          <div className="px-5 py-3 border-t border-gray-50 flex items-center justify-between bg-gray-50/40">
                            <p className="text-xs font-semibold text-gray-400">
                              Showing <span className="font-black text-gray-600">{filtered.length}</span> {peopleTab === 'all' ? 'users' : peopleTab}
                            </p>
                            <p className="text-xs font-semibold text-gray-400">
                              <span className="font-black text-emerald-600">{filtered.filter(u => !u.isBlocked).length}</span> active
                              {filtered.filter(u => u.isBlocked).length > 0 && (
                                <> · <span className="font-black text-red-500">{filtered.filter(u => u.isBlocked).length}</span> blocked</>
                              )}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </motion.div>
              )}

              {activeTab === 'reviews' && (
                <motion.div
                  key="reviews"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-6"
                >
                  {/* Reviews Stats Deck (Clickable Filter Tabs) */}
                  {(() => {
                    const totalReviews = reviewsList.length;
                    const avgRating = totalReviews > 0
                      ? (reviewsList.reduce((s, r) => s + (Number(r.rating) || 0), 0) / totalReviews).toFixed(1)
                      : '0.0';
                    const poorReviews = reviewsList.filter(r => (Number(r.rating) || 0) <= 2).length;

                    const reviewStatTabs = [
                      {
                        key: 'top',
                        label: 'Average Course Rating',
                        value: `${avgRating} ★`,
                        color: 'text-amber-500',
                        bg: 'bg-amber-50 border-amber-100',
                        activeBorder: 'border-amber-400 ring-2 ring-amber-100 shadow-md',
                        icon: '⭐️',
                        action: () => setReviewRatingFilter(prev => prev === 'top' ? 'all' : 'top')
                      },
                      {
                        key: 'all',
                        label: 'Total Student Reviews',
                        value: totalReviews,
                        color: 'text-indigo-600',
                        bg: 'bg-indigo-50 border-indigo-100',
                        activeBorder: 'border-indigo-400 ring-2 ring-indigo-100 shadow-md',
                        icon: '💬',
                        action: () => setReviewRatingFilter('all')
                      },
                      {
                        key: 'low',
                        label: 'Low Rating Flags',
                        value: poorReviews,
                        color: 'text-rose-500',
                        bg: 'bg-rose-50 border-rose-100',
                        activeBorder: 'border-rose-400 ring-2 ring-rose-100 shadow-md',
                        icon: '⚠️',
                        action: () => setReviewRatingFilter(prev => prev === 'low' ? 'all' : 'low')
                      }
                    ];

                    return (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {reviewStatTabs.map((stat) => {
                          const isSelected = reviewRatingFilter === stat.key;
                          return (
                            <button
                              key={stat.key}
                              type="button"
                              onClick={stat.action}
                              className={`bg-white rounded-2xl p-5 border shadow-sm flex items-center gap-3.5 text-left w-full transition-all cursor-pointer hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] ${
                                isSelected ? stat.activeBorder : stat.bg
                              }`}
                            >
                              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl shrink-0 border bg-white ${stat.color}`}>{stat.icon}</div>
                              <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{stat.label}</p>
                                <p className="text-2xl font-black text-slate-900 leading-tight mt-0.5">{stat.value}</p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {/* Search Bar */}
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-3">
                    <div className="relative w-full">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300" />
                      <input
                        type="text"
                        placeholder="Search reviews by course, student, or feedback comment..."
                        value={reviewSearchQuery}
                        onChange={e => setReviewSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-100 rounded-xl text-sm font-semibold text-gray-700 placeholder:text-gray-300 outline-none focus:border-orange-300 focus:bg-white transition-all"
                      />
                    </div>
                  </div>

                  {/* Reviews Feed */}
                  <div className="space-y-4">
                    {(() => {
                      const filtered = reviewsList.filter(r => {
                        const rating = Number(r.rating) || 0;
                        if (reviewRatingFilter === 'top' && rating < 4) return false;
                        if (reviewRatingFilter === 'low' && rating > 2) return false;
                        const q = reviewSearchQuery.toLowerCase();
                        return !q ||
                          (r.courseTitle || '').toLowerCase().includes(q) ||
                          (r.studentName || '').toLowerCase().includes(q) ||
                          (r.comment || '').toLowerCase().includes(q);
                      });

                      const avatarColors = ['bg-orange-50 text-orange-600', 'bg-blue-50 text-blue-600', 'bg-emerald-50 text-emerald-600', 'bg-amber-50 text-amber-600', 'bg-violet-50 text-violet-600', 'bg-indigo-50 text-indigo-600'];

                      if (filtered.length === 0) {
                        return (
                          <div className="bg-white rounded-2xl border border-slate-100 p-16 text-center shadow-sm">
                            <span className="text-4xl block mb-2">⭐</span>
                            <p className="text-sm font-bold text-slate-400">No course reviews matching search filters.</p>
                          </div>
                        );
                      }

                      return filtered.map((rev, idx) => {
                        const initials = (rev.studentName || 'Learner').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
                        const colorClass = avatarColors[idx % avatarColors.length];
                        const stars = Array.from({ length: 5 }, (_, i) => i < (Number(rev.rating) || 5) ? '★' : '☆').join(' ');

                        return (
                          <div key={rev.id} className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-md transition-all duration-300 relative group">
                            <div className="flex items-start justify-between">
                              <div className="flex items-start gap-3.5">
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${colorClass}`}>
                                  {initials}
                                </div>
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h4 className="text-sm font-black text-slate-900">{rev.studentName || 'Learner'}</h4>
                                    <span className="bg-slate-50 border border-slate-100 text-slate-600 rounded px-2 py-0.5 text-[9px] font-black uppercase tracking-wider">
                                      📚 {rev.courseTitle || coursesList.find(c => c.id === rev.courseId)?.title || 'Course unavailable'}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5 mt-1">
                                    <span className="text-amber-500 font-extrabold text-sm tracking-widest">{stars}</span>
                                    <span className="text-[10px] font-semibold text-slate-400">
                                      {getJoinDate(rev.createdAt)}
                                    </span>
                                  </div>
                                  <p className="text-sm font-semibold text-slate-700 mt-3 leading-relaxed">
                                    {rev.comment}
                                  </p>

                                  {/* Instructor reply bubble */}
                                  {rev.reply && (
                                    <div className="mt-4 bg-orange-50/50 border border-orange-100 rounded-xl p-3 relative">
                                      <p className="text-[9px] font-black text-orange-600 uppercase tracking-widest">Instructor Response</p>
                                      <p className="text-xs font-semibold text-slate-700 mt-1">{rev.reply}</p>
                                    </div>
                                  )}
                                </div>
                              </div>

                              <button
                                onClick={async () => {
                                  if (window.confirm("Are you sure you want to delete this review from the database?")) {
                                    try {
                                      await deleteDoc(doc(db, 'bharatam_reviews', rev.id));
                                    } catch (err) {
                                      console.error("Failed to delete review", err);
                                      alert("Failed to delete review");
                                    }
                                  }
                                }}
                                className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-2 text-rose-500 hover:bg-rose-50 border border-transparent hover:border-rose-100 rounded-xl transition-all active:scale-95 flex-shrink-0"
                                title="Remove Review"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </motion.div>
              )}

              {/* ═══════════════ SUPPORT & FAQs TAB ═══════════════ */}
              {activeTab === 'support' && (
                <motion.div
                  key="support"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-8"
                >
                  {/* Header */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-amber-400 rounded-2xl flex items-center justify-center shadow-lg shadow-orange-200">
                        <ShieldAlert className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <h2 className="text-xl font-black text-gray-900">Support &amp; FAQs</h2>
                        <p className="text-sm text-gray-400 font-medium">
                          {supportQueries.filter(q => q.status !== 'answered').length} pending queries &middot; {supportFaqs.length} FAQs
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setIsFaqFormOpen(true);
                        setTimeout(() => {
                          document.getElementById('chatbot-faqs-section')?.scrollIntoView({ behavior: 'smooth' });
                        }, 100);
                      }}
                      className="flex items-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold rounded-xl transition-all shadow-md shadow-orange-200 active:scale-95"
                    >
                      <Plus className="w-4 h-4" />
                      Add FAQ
                    </button>
                  </div>

                  {/* ── Support Queries ────────────────────── */}
                  <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden mb-8">
                    {/* Header with stats */}
                    <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <div className="w-1.5 h-5 bg-orange-500 rounded-full" />
                        <h3 className="text-sm font-black text-slate-800 tracking-tight">Student Support Tickets</h3>
                      </div>
                      
                      {/* Tabs Filter */}
                      <div className="flex bg-slate-100 p-0.5 rounded-xl text-xs font-bold text-slate-500 self-start">
                        {[
                          { id: 'all', label: 'All', count: supportQueries.length },
                          { id: 'pending', label: 'Pending', count: supportQueries.filter(q => q.status === 'pending' || !q.status).length },
                          { id: 'answered', label: 'Answered', count: supportQueries.filter(q => q.status === 'answered').length },
                          { id: 'solved', label: 'Solved', count: supportQueries.filter(q => q.status === 'solved').length }
                        ].map(tab => (
                          <button
                            key={tab.id}
                            onClick={() => { setQueryFilter(tab.id); setSelectedQueryId(null); }}
                            className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${queryFilter === tab.id ? 'bg-white text-slate-800 shadow-sm' : 'hover:text-slate-800'}`}
                          >
                            {tab.label}
                            <span className={`px-1.5 py-0.2 rounded-full text-[9px] ${queryFilter === tab.id ? 'bg-slate-100 text-slate-600' : 'bg-slate-200 text-slate-500'}`}>
                              {tab.count}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Master-Detail Split Pane */}
                    <div className="flex flex-col md:flex-row min-h-[480px] divide-y md:divide-y-0 md:divide-x divide-slate-100">
                      
                      {/* Left: Master Ticket List */}
                      <div className="w-full md:w-5/12 lg:w-4/12 flex flex-col bg-slate-50/30">
                        {/* Search input */}
                        <div className="p-3 border-b border-slate-100 bg-white">
                          <div className="relative">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              placeholder="Search by student, contact, query..."
                              value={querySearch}
                              onChange={e => setQuerySearch(e.target.value)}
                              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 placeholder:text-slate-400 outline-none focus:bg-white focus:border-orange-400 transition-all"
                            />
                          </div>
                        </div>

                        {/* Ticket list scroll area */}
                        <div className="flex-1 overflow-y-auto max-h-[420px] p-2 space-y-1">
                          {supportQueries.filter(q => {
                            if (queryFilter === 'pending' && q.status !== 'pending' && q.status) return false;
                            if (queryFilter === 'pending' && !q.status && q.answer) return false; // Edge cases
                            if (queryFilter === 'answered' && q.status !== 'answered') return false;
                            if (queryFilter === 'solved' && q.status !== 'solved') return false;
                            if (querySearch.trim() !== '') {
                              const s = querySearch.toLowerCase();
                              return (q.studentName || '').toLowerCase().includes(s) || 
                                     (q.studentContact || '').toLowerCase().includes(s) || 
                                     (q.question || '').toLowerCase().includes(s);
                            }
                            return true;
                          }).length === 0 ? (
                            <div className="p-8 text-center text-slate-400">
                              <Inbox className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                              <p className="text-xs font-bold">No matching tickets</p>
                            </div>
                          ) : (
                            supportQueries.filter(q => {
                              if (queryFilter === 'pending' && q.status !== 'pending' && q.status) return false;
                              if (queryFilter === 'answered' && q.status !== 'answered') return false;
                              if (queryFilter === 'solved' && q.status !== 'solved') return false;
                              if (querySearch.trim() !== '') {
                                const s = querySearch.toLowerCase();
                                return (q.studentName || '').toLowerCase().includes(s) || 
                                       (q.studentContact || '').toLowerCase().includes(s) || 
                                       (q.question || '').toLowerCase().includes(s);
                              }
                              return true;
                            }).map(q => {
                              const isSelected = selectedQueryId === q.id;
                              let statusPill = 'bg-amber-50 text-amber-600 border border-amber-100';
                              if (q.status === 'answered') statusPill = 'bg-emerald-50 text-emerald-600 border border-emerald-100';
                              if (q.status === 'solved') statusPill = 'bg-indigo-50 text-indigo-600 border border-indigo-100';

                              return (
                                <button
                                  key={q.id}
                                  onClick={() => { setSelectedQueryId(q.id); setReplyText(''); }}
                                  className={`w-full text-left p-3 rounded-xl transition-all flex flex-col gap-1.5 ${
                                    isSelected 
                                      ? 'bg-orange-50/50 border-l-4 border-l-orange-500 border border-slate-100 shadow-sm' 
                                      : 'border border-transparent hover:bg-slate-100/50'
                                  }`}
                                >
                                  <div className="flex items-center justify-between w-full gap-2">
                                    <span className="text-[11px] font-bold text-slate-700 truncate max-w-[120px]">
                                      {q.studentName || 'Learner'}
                                    </span>
                                    <span className="text-[9px] text-slate-400 font-medium ml-auto">
                                      {q.createdAt ? new Date(q.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''}
                                    </span>
                                  </div>
                                  
                                  <p className="text-[11px] text-slate-400 truncate w-full">
                                    {q.question}
                                  </p>

                                  <div className="flex items-center gap-1.5 mt-1">
                                    <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider ${statusPill}`}>
                                      {q.status === 'solved' ? 'Solved' : q.status === 'answered' ? 'Answered' : 'Pending'}
                                    </span>
                                    <span className="text-[9px] text-slate-400 font-medium">
                                      {q.studentContact || ''}
                                    </span>
                                  </div>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>

                      {/* Right: Detailed Conversation Pane */}
                      <div className="flex-1 flex flex-col bg-white">
                        {(() => {
                          const ticket = supportQueries.find(q => q.id === selectedQueryId);
                          if (!ticket) {
                            return (
                              <div className="flex-1 flex flex-col items-center justify-center p-12 text-center text-slate-400 min-h-[300px]">
                                <MessageSquare className="w-12 h-12 text-slate-200 mb-3 stroke-[1.5]" />
                                <p className="text-sm font-bold text-slate-600">Select a Support Ticket</p>
                                <p className="text-xs text-slate-400 mt-1 max-w-xs">
                                  Choose a query from the left list to review detailed history, post replies, or resolve customer issues.
                                </p>
                              </div>
                            );
                          }

                          const isSolved = ticket.status === 'solved';
                          const isAnswered = ticket.status === 'answered';

                          return (
                            <div className="flex-1 flex flex-col h-full divide-y divide-slate-100">
                              {/* Detail Header */}
                              <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/20">
                                <div>
                                  <div className="flex items-center gap-2 mb-1">
                                    <h4 className="text-xs font-bold text-slate-700">{ticket.studentName || 'Learner'}</h4>
                                    <span className="text-[10px] text-slate-400 font-semibold">({ticket.studentContact || 'No Contact'})</span>
                                  </div>
                                  <p className="text-[10px] text-slate-400 font-bold">
                                    Ticket ID: <span className="font-mono text-slate-500 uppercase">{ticket.id.slice(0, 10)}</span> &middot; Date: {ticket.createdAt ? new Date(ticket.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}
                                  </p>
                                </div>
                                
                                {/* Status Timeline Steps */}
                                <div className="flex items-center gap-1.5 self-start sm:self-center">
                                  <span className="px-2 py-1 rounded-lg bg-orange-50 border border-orange-100 text-[9px] font-black text-orange-600 uppercase">
                                    Submitted
                                  </span>
                                  <div className="w-2.5 h-0.5 bg-slate-300" />
                                  <span className={`px-2 py-1 rounded-lg border text-[9px] font-black uppercase ${
                                    isAnswered || isSolved 
                                      ? 'bg-emerald-50 border-emerald-100 text-emerald-600' 
                                      : 'bg-slate-50 border-slate-200 text-slate-400'
                                  }`}>
                                    Answered
                                  </span>
                                  <div className="w-2.5 h-0.5 bg-slate-300" />
                                  <span className={`px-2 py-1 rounded-lg border text-[9px] font-black uppercase ${
                                    isSolved 
                                      ? 'bg-indigo-50 border-indigo-100 text-indigo-600' 
                                      : 'bg-slate-50 border-slate-200 text-slate-400'
                                  }`}>
                                    Solved
                                  </span>
                                </div>
                              </div>

                              {/* Chat History View */}
                              <div className="flex-1 p-5 overflow-y-auto max-h-[300px] bg-slate-50/10 space-y-4">
                                {/* Student Question Bubble */}
                                <div className="flex flex-col items-start gap-1 max-w-[85%]">
                                  <div className="p-3.5 bg-slate-100 rounded-2xl rounded-tl-none text-slate-800 text-xs font-semibold leading-relaxed break-words shadow-sm">
                                    {ticket.question}
                                  </div>
                                  <span className="text-[9px] text-slate-400 font-semibold pl-1">
                                    Student &middot; {ticket.createdAt ? new Date(ticket.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                                  </span>
                                </div>

                                {/* Support Agent Answer Bubble */}
                                {ticket.answer && (
                                  <div className="flex flex-col items-end gap-1 max-w-[85%] ml-auto">
                                    <div className="p-3.5 bg-orange-500 text-white rounded-2xl rounded-tr-none text-xs font-semibold leading-relaxed break-words shadow-sm">
                                      {ticket.answer}
                                    </div>
                                    <span className="text-[9px] text-slate-400 font-semibold pr-1">
                                      {ticket.answeredBy || 'Support Team'} &middot; {ticket.answeredAt ? new Date(ticket.answeredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                                    </span>
                                  </div>
                                )}

                                {/* Solved state message banner */}
                                {isSolved && (
                                  <div className="flex items-center gap-2 p-3 bg-indigo-50 border border-indigo-100 rounded-2xl justify-center text-[11px] font-black text-indigo-600">
                                    <CheckCircle className="w-4 h-4 text-indigo-500" />
                                    This support query has been marked as solved/resolved.
                                  </div>
                                )}
                              </div>

                              {/* Reply / Action controls at bottom */}
                              <div className="p-4 bg-slate-50/20 flex flex-col gap-3">
                                {!isSolved ? (
                                  <>
                                    <div className="flex gap-2">
                                      <textarea
                                        rows={2}
                                        placeholder={isAnswered ? "Update your reply to the student..." : "Type your reply to the student..."}
                                        value={replyText}
                                        onChange={e => setReplyText(e.target.value)}
                                        className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-medium text-slate-800 placeholder:text-slate-300 outline-none focus:border-orange-400 transition-all resize-none shadow-sm"
                                      />
                                      <button
                                        onClick={() => handleReplyQuery(ticket.id)}
                                        disabled={!replyText.trim()}
                                        className="px-4 bg-orange-500 hover:bg-orange-600 disabled:opacity-40 text-white text-xs font-bold rounded-xl transition-all active:scale-95 flex items-center justify-center shadow-md shadow-orange-100 self-stretch"
                                      >
                                        Send Reply
                                      </button>
                                    </div>
                                    
                                    <div className="flex gap-2 justify-end">
                                      <button
                                        onClick={() => handleToggleSolvedQuery(ticket.id, ticket.status)}
                                        className="px-3.5 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5"
                                      >
                                        <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                                        Mark as Solved
                                      </button>
                                      <button
                                        onClick={() => handleDeleteQuery(ticket.id)}
                                        className="px-3.5 py-2 border border-red-100 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5"
                                      >
                                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                        Delete Ticket
                                      </button>
                                    </div>
                                  </>
                                ) : (
                                  <div className="flex gap-2 justify-end">
                                    <button
                                      onClick={() => handleToggleSolvedQuery(ticket.id, ticket.status)}
                                      className="px-3.5 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5"
                                    >
                                      <Clock className="w-3.5 h-3.5 text-amber-500" />
                                      Reopen Ticket
                                    </button>
                                    <button
                                      onClick={() => handleDeleteQuery(ticket.id)}
                                      className="px-3.5 py-2 border border-red-100 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5"
                                    >
                                      <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                      Delete Ticket
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </div>

                    </div>
                  </div>

                  {/* ── FAQs ────────────────────────────────── */}
                  <div id="chatbot-faqs-section" className="space-y-4">
                    <div className="flex items-center gap-2 px-1">
                      <div className="w-1 h-4 bg-indigo-500 rounded-full" />
                      <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest">Chatbot FAQs</h3>
                      <span className="text-xs text-gray-400 font-semibold">({supportFaqs.length} entries)</span>
                      <button
                        onClick={() => setIsFaqFormOpen(v => !v)}
                        className="ml-auto flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-xl text-xs font-black transition-all shadow-sm active:scale-95 border border-indigo-100/40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add FAQ Question
                      </button>
                    </div>

                    {/* Add FAQ Form */}
                    <AnimatePresence>
                      {isFaqFormOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="bg-white rounded-2xl border border-indigo-100 shadow-sm p-6 space-y-4">
                            <h3 className="text-sm font-black text-gray-800">New FAQ Entry</h3>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                              <div className="md:col-span-1">
                                <label className="block text-xs font-bold text-gray-500 mb-1.5">Category</label>
                                <select
                                  value={newFaqForm.category}
                                  onChange={e => setNewFaqForm(p => ({ ...p, category: e.target.value }))}
                                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-medium text-gray-800 outline-none focus:border-indigo-400 transition-all"
                                >
                                  <option value="general">General</option>
                                  <option value="courses">Courses</option>
                                  <option value="prices">Prices</option>
                                  <option value="refunds">Refunds</option>
                                  <option value="access">Access</option>
                                  <option value="technical">Technical</option>
                                </select>
                              </div>
                              <div className="md:col-span-2">
                                <label className="block text-xs font-bold text-gray-500 mb-1.5">Question</label>
                                <input
                                  type="text"
                                  placeholder="What is the question?"
                                  value={newFaqForm.question}
                                  onChange={e => setNewFaqForm(p => ({ ...p, question: e.target.value }))}
                                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-medium text-gray-800 placeholder:text-gray-300 outline-none focus:border-indigo-400 transition-all"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-gray-500 mb-1.5">Answer</label>
                              <textarea
                                rows={3}
                                placeholder="Type the answer here..."
                                value={newFaqForm.answer}
                                onChange={e => setNewFaqForm(p => ({ ...p, answer: e.target.value }))}
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-medium text-gray-800 placeholder:text-gray-300 outline-none focus:border-indigo-400 transition-all resize-none"
                              />
                            </div>
                            <div className="flex gap-3 justify-end">
                              <button
                                onClick={() => { setIsFaqFormOpen(false); setNewFaqForm({ question: '', answer: '', category: 'general' }); }}
                                className="px-4 py-2 rounded-xl text-sm font-bold text-gray-500 hover:bg-gray-100 transition-all"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={handleAddFaq}
                                disabled={!newFaqForm.question.trim() || !newFaqForm.answer.trim()}
                                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-sm font-bold rounded-xl transition-all active:scale-95 shadow-md shadow-indigo-100"
                              >
                                Save FAQ
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {supportFaqs.length === 0 ? (
                      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center">
                        <FileText className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                        <p className="text-sm font-bold text-gray-400">No FAQs added yet</p>
                        <p className="text-xs text-gray-300 mt-1">FAQs added here will appear in the student chatbot</p>
                      </div>
                    ) : (
                      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden divide-y divide-gray-50">
                        {[...supportFaqs].sort((a, b) => (b.clicks || 0) - (a.clicks || 0)).map(faq => {
                          const clicks = faq.clicks || 0;
                          return (
                            <div key={faq.id} className="p-5 flex items-start gap-4 hover:bg-gray-50/50 transition-colors group">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="inline-block px-2 py-0.5 bg-indigo-50 text-indigo-500 text-[10px] font-black rounded-md uppercase">
                                    {faq.category || 'general'}
                                  </span>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-600 text-[10px] font-black rounded-md">
                                    🔥 {clicks} {clicks === 1 ? 'view' : 'views'}
                                  </span>
                                </div>
                                <p className="text-sm font-bold text-gray-800 break-words">{faq.question}</p>
                                <p className="text-xs font-medium text-gray-500 mt-1 break-words">{faq.answer}</p>
                              </div>
                              <button
                                onClick={() => handleDeleteFaq(faq.id)}
                                className="flex-shrink-0 w-8 h-8 rounded-xl bg-red-50 text-red-400 hover:bg-red-100 hover:text-red-600 flex items-center justify-center transition-all opacity-0 group-hover:opacity-100"
                                title="Delete FAQ"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
              {/* ═══════════════════════════════════════════════════════ */}
              {/* ════════ Backup & Restore Tab ════════ */}
              {activeTab === 'backup_restore' && (
                <motion.div
                  key="backup_restore"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-6 max-w-6xl mx-auto w-full pb-10"
                >
                  {/* Smart Restore Feature Banner */}
                  <div className="bg-blue-50 border border-blue-200 rounded-2xl p-6">
                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-blue-100 rounded-xl">
                        <CheckCircle className="w-6 h-6 text-blue-600" />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-blue-900 mb-2">Smart Restore Feature</h3>
                        <ul className="list-disc list-inside text-sm text-blue-800 space-y-1">
                          <li>Backup includes all courses, users, transactions, and system data.</li>
                          <li>Restore will add ONLY missing/deleted data from backup.</li>
                          <li>Existing data will NOT be duplicated or modified.</li>
                          <li>Safe to use - no data loss risk.</li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Create Backup */}
                    <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col">
                      <div className="flex items-center gap-4 mb-4">
                        <div className="p-3 bg-indigo-50 rounded-xl">
                          <CloudUpload className="w-6 h-6 text-indigo-600" />
                        </div>
                        <div>
                          <h3 className="text-lg font-bold text-slate-800">Create Backup</h3>
                          <p className="text-sm text-slate-500">Download all data</p>
                        </div>
                      </div>
                      <p className="text-sm text-slate-600 mb-6 flex-grow">
                        Export all your data to a JSON file. This includes courses, users, purchases, payouts, and more.
                      </p>
                      <button
                        onClick={handleCreateBackup}
                        disabled={isBackingUp}
                        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition-all disabled:opacity-50"
                      >
                        {isBackingUp ? (
                           <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                           <CloudUpload className="w-5 h-5" />
                        )}
                        {isBackingUp ? 'Creating Backup...' : 'Create Backup'}
                      </button>
                      
                      {backupStatus && (
                        <div className={`mt-4 p-3 rounded-xl text-sm flex items-center gap-2 ${backupStatus.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                          {backupStatus.type === 'success' ? <CheckCircle className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
                          {backupStatus.message}
                        </div>
                      )}
                    </div>

                    {/* Restore Backup */}
                    <div className="bg-white border border-orange-200 rounded-3xl p-6 shadow-sm flex flex-col">
                      <div className="flex items-center gap-4 mb-4">
                        <div className="p-3 bg-orange-50 rounded-xl">
                          <Upload className="w-6 h-6 text-orange-600" />
                        </div>
                        <div>
                          <h3 className="text-lg font-bold text-slate-800">Restore Backup</h3>
                          <p className="text-sm text-slate-500">Upload backup file</p>
                        </div>
                      </div>
                      <p className="text-sm text-slate-600 mb-6">
                        Upload a backup file to restore your data. This will carefully import missing data.
                      </p>

                      <div className="flex-grow space-y-4">
                         <div className="relative group">
                            <input
                              type="file"
                              accept=".json"
                              onChange={(e) => setRestoreFile(e.target.files?.[0] || null)}
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                            />
                            <div className="w-full border-2 border-dashed border-slate-300 rounded-xl p-4 text-center group-hover:border-orange-500 transition-colors bg-slate-50 flex items-center justify-center gap-2 text-slate-600 text-sm font-medium">
                               <FileText className="w-5 h-5 text-slate-400 group-hover:text-orange-500" />
                               {restoreFile ? restoreFile.name : 'Select Backup File'}
                            </div>
                         </div>

                         {restoreFile && (
                           <div className="p-3 bg-blue-50 rounded-xl text-sm text-blue-700">
                             <div className="font-medium mb-1">File Loaded</div>
                             <div className="text-xs opacity-80">Size: {(restoreFile.size / 1024).toFixed(2)} KB</div>
                           </div>
                         )}
                      </div>

                      <button
                        onClick={handleRestoreBackup}
                        disabled={isRestoring || !restoreFile}
                        className="mt-6 w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold transition-all disabled:opacity-50"
                      >
                        {isRestoring ? (
                           <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                           <Upload className="w-5 h-5" />
                        )}
                        {isRestoring ? 'Restoring Data...' : 'Restore Data'}
                      </button>

                      {restoreStatus && (
                        <div className={`mt-4 p-3 rounded-xl text-sm flex items-center gap-2 ${restoreStatus.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                          {restoreStatus.type === 'success' ? <CheckCircle className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
                          {restoreStatus.message}
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
              {/* ═══════════════════════════════════════════════════════ */}

              {activeTab === 'settings' && (
                <motion.div
                  key="settings"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-10 max-w-5xl mx-auto w-full pb-10"
                >
                  {/* Page Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                    <div className="flex items-center gap-5">
                      <div className="w-14 h-14 bg-gradient-to-br from-orange-500 to-amber-400 rounded-2xl flex items-center justify-center shadow-lg shadow-orange-200 border border-orange-400/50">
                        <Settings className="w-7 h-7 text-white" />
                      </div>
                      <div>
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight">System Settings</h2>
                        <p className="text-sm text-slate-500 font-medium mt-0.5">Manage platform configuration and master controls</p>
                      </div>
                    </div>
                    {/* Version Info Badge */}
                    <div className="flex items-center gap-3 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-100">
                      <div className="flex items-center gap-2">
                        <span className="relative flex h-2.5 w-2.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                        </span>
                        <span className="text-xs font-bold text-slate-600">v1.0.0</span>
                      </div>
                    </div>
                  </div>

                  {/* Platform Settings Group */}
                  <div>
                    <div className="flex items-center gap-2.5 mb-5 px-1">
                      <div className="w-1.5 h-5 bg-orange-500 rounded-full" />
                      <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">Platform</h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {[
                        {
                          id: 'commission',
                          icon: Percent,
                          iconBg: 'bg-orange-50',
                          iconColor: 'text-orange-500',
                          title: 'Commission Settings',
                          desc: `${globalCommission}% platform fee on all paid courses`,
                          badge: `${globalCommission}%`,
                          badgeColor: 'bg-orange-100 text-orange-600 border border-orange-200',
                        },
                        {
                          id: 'policies',
                          icon: ShieldAlert,
                          iconBg: 'bg-rose-50',
                          iconColor: 'text-rose-500',
                          title: 'Content Policies',
                          desc: 'Update terms, conditions & guidelines',
                          badge: null,
                          badgeColor: '',
                        },
                        {
                          id: 'notifications',
                          icon: Bell,
                          iconBg: 'bg-violet-50',
                          iconColor: 'text-violet-500',
                          title: 'Global Notifications',
                          desc: promoSettings.enabled ? `Active Promo: "${promoSettings.message.slice(0, 30)}..."` : 'Broadcast alerts to all platform users',
                          badge: promoSettings.enabled ? 'Active' : 'Off',
                          badgeColor: promoSettings.enabled ? 'bg-violet-100 text-violet-600 border border-violet-200' : 'bg-slate-100 text-slate-500 border border-slate-200',
                        },
                        {
                          id: 'categories',
                          icon: Tags,
                          iconBg: 'bg-blue-50',
                          iconColor: 'text-blue-500',
                          title: 'Categories & Tags',
                          desc: 'Manage course categories and labels',
                          badge: null,
                          badgeColor: '',
                        },
                      ].map((item, idx) => (
                        <button
                          key={idx}
                          onClick={() => {
                            if (item.id === 'commission') {
                              setCommissionInput(globalCommission);
                              setIsEditCommissionOpen(true);
                            } else if (item.id === 'categories') {
                              setCategoryActiveTab('categories');
                              setIsAddCategoryOpen(true);
                            } else if (item.id === 'policies') {
                              setPoliciesInput({ ...policies });
                              setIsPoliciesModalOpen(true);
                            } else if (item.id === 'notifications') {
                              setPromoForm({ ...promoSettings });
                              setIsPromoModalOpen(true);
                            }
                          }}
                          className="flex items-start gap-4 p-5 bg-white border border-slate-200 rounded-2xl hover:border-orange-300 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 text-left group cursor-pointer"
                        >
                          <div className={`w-12 h-12 ${item.iconBg} rounded-[0.85rem] flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:shadow-sm`}>
                            <item.icon className={`w-5 h-5 ${item.iconColor}`} strokeWidth={2} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1.5">
                              <h4 className="font-bold text-slate-900 text-sm truncate">{item.title}</h4>
                              {item.badge && (
                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${item.badgeColor}`}>{item.badge}</span>
                              )}
                            </div>
                            <p className="text-xs font-semibold text-slate-500 leading-snug">{item.desc}</p>
                          </div>
                          <div className="flex items-center self-center justify-center w-8 h-8 rounded-full bg-slate-50 group-hover:bg-orange-50 transition-colors flex-shrink-0">
                            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-orange-500 transition-colors" />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {cacheResetBanner && (
                    <div className="flex items-center justify-between gap-3 bg-emerald-50 border border-emerald-200 text-emerald-700 px-5 py-3.5 rounded-2xl text-sm font-bold shadow-sm">
                      <div className="flex items-center gap-2.5">
                        <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{cacheResetBanner}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCacheResetBanner(null)}
                        className="text-emerald-500 hover:text-emerald-700 p-1 rounded-lg cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* System Group */}
                  <div>
                    <div className="flex items-center gap-2.5 mb-5 px-1">
                      <div className="w-1.5 h-5 bg-indigo-500 rounded-full" />
                      <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">System</h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {[
                        {
                          id: 'security_roles',
                          icon: Shield,
                          iconBg: 'bg-indigo-50',
                          iconColor: 'text-indigo-500',
                          title: 'Security & Roles',
                          desc: 'Manage admin access and permissions',
                          badge: `${usersList.filter(u => ['admin', 'superadmin', 'super_admin'].includes((u.role || '').toLowerCase())).length || 1} Admins`,
                          badgeColor: 'bg-indigo-100 text-indigo-600 border border-indigo-200',
                          status: null,
                        },
                        {
                          id: 'data_backup',
                          icon: CloudUpload,
                          iconBg: 'bg-teal-50',
                          iconColor: 'text-teal-500',
                          title: 'Data Backup',
                          desc: 'Automated cloud backup management',
                          badge: 'Active',
                          badgeColor: 'bg-teal-100 text-teal-600 border border-teal-200',
                          status: lastBackupAt
                            ? `Last backup: ${new Date(lastBackupAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`
                            : 'Last backup: 2 days ago',
                        },
                        {
                          id: 'audit_logs',
                          icon: ShieldCheck,
                          iconBg: 'bg-emerald-50',
                          iconColor: 'text-emerald-500',
                          title: 'Audit Logs',
                          desc: 'View all admin actions and changes',
                          badge: auditLogsList.length > 0 ? `${auditLogsList.length}` : null,
                          badgeColor: 'bg-emerald-100 text-emerald-600 border border-emerald-200',
                          status: null,
                        },
                      ].map((item, idx) => (
                        <button
                          key={item.id || idx}
                          type="button"
                          onClick={() => {
                            if (item.id === 'security_roles') {
                              setSecurityRoleSearch('');
                              setSecurityRoleFilter('all');
                              setIsSecurityRolesOpen(true);
                            } else if (item.id === 'data_backup') {
                              setActiveTab('backup_restore');
                              const mainEl = document.querySelector('main');
                              if (mainEl) mainEl.scrollTo({ top: 0, behavior: 'smooth' });
                            } else if (item.id === 'audit_logs') {
                              setAuditLogSearch('');
                              setAuditLogFilter('all');
                              setIsAuditLogsOpen(true);
                            }
                          }}
                          className="flex items-start gap-4 p-5 bg-white border border-slate-200 rounded-2xl hover:border-indigo-300 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 text-left group cursor-pointer"
                        >
                          <div className={`w-12 h-12 ${item.iconBg} rounded-[0.85rem] flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:shadow-sm`}>
                            <item.icon className={`w-5 h-5 ${item.iconColor}`} strokeWidth={2} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1.5">
                              <h4 className="font-bold text-slate-900 text-sm truncate">{item.title}</h4>
                              {item.badge && (
                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${item.badgeColor}`}>{item.badge}</span>
                              )}
                            </div>
                            <p className="text-xs font-semibold text-slate-500 leading-snug">{item.status || item.desc}</p>
                          </div>
                          <div className="flex items-center self-center justify-center w-8 h-8 rounded-full bg-slate-50 group-hover:bg-indigo-50 transition-colors flex-shrink-0">
                            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-500 transition-colors" />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Danger Zone */}
                  <div>
                    <div className="flex items-center gap-2.5 mb-5 px-1">
                      <div className="w-1.5 h-5 bg-red-500 rounded-full" />
                      <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">Danger Zone</h3>
                    </div>
                    <div
                      onClick={() => setIsResetCacheModalOpen(true)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setIsResetCacheModalOpen(true); } }}
                      className="bg-white rounded-3xl border border-red-200 hover:border-red-300 hover:shadow-md shadow-sm overflow-hidden p-6 lg:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative transition-all cursor-pointer"
                    >
                      <div className="absolute top-0 right-0 w-32 h-32 bg-red-50 rounded-bl-full -z-10 opacity-50 pointer-events-none"></div>
                      <div className="flex items-center gap-5">
                        <div className="w-14 h-14 bg-red-50 rounded-2xl flex items-center justify-center flex-shrink-0 border border-red-100">
                          <Trash2 className="w-6 h-6 text-red-500" strokeWidth={2} />
                        </div>
                        <div className="text-left">
                          <h4 className="font-black text-slate-900 text-base">Clear Cache & Reset</h4>
                          <p className="text-sm font-semibold text-slate-500 mt-1">Flush platform cache and temporary data. This action is irreversible.</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsResetCacheModalOpen(true);
                        }}
                        className="px-6 py-3 bg-white hover:bg-red-50 text-red-600 text-sm font-black rounded-xl transition-all active:scale-95 border border-red-200 hover:border-red-300 shadow-sm whitespace-nowrap cursor-pointer"
                      >
                        Reset Cache
                      </button>
                    </div>
                  </div>

                </motion.div>
              )}
            </AnimatePresence>

            {/* ── Transactions Tab ── */}
            <AnimatePresence mode="wait">
              {activeTab === 'transactions' && (() => {
                const filteredList = purchasesList.filter(p => {
                  const dateVal = p.createdAt || p.purchasedAt || p.timestamp;
                  if (!dateVal) return true;
                  const dateObj = dateVal.seconds ? new Date(dateVal.seconds * 1000) : new Date(dateVal);
                  const time = dateObj.getTime();

                  if (txStartDate) {
                    const start = new Date(txStartDate);
                    start.setHours(0, 0, 0, 0);
                    if (time < start.getTime()) return false;
                  }
                  if (txEndDate) {
                    const end = new Date(txEndDate);
                    end.setHours(23, 59, 59, 999);
                    if (time > end.getTime()) return false;
                  }
                  return true;
                });

                const totalRevenue = filteredList.reduce((s, p) => s + getPurchaseAmount(p), 0);
                const avgOrder = filteredList.length > 0 ? Math.round(totalRevenue / filteredList.length) : 0;

                const displayTxList = (() => {
                  if (txCardFilter === 'top_revenue') {
                    return [...filteredList].sort((a, b) => getPurchaseAmount(b) - getPurchaseAmount(a));
                  }
                  if (txCardFilter === 'above_avg') {
                    return filteredList.filter(p => getPurchaseAmount(p) >= avgOrder);
                  }
                  return filteredList;
                })();

                // Pagination Calculations
                const limitCount = 10;
                const totalPages = Math.max(1, Math.ceil(displayTxList.length / limitCount));
                const safeTxPage = Math.min(txPage, totalPages);
                const startIndex = (safeTxPage - 1) * limitCount;
                const paginatedList = displayTxList.slice(startIndex, startIndex + limitCount);

                return (
                  <motion.div
                    key="transactions"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="space-y-6"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-2xl font-black text-slate-900">Platform Transactions</h2>
                        <p className="text-sm text-slate-400 mt-0.5">All student purchase transactions on the platform.</p>
                      </div>
                      <div className="flex items-center gap-2 bg-orange-50 border border-orange-100 rounded-xl px-4 py-2 text-sm font-bold text-orange-600">
                        <DollarSign className="w-4 h-4" />
                        Total: ₹{totalRevenue.toLocaleString()}
                      </div>
                    </div>

                    {/* Summary Cards (Clickable Tabs) */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {[
                        {
                          key: 'top_revenue',
                          label: 'Total Revenue',
                          value: `₹${totalRevenue.toLocaleString()}`,
                          icon: DollarSign,
                          iconBg: 'bg-orange-50 border-orange-100',
                          iconColor: 'text-orange-500',
                          activeBorder: 'border-orange-400 ring-2 ring-orange-100 shadow-md',
                          action: () => { setTxCardFilter(prev => prev === 'top_revenue' ? 'all' : 'top_revenue'); setTxPage(1); }
                        },
                        {
                          key: 'all',
                          label: 'Total Transactions',
                          value: filteredList.length,
                          icon: CreditCard,
                          iconBg: 'bg-blue-50 border-blue-100',
                          iconColor: 'text-blue-500',
                          activeBorder: 'border-blue-400 ring-2 ring-blue-100 shadow-md',
                          action: () => { setTxStartDate(''); setTxEndDate(''); setTxCardFilter('all'); setTxPage(1); }
                        },
                        {
                          key: 'above_avg',
                          label: 'Avg. Order Value',
                          value: filteredList.length > 0 ? `₹${avgOrder.toLocaleString()}` : '₹0',
                          icon: TrendingUp,
                          iconBg: 'bg-emerald-50 border-emerald-100',
                          iconColor: 'text-emerald-500',
                          activeBorder: 'border-emerald-400 ring-2 ring-emerald-100 shadow-md',
                          action: () => { setTxCardFilter(prev => prev === 'above_avg' ? 'all' : 'above_avg'); setTxPage(1); }
                        },
                      ].map((card) => {
                        const isSelected = txCardFilter === card.key;
                        return (
                          <button
                            key={card.key}
                            type="button"
                            onClick={card.action}
                            className={`bg-white rounded-2xl border shadow-sm p-5 flex items-center gap-4 text-left w-full transition-all cursor-pointer hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] ${
                              isSelected ? card.activeBorder : 'border-slate-100 hover:border-orange-200'
                            }`}
                          >
                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center border ${card.iconBg}`}>
                              <card.icon className={`w-5 h-5 ${card.iconColor}`} />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">{card.label}</p>
                              <p className="text-2xl font-black text-slate-900 mt-0.5">{card.value}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Date Filter & Export Row */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                      <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-400">From</span>
                          <input
                            type="date"
                            value={txStartDate}
                            onChange={e => setTxStartDate(e.target.value)}
                            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-orange-500 focus:bg-white transition-all"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-400">To</span>
                          <input
                            type="date"
                            value={txEndDate}
                            onChange={e => setTxEndDate(e.target.value)}
                            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-orange-500 focus:bg-white transition-all"
                          />
                        </div>
                        {(txStartDate || txEndDate) && (
                          <button
                            onClick={() => { setTxStartDate(''); setTxEndDate(''); }}
                            className="px-3 py-2 text-xs font-bold text-rose-500 hover:bg-rose-50 border border-rose-100 rounded-xl transition-all"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                      <button
                        onClick={() => handleExportFilteredTransactions(filteredList)}
                        className="w-full sm:w-auto px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-black shadow-md shadow-orange-100 transition-all flex items-center justify-center gap-2"
                      >
                        <FileText className="w-4 h-4" />
                        Export Excel (Filtered)
                      </button>
                    </div>

                    {/* Transactions Table */}
                    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                      <div className="px-6 py-4 border-b border-slate-50">
                        <h3 className="text-base font-black text-slate-800">Transaction History</h3>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="min-w-[700px] w-full">
                          <thead>
                            <tr className="bg-slate-50">
                              <th className="text-left text-[11px] font-black text-slate-400 uppercase tracking-wider px-6 py-3.5">#</th>
                              <th className="text-left text-[11px] font-black text-slate-400 uppercase tracking-wider px-4 py-3.5">Student</th>
                              <th className="text-left text-[11px] font-black text-slate-400 uppercase tracking-wider px-4 py-3.5">Course</th>
                              <th className="text-left text-[11px] font-black text-slate-400 uppercase tracking-wider px-4 py-3.5">Amount</th>
                              <th className="text-left text-[11px] font-black text-slate-400 uppercase tracking-wider px-4 py-3.5">Date</th>
                              <th className="text-left text-[11px] font-black text-slate-400 uppercase tracking-wider px-4 py-3.5">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50">
                            {displayTxList.length === 0 ? (
                              <tr>
                                <td colSpan={6} className="py-20 text-center">
                                  <div className="flex flex-col items-center gap-3">
                                    <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center">
                                      <CreditCard className="w-7 h-7 text-slate-300" />
                                    </div>
                                    <p className="text-slate-400 font-bold">No transactions found matching the filters.</p>
                                  </div>
                                </td>
                              </tr>
                            ) : paginatedList.map((p, idx) => {
                              const amount = getPurchaseAmount(p);
                              const dateVal = p.createdAt || p.purchasedAt || p.timestamp;
                              const dateStr = dateVal ? (dateVal.seconds ? new Date(dateVal.seconds * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : new Date(dateVal).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })) : '—';

                              // student info
                              const studentId = p.userId || p.studentId || p.learnerId || p.uid;
                              const matchedStudent = studentId ? learnersList.find(l => l.id === studentId || l.uid === studentId) : null;
                              const studentName = p.studentName || p.userName || p.name || matchedStudent?.fullName || matchedStudent?.name || matchedStudent?.displayName || '—';
                              const studentEmail = p.studentEmail || p.email || matchedStudent?.email || '';

                              // course info
                              const courseId = p.courseId || p.course_id;
                              const matchedCourse = courseId ? coursesList.find(c => c.id === courseId) : null;
                              const courseName = p.courseName || p.courseTitle || p.course_title || matchedCourse?.title || matchedCourse?.courseName || '—';

                              return (
                                <tr key={p.id} className="hover:bg-orange-50/20 transition-colors">
                                  <td className="px-6 py-4 text-xs font-bold text-slate-400">{startIndex + idx + 1}</td>
                                  <td className="px-4 py-4">
                                    <p className="text-sm font-bold text-slate-800">{studentName}</p>
                                    <p className="text-[11px] text-slate-400">{studentEmail}</p>
                                  </td>
                                  <td className="px-4 py-4">
                                    <p className="text-sm font-semibold text-slate-700 max-w-[200px] truncate">{courseName}</p>
                                  </td>
                                  <td className="px-4 py-4">
                                    <span className="text-sm font-black text-emerald-600">₹{amount.toLocaleString()}</span>
                                  </td>
                                  <td className="px-4 py-4">
                                    <span className="text-sm font-semibold text-slate-500">{dateStr}</span>
                                  </td>
                                  <td className="px-4 py-4">
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-600 text-[10px] font-bold rounded-full border border-emerald-100">
                                      <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span>
                                      {p.status || 'Completed'}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                      {displayTxList.length > limitCount && (
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-6 py-4 border-t border-slate-100 bg-white">
                          <p className="text-xs font-bold text-slate-400">
                            Showing {startIndex + 1}-{Math.min(startIndex + limitCount, displayTxList.length)} of {displayTxList.length}
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setTxPage(page => Math.max(1, page - 1))}
                              disabled={safeTxPage === 1}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-black text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 transition-colors"
                            >
                              Previous
                            </button>
                            <span className="px-3 py-1.5 rounded-lg bg-orange-50 text-orange-600 text-xs font-black">
                              {safeTxPage} / {totalPages}
                            </span>
                            <button
                              type="button"
                              onClick={() => setTxPage(page => Math.min(totalPages, page + 1))}
                              disabled={safeTxPage === totalPages}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-black text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 transition-colors"
                            >
                              Next
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })()}

              {/* ── Withdrawals Tab ── */}
              {activeTab === 'withdrawals' && (() => {
                const pendingWithdrawalsCount = withdrawalsList.filter(w => (w.status || 'pending') === 'pending').length;
                const approvedWithdrawalsCount = withdrawalsList.filter(w => w.status === 'approved').length;
                const filteredWithdrawals = withdrawalStatusFilter === 'all'
                  ? withdrawalsList
                  : withdrawalsList.filter(w => (w.status || 'pending') === withdrawalStatusFilter);

                // Pagination Calculations
                const limitCount = 10;
                const totalPages = Math.max(1, Math.ceil(filteredWithdrawals.length / limitCount));
                const safePage = Math.min(withdrawalPage, totalPages);
                const startIndex = (safePage - 1) * limitCount;
                const paginatedList = filteredWithdrawals.slice(startIndex, startIndex + limitCount);

                return (
                  <motion.div
                    key="withdrawals"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="space-y-6"
                  >
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <h2 className="text-2xl font-black text-slate-900">Withdrawal Requests</h2>
                        <p className="text-sm text-slate-400 mt-0.5">Review and approve trainer payout requests.</p>
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => { setWithdrawalStatusFilter('all'); setWithdrawalPage(1); }}
                          className={`px-3.5 py-2 rounded-xl text-sm font-bold border transition-all cursor-pointer ${
                            withdrawalStatusFilter === 'all'
                              ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          All ({withdrawalsList.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => { setWithdrawalStatusFilter(prev => prev === 'pending' ? 'all' : 'pending'); setWithdrawalPage(1); }}
                          className={`px-3.5 py-2 rounded-xl text-sm font-bold border transition-all cursor-pointer ${
                            withdrawalStatusFilter === 'pending'
                              ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                              : 'bg-amber-50 border-amber-100 text-amber-600 hover:bg-amber-100'
                          }`}
                        >
                          {pendingWithdrawalsCount} Pending
                        </button>
                        <button
                          type="button"
                          onClick={() => { setWithdrawalStatusFilter(prev => prev === 'approved' ? 'all' : 'approved'); setWithdrawalPage(1); }}
                          className={`px-3.5 py-2 rounded-xl text-sm font-bold border transition-all cursor-pointer ${
                            withdrawalStatusFilter === 'approved'
                              ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm'
                              : 'bg-emerald-50 border-emerald-100 text-emerald-600 hover:bg-emerald-100'
                          }`}
                        >
                          {approvedWithdrawalsCount} Approved
                        </button>
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="min-w-[750px] w-full">
                          <thead>
                            <tr className="bg-slate-50">
                              <th className="text-left text-[11px] font-black text-slate-400 uppercase tracking-wider px-6 py-3.5">Trainer</th>
                              <th className="text-left text-[11px] font-black text-slate-400 uppercase tracking-wider px-4 py-3.5">Amount</th>
                              <th className="text-left text-[11px] font-black text-slate-400 uppercase tracking-wider px-4 py-3.5">Bank Details</th>
                              <th className="text-left text-[11px] font-black text-slate-400 uppercase tracking-wider px-4 py-3.5">Requested On</th>
                              <th className="text-left text-[11px] font-black text-slate-400 uppercase tracking-wider px-4 py-3.5">Status</th>
                              <th className="text-right text-[11px] font-black text-slate-400 uppercase tracking-wider px-6 py-3.5">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50">
                            {filteredWithdrawals.length === 0 ? (
                              <tr>
                                <td colSpan={6} className="py-20 text-center">
                                  <div className="flex flex-col items-center gap-3">
                                    <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center">
                                      <ArrowDownLeft className="w-7 h-7 text-slate-300" />
                                    </div>
                                    <p className="text-slate-400 font-bold">No withdrawal requests yet.</p>
                                    <p className="text-slate-300 text-xs">When trainers request payouts, they'll appear here.</p>
                                  </div>
                                </td>
                              </tr>
                            ) : paginatedList.map((w) => {
                              const status = w.status || 'pending';
                              const reqDate = w.createdAt ? (w.createdAt.seconds ? new Date(w.createdAt.seconds * 1000) : new Date(w.createdAt)) : null;
                              const dateStr = reqDate ? reqDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
                              return (
                                <tr key={w.id} className="hover:bg-orange-50/20 transition-colors">
                                  <td className="px-6 py-4">
                                    <p className="text-sm font-black text-slate-800">{w.trainerName || '—'}</p>
                                    <p className="text-[11px] text-slate-400">{w.trainerEmail || ''}</p>
                                  </td>
                                  <td className="px-4 py-4">
                                    <span className="text-base font-black text-slate-900">₹{Number(w.amount || 0).toLocaleString()}</span>
                                  </td>
                                  <td className="px-4 py-4">
                                    <div className="text-xs text-slate-600 space-y-0.5">
                                      <p className="font-bold">{w.bankName || '—'}</p>
                                      <p className="text-slate-400">{w.accountNumber ? `A/C ****${String(w.accountNumber).slice(-4)}` : (w.bankAccount ? `A/C ****${String(w.bankAccount).slice(-4)}` : '')}</p>
                                      {w.ifscCode && <p className="text-slate-400 uppercase">{w.ifscCode}</p>}
                                      {w.upiId && <p className="text-slate-400">UPI: {w.upiId}</p>}
                                    </div>
                                  </td>
                                  <td className="px-4 py-4">
                                    <span className="text-sm font-semibold text-slate-500">{dateStr}</span>
                                  </td>
                                  <td className="px-4 py-4">
                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold rounded-full border ${status === 'approved' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                                        status === 'rejected' ? 'bg-red-50 text-red-500 border-red-100' :
                                          'bg-amber-50 text-amber-600 border-amber-100'
                                      }`}>
                                      <span className={`w-1.5 h-1.5 rounded-full ${status === 'approved' ? 'bg-emerald-500' :
                                          status === 'rejected' ? 'bg-red-500' : 'bg-amber-500'
                                        }`}></span>
                                      {status.charAt(0).toUpperCase() + status.slice(1)}
                                    </span>
                                  </td>
                                  <td className="px-6 py-4">
                                    <div className="flex items-center justify-end gap-2">
                                      {status === 'pending' && (
                                        <>
                                          <button
                                            onClick={() => {
                                              setApprovePayoutModal(w);
                                              setApprovePayoutForm({ payAmount: String(w.amount || ''), utrId: '', proofFile: null, proofPreview: '', proofUrl: '' });
                                            }}
                                            className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold shadow-sm transition-all active:scale-95 flex items-center gap-1.5"
                                          >
                                            <BadgeCheck className="w-3.5 h-3.5" /> Approve
                                          </button>
                                          <button
                                            onClick={async () => {
                                              if (!confirm('Reject this withdrawal request?')) return;
                                              try {
                                                await updateDoc(doc(db, 'bharatam_withdrawal_requests', w.id), { status: 'rejected', rejectedAt: new Date(), rejectedBy: user?.fullName || 'Super Admin' });
                                              } catch (err) { alert('Failed to reject: ' + err.message); }
                                            }}
                                            className="px-3.5 py-1.5 bg-white border border-red-200 text-red-500 hover:bg-red-50 rounded-lg text-xs font-bold transition-all active:scale-95 flex items-center gap-1.5"
                                          >
                                            <Ban className="w-3.5 h-3.5" /> Reject
                                          </button>
                                        </>
                                      )}
                                      {status === 'approved' && (
                                        <div className="flex flex-col items-end gap-1">
                                          <span className="text-emerald-500 text-xs font-bold flex items-center gap-1">
                                            <BadgeCheck className="w-4 h-4" /> Approved
                                          </span>
                                          {w.utrId && <span className="text-[10px] text-slate-400 font-medium">UTR: {w.utrId}</span>}
                                          {w.paidAmount && <span className="text-[10px] text-slate-400 font-medium">Paid: ₹{Number(w.paidAmount).toLocaleString()}</span>}
                                          {w.proofUrl && (
                                            <a href={w.proofUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] text-orange-500 underline font-medium">View Proof</a>
                                          )}
                                        </div>
                                      )}
                                      {status === 'rejected' && (
                                        <span className="text-red-400 text-xs font-bold flex items-center gap-1">
                                          <Ban className="w-4 h-4" /> Rejected
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                      {filteredWithdrawals.length > limitCount && (
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-6 py-4 border-t border-slate-100 bg-white">
                          <p className="text-xs font-bold text-slate-400">
                            Showing {startIndex + 1}-{Math.min(startIndex + limitCount, filteredWithdrawals.length)} of {filteredWithdrawals.length}
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setWithdrawalPage(page => Math.max(1, page - 1))}
                              disabled={safePage === 1}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-black text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 transition-colors"
                            >
                              Previous
                            </button>
                            <span className="px-3 py-1.5 rounded-lg bg-orange-50 text-orange-600 text-xs font-black">
                              {safePage} / {totalPages}
                            </span>
                            <button
                              type="button"
                              onClick={() => setWithdrawalPage(page => Math.min(totalPages, page + 1))}
                              disabled={safePage === totalPages}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-black text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 transition-colors"
                            >
                              Next
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })()}

              {/* ── Trainer Wallet Tab ── */}
              {activeTab === 'trainer_wallet' && (() => {
                // Merge trainer_wallets with trainer info from usersList
                const trainers = usersList.filter(u => u.role === 'trainer');
                // Build map from trainerWalletsList
                const walletMap = {};
                trainerWalletsList.forEach(w => { walletMap[w.id] = w; });
                // Also build wallet from purchasesList per trainer
                const earningsMap = {};
                purchasesList.forEach(p => {
                  const tid = p.trainerId || p.trainerUid;
                  if (tid) {
                    const matchedCourse = coursesList.find(c => c.id === p.courseId);
                    const commission = typeof p.commission === 'number'
                      ? p.commission
                      : ((matchedCourse && typeof matchedCourse.commission === 'number') ? matchedCourse.commission : globalCommission);
                    const trainerShare = (100 - commission) / 100;
                    const trainerAmount = getPurchaseAmount(p) * trainerShare;
                    earningsMap[tid] = (earningsMap[tid] || 0) + trainerAmount;
                  }
                });
                // Pending withdrawal requests per trainer
                const pendingMap = {};
                withdrawalsList.filter(w => (w.status || 'pending') === 'pending').forEach(w => {
                  if (w.trainerId) pendingMap[w.trainerId] = (pendingMap[w.trainerId] || 0) + 1;
                });

                const rows = trainers.length > 0 ? trainers.map(trainer => {
                  const wallet = walletMap[trainer.id] || {};
                  const totalEarnings = Number(wallet.totalEarnings || earningsMap[trainer.id] || 0);
                  const withdrawn = Number(wallet.withdrawn || 0);
                  const available = Math.max(0, totalEarnings - withdrawn);
                  const pending = pendingMap[trainer.id] || 0;
                  return { trainer, totalEarnings, withdrawn, available, pending };
                }) : trainerWalletsList.map(w => ({
                  trainer: { id: w.id, fullName: w.trainerName || w.name || 'Unknown', email: w.email || '' },
                  totalEarnings: Number(w.totalEarnings || 0),
                  withdrawn: Number(w.withdrawn || 0),
                  available: Math.max(0, Number(w.totalEarnings || 0) - Number(w.withdrawn || 0)),
                  pending: pendingMap[w.id] || 0,
                }));

                const totalTrainerEarningsSum = rows.reduce((s, r) => s + r.totalEarnings, 0);
                const totalWithdrawnSum = rows.reduce((s, r) => s + r.withdrawn, 0);
                const totalAvailableSum = rows.reduce((s, r) => s + r.available, 0);

                const filteredRows = (() => {
                  if (walletCardFilter === 'earnings') {
                    return [...rows].filter(r => r.totalEarnings > 0).sort((a, b) => b.totalEarnings - a.totalEarnings);
                  }
                  if (walletCardFilter === 'withdrawn') {
                    return [...rows].filter(r => r.withdrawn > 0).sort((a, b) => b.withdrawn - a.withdrawn);
                  }
                  if (walletCardFilter === 'available') {
                    return [...rows].filter(r => r.available > 0).sort((a, b) => b.available - a.available);
                  }
                  return rows;
                })();

                const limitCount = 10;
                const totalPages = Math.max(1, Math.ceil(filteredRows.length / limitCount));
                const safePage = Math.min(walletPage, totalPages);
                const startIndex = (safePage - 1) * limitCount;
                const paginatedRows = filteredRows.slice(startIndex, startIndex + limitCount);

                return (
                  <motion.div
                    key="trainer_wallet"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="space-y-6"
                  >
                    <div>
                      <h2 className="text-2xl font-black text-slate-900">Trainer Wallets</h2>
                      <p className="text-sm text-slate-400 mt-0.5">Overview of each trainer's earnings, withdrawals, and available balance.</p>
                    </div>

                    {/* Summary (Clickable Tabs) */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {[
                        {
                          key: 'earnings',
                          label: 'Total Trainer Earnings',
                          value: `₹${totalTrainerEarningsSum.toLocaleString()}`,
                          icon: TrendingUp, bg: 'bg-orange-50', border: 'border-orange-100', activeBorder: 'border-orange-400 ring-2 ring-orange-100 shadow-md', iconColor: 'text-orange-500'
                        },
                        {
                          key: 'withdrawn',
                          label: 'Total Withdrawn',
                          value: `₹${totalWithdrawnSum.toLocaleString()}`,
                          icon: ArrowDownLeft, bg: 'bg-blue-50', border: 'border-blue-100', activeBorder: 'border-blue-400 ring-2 ring-blue-100 shadow-md', iconColor: 'text-blue-500'
                        },
                        {
                          key: 'available',
                          label: 'Total Available Balance',
                          value: `₹${totalAvailableSum.toLocaleString()}`,
                          icon: Wallet, bg: 'bg-emerald-50', border: 'border-emerald-100', activeBorder: 'border-emerald-400 ring-2 ring-emerald-100 shadow-md', iconColor: 'text-emerald-500'
                        },
                      ].map((card) => {
                        const isSelected = walletCardFilter === card.key;
                        return (
                          <button
                            key={card.key}
                            type="button"
                            onClick={() => {
                              setWalletCardFilter(prev => prev === card.key ? 'all' : card.key);
                              setWalletPage(1);
                            }}
                            className={`bg-white rounded-2xl border shadow-sm p-5 flex items-center gap-4 text-left w-full transition-all cursor-pointer hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] ${
                              isSelected ? card.activeBorder : `${card.border} hover:border-orange-200`
                            }`}
                          >
                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${card.bg} border ${card.border}`}>
                              <card.icon className={`w-5 h-5 ${card.iconColor}`} />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">{card.label}</p>
                              <p className="text-2xl font-black text-slate-900 mt-0.5">{card.value}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Trainer Wallet Table */}
                    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                      <div className="px-6 py-4 border-b border-slate-50 flex items-center justify-between gap-2 flex-wrap">
                        <h3 className="text-base font-black text-slate-800">Trainer Wallet Overview</h3>
                        {walletCardFilter !== 'all' && (
                          <button
                            type="button"
                            onClick={() => { setWalletCardFilter('all'); setWalletPage(1); }}
                            className="px-3 py-1 rounded-lg bg-orange-50 text-orange-600 border border-orange-200 text-xs font-bold hover:bg-orange-100 transition-colors cursor-pointer"
                          >
                            Show All Trainers ({rows.length})
                          </button>
                        )}
                      </div>
                      <div className="overflow-x-auto">
                        <table className="min-w-[700px] w-full">
                          <thead>
                            <tr className="bg-slate-50">
                              <th className="text-left text-[11px] font-black text-slate-400 uppercase tracking-wider px-6 py-3.5">Trainer</th>
                              <th className="text-left text-[11px] font-black text-slate-400 uppercase tracking-wider px-4 py-3.5">Total Earnings</th>
                              <th className="text-left text-[11px] font-black text-slate-400 uppercase tracking-wider px-4 py-3.5">Withdrawn</th>
                              <th className="text-left text-[11px] font-black text-slate-400 uppercase tracking-wider px-4 py-3.5">Available Balance</th>
                              <th className="text-left text-[11px] font-black text-slate-400 uppercase tracking-wider px-4 py-3.5">Pending Requests</th>
                              <th className="text-right text-[11px] font-black text-slate-400 uppercase tracking-wider px-6 py-3.5">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50">
                            {filteredRows.length === 0 ? (
                              <tr>
                                <td colSpan={6} className="py-20 text-center">
                                  <div className="flex flex-col items-center gap-3">
                                    <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center">
                                      <Wallet className="w-7 h-7 text-slate-300" />
                                    </div>
                                    <p className="text-slate-400 font-bold">No trainer wallets found.</p>
                                    <p className="text-slate-300 text-xs">Wallets are created when trainers receive earnings.</p>
                                  </div>
                                </td>
                              </tr>
                            ) : paginatedRows.map(({ trainer, totalEarnings, withdrawn, available, pending }) => (
                              <tr key={trainer.id} className="hover:bg-orange-50/20 transition-colors animate-fadeIn">
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-500 font-black text-sm flex-shrink-0">
                                      {(trainer.fullName || 'T')[0].toUpperCase()}
                                    </div>
                                    <div>
                                      <p className="text-sm font-black text-slate-800">{trainer.fullName || 'Unknown'}</p>
                                      <p className="text-[11px] text-slate-400">{trainer.email || ''}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-4">
                                  <span className="text-sm font-black text-slate-800">₹{totalEarnings.toLocaleString()}</span>
                                </td>
                                <td className="px-4 py-4">
                                  <span className="text-sm font-bold text-blue-600">₹{withdrawn.toLocaleString()}</span>
                                </td>
                                <td className="px-4 py-4">
                                  <span className={`text-sm font-black ${available > 0 ? 'text-emerald-600' : 'text-slate-400'}`}>₹{available.toLocaleString()}</span>
                                </td>
                                <td className="px-4 py-4">
                                  {pending > 0 ? (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 border border-amber-100 text-amber-600 text-xs font-bold rounded-full">
                                      <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse"></span>
                                      {pending} Pending
                                    </span>
                                  ) : (
                                    <span className="text-slate-300 text-xs font-bold">—</span>
                                  )}
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <div className="flex justify-end items-center gap-2">
                                    <button
                                      onClick={() => handleExportTrainerReport(trainer, { totalEarnings, withdrawn, available, pending })}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-50 hover:bg-orange-100 text-orange-600 rounded-xl text-xs font-black transition-all shadow-sm active:scale-95 border border-orange-100/40"
                                      title="Export Trainer History Excel (CSV)"
                                    >
                                      <FileText className="w-3.5 h-3.5" />
                                      Export Excel
                                    </button>
                                    <button
                                      onClick={() => handleExportTrainerPDF(trainer, { totalEarnings, withdrawn, available, pending })}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-xl text-xs font-black transition-all shadow-sm active:scale-95 border border-indigo-100/40"
                                      title="Export Trainer History PDF"
                                    >
                                      <Printer className="w-3.5 h-3.5" />
                                      Export PDF
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {filteredRows.length > limitCount && (
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-6 py-4 border-t border-slate-100 bg-white">
                          <p className="text-xs font-bold text-slate-400">
                            Showing {startIndex + 1}-{Math.min(startIndex + limitCount, filteredRows.length)} of {filteredRows.length}
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setWalletPage(page => Math.max(1, page - 1))}
                              disabled={safePage === 1}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-black text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 transition-colors"
                            >
                              Previous
                            </button>
                            <span className="px-3 py-1.5 rounded-lg bg-orange-50 text-orange-600 text-xs font-black">
                              {safePage} / {totalPages}
                            </span>
                            <button
                              type="button"
                              onClick={() => setWalletPage(page => Math.min(totalPages, page + 1))}
                              disabled={safePage === totalPages}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-black text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 transition-colors"
                            >
                              Next
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })()}

              {/* ════════ Webinars Tab ════════ */}
              {activeTab === 'webinars' && (
                selectedWebinarDetail ? (
                  <motion.div
                    key="webinar-detail"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -15 }}
                    className="max-w-2xl mx-auto pb-20"
                  >
                    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl overflow-hidden flex flex-col">
                      {/* Top Header */}
                      <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-slate-100 sticky top-0 z-30">
                        <button
                          onClick={() => setSelectedWebinarDetail(null)}
                          className="p-2 -ml-2 text-slate-800 hover:text-black rounded-xl hover:bg-slate-100 transition-colors cursor-pointer flex items-center gap-1.5 group"
                          title="Back to Webinars"
                        >
                          <ArrowLeft className="w-6 h-6 group-hover:-translate-x-0.5 transition-transform" />
                        </button>

                        <h3 className="text-base font-black text-slate-900 tracking-tight truncate max-w-[220px] sm:max-w-xs text-center">
                          {selectedWebinarDetail.title}
                        </h3>

                        <button
                          onClick={() => setIsWebinarStarred(prev => !prev)}
                          className="p-2 -mr-2 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                          title="Star Favorite"
                        >
                          <Star className={`w-6 h-6 transition-transform active:scale-125 ${isWebinarStarred ? 'text-amber-400 fill-amber-400' : 'text-slate-300 hover:text-slate-500'}`} />
                        </button>
                      </div>

                      {/* Hero Banner with LIVE Badge and Title */}
                      <div className="relative w-full aspect-video sm:h-72 bg-slate-950 overflow-hidden">
                        <img
                          src={selectedWebinarDetail.bannerUrl || defaultWebinarBanner}
                          alt={selectedWebinarDetail.title}
                          className="w-full h-full object-cover"
                          onError={(e) => { e.target.src = defaultWebinarBanner; }}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-black/30 pointer-events-none" />

                        {/* Overlaid Banner Elements */}
                        <div className="absolute bottom-5 left-5 right-5 space-y-2">
                          <div>
                            {(selectedWebinarDetail.status || '').toUpperCase() === 'LIVE' ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-black uppercase tracking-wider bg-emerald-500 text-white shadow-md">
                                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                                LIVE
                              </span>
                            ) : (selectedWebinarDetail.status || '').toUpperCase() === 'ENDED' ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-black uppercase tracking-wider bg-slate-700 text-slate-200 shadow-md">
                                ENDED
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-black uppercase tracking-wider bg-amber-500 text-white shadow-md">
                                UPCOMING
                              </span>
                            )}
                          </div>
                          <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight drop-shadow-md">
                            {selectedWebinarDetail.title}
                          </h2>
                          {selectedWebinarDetail.subtitle && (
                            <p className="text-xs sm:text-sm font-medium text-slate-200 line-clamp-2">
                              {selectedWebinarDetail.subtitle}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* ENTER HOST LIVE STUDIO Main Button */}
                      <div className="p-4 sm:p-5 pb-2 bg-white">
                        <button
                          onClick={() => handleGoToLive(selectedWebinarDetail)}
                          className="w-full py-4 px-6 bg-[#ef4444] hover:bg-red-600 active:scale-[0.99] text-white rounded-2xl font-black text-sm sm:text-base tracking-wider flex items-center justify-center gap-3 shadow-xl shadow-red-500/25 transition-all cursor-pointer uppercase group"
                        >
                          <Video className="w-5 h-5 fill-white stroke-none group-hover:scale-110 transition-transform" />
                          <span>ENTER HOST LIVE STUDIO</span>
                        </button>
                      </div>

                      {/* Tabs Bar */}
                      <div className="flex items-center justify-around border-b border-slate-200 px-4 pt-1 bg-white">
                        {['Overview', 'Agenda', 'Access', 'Stats'].map((tab) => {
                          const isActive = webinarDetailTab === tab;
                          return (
                            <button
                              key={tab}
                              onClick={() => setWebinarDetailTab(tab)}
                              className={`py-3 px-3 text-sm font-extrabold tracking-tight transition-all cursor-pointer relative ${
                                isActive
                                  ? 'text-orange-600'
                                  : 'text-slate-400 hover:text-slate-700 font-semibold'
                              }`}
                            >
                              {tab}
                              {isActive && (
                                <motion.div
                                  layoutId="webinarDetailTabUnderline"
                                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-500 rounded-full"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Tab Body */}
                      <div className="p-5 space-y-6 bg-white min-h-[320px]">
                        {webinarDetailTab === 'Overview' && (
                          <div className="space-y-6 animate-fadeIn">
                            {/* About / Full Description */}
                            <div className="bg-slate-50/70 rounded-2xl p-5 border border-slate-100">
                              <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                                <Info className="w-4 h-4 text-orange-500" />
                                About Webinar
                              </h4>
                              <p className="text-sm font-medium text-slate-700 leading-relaxed whitespace-pre-line">
                                {selectedWebinarDetail.description || selectedWebinarDetail.subtitle || 'Learn practical problem-solving frameworks, real exam question walkthroughs, speed arithmetic methods, and direct interactive doubts resolution in this comprehensive live session.'}
                              </p>
                            </div>

                            {/* Speaker Card */}
                            <div className="bg-slate-50/70 rounded-2xl p-5 border border-slate-100">
                              <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                                <Users className="w-4 h-4 text-orange-500" />
                                Speaker Information
                              </h4>
                              <div className="flex items-center gap-4">
                                <div className="w-14 h-14 rounded-2xl bg-orange-500 text-white font-black text-xl flex items-center justify-center shrink-0 shadow-md shadow-orange-500/20 uppercase">
                                  {(selectedWebinarDetail.speakerName || selectedWebinarDetail.speaker || 'S').charAt(0).toUpperCase()}
                                </div>
                                <div className="space-y-1">
                                  <h5 className="text-base font-black text-slate-900 leading-tight">
                                    {selectedWebinarDetail.speakerName || selectedWebinarDetail.speaker || 'Admin Host'}
                                  </h5>
                                  <p className="text-xs font-bold text-slate-500">
                                    {selectedWebinarDetail.speakerRole || 'Lead Instructor'}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-2 pt-1">
                                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-blue-100 text-blue-700">
                                      {selectedWebinarDetail.language || 'English'}
                                    </span>
                                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-purple-100 text-purple-700">
                                      {selectedWebinarDetail.difficulty || 'Intermediate'}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Date & Schedule Card */}
                            <div className="bg-slate-50/70 rounded-2xl p-5 border border-slate-100">
                              <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                                <Calendar className="w-4 h-4 text-orange-500" />
                                Date & Time Schedule
                              </h4>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="p-3.5 bg-white rounded-xl border border-slate-200/80">
                                  <span className="text-[11px] font-bold text-slate-400 block mb-0.5">Session Date</span>
                                  <span className="text-sm font-black text-slate-900">
                                    {selectedWebinarDetail.dateStr || selectedWebinarDetail.launchDate || 'Thursday, 05 November 2026'}
                                  </span>
                                </div>
                                <div className="p-3.5 bg-white rounded-xl border border-slate-200/80">
                                  <span className="text-[11px] font-bold text-slate-400 block mb-0.5">Session Window</span>
                                  <span className="text-sm font-black text-slate-900">
                                    {selectedWebinarDetail.timeStr || (selectedWebinarDetail.startTime ? `${selectedWebinarDetail.startTime} - ${selectedWebinarDetail.endTime}` : '3:43 PM - 5:43 PM')}
                                  </span>
                                </div>
                                <div className="p-3.5 bg-white rounded-xl border border-slate-200/80">
                                  <span className="text-[11px] font-bold text-slate-400 block mb-0.5">Duration</span>
                                  <span className="text-sm font-black text-slate-900">
                                    {selectedWebinarDetail.duration || '2.0 Hours'}
                                  </span>
                                </div>
                                <div className="p-3.5 bg-white rounded-xl border border-slate-200/80">
                                  <span className="text-[11px] font-bold text-slate-400 block mb-0.5">Stream Technology</span>
                                  <span className="text-sm font-black text-cyan-600 flex items-center gap-1">
                                    ❄ {selectedWebinarDetail.streamService || 'In-App Stream (Bunny.net)'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                        {webinarDetailTab === 'Agenda' && (
                          <div className="space-y-4 animate-fadeIn">
                            <div className="bg-orange-50/60 border border-orange-100 rounded-2xl p-4 flex items-center justify-between">
                              <div>
                                <h4 className="text-sm font-black text-orange-950">Masterclass Agenda & Flow</h4>
                                <p className="text-xs text-orange-700/80 font-medium">Session divided into structured interactive segments</p>
                              </div>
                              <span className="px-3 py-1 bg-orange-500 text-white font-black text-xs rounded-xl shadow-xs">
                                5 Segments
                              </span>
                            </div>

                            <div className="space-y-3 relative before:absolute before:left-5 before:top-4 before:bottom-4 before:w-0.5 before:bg-slate-200">
                              {[
                                { time: '15 Mins', title: '01. Introduction & Orientation', desc: 'Speaker introduction, session prerequisites, live classroom etiquette, and syllabus roadmap.' },
                                { time: '45 Mins', title: '02. Conceptual Deep Dive & Formulas', desc: 'Detailed walkthrough of core mathematical principles, shortcuts, and Vedic trick demonstrations.' },
                                { time: '30 Mins', title: '03. Exam Problem Solving Workshop', desc: 'Solving previous year banking examination questions live with timer speed challenges.' },
                                { time: '20 Mins', title: '04. Interactive Student Q&A', desc: 'Opening microphone for live doubts, student query triage, and personalized feedback.' },
                                { time: '10 Mins', title: '05. Summary & Resource Access', desc: 'PDF class notes download link, recording repository access, and attendance verification.' }
                              ].map((item, idx) => (
                                <div key={idx} className="relative pl-12">
                                  <div className="absolute left-3.5 top-3.5 w-3.5 h-3.5 rounded-full bg-orange-500 border-4 border-white shadow-xs" />
                                  <div className="bg-slate-50 hover:bg-white p-4 rounded-2xl border border-slate-200/80 transition-colors">
                                    <div className="flex items-center justify-between gap-2 mb-1">
                                      <h5 className="text-sm font-black text-slate-900">{item.title}</h5>
                                      <span className="text-[11px] font-bold text-orange-600 bg-orange-100/70 px-2.5 py-0.5 rounded-lg whitespace-nowrap">
                                        {item.time}
                                      </span>
                                    </div>
                                    <p className="text-xs font-medium text-slate-500 leading-relaxed">{item.desc}</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {webinarDetailTab === 'Access' && (
                          <div className="space-y-5 animate-fadeIn">
                            <div className="grid grid-cols-2 gap-3">
                              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                                <span className="text-[11px] font-bold text-slate-400 block mb-1">Admission Type</span>
                                <span className={`text-base font-black ${selectedWebinarDetail.isFree ? 'text-emerald-600' : 'text-slate-900'}`}>
                                  {selectedWebinarDetail.isFree ? 'Free Webinar' : `Paid (₹${selectedWebinarDetail.price})`}
                                </span>
                              </div>
                              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                                <span className="text-[11px] font-bold text-slate-400 block mb-1">Seat Capacity</span>
                                <span className="text-base font-black text-slate-900">
                                  {selectedWebinarDetail.enrolledSeats || 0} / {selectedWebinarDetail.totalSeats || 500}
                                </span>
                              </div>
                            </div>

                            {/* Meeting Link with Copy Button */}
                            <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100 space-y-2">
                              <label className="text-xs font-black text-slate-500 uppercase tracking-wider block">
                                Webinar Join Link
                              </label>
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  readOnly
                                  value={selectedWebinarDetail.joinUrl || selectedWebinarDetail.hostConsoleUrl || `${window.location.origin}/webinar/${selectedWebinarDetail.id}`}
                                  className="flex-1 bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-mono font-medium text-slate-700 outline-none select-all"
                                />
                                <button
                                  onClick={() => handleCopyMeetingLink(selectedWebinarDetail)}
                                  className="px-4 py-2.5 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-md shadow-orange-500/20 cursor-pointer whitespace-nowrap"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                  Copy
                                </button>
                              </div>
                            </div>

                            {/* Meeting ID & Passcode */}
                            {(selectedWebinarDetail.meetingId || selectedWebinarDetail.passcode) && (
                              <div className="grid grid-cols-2 gap-3">
                                {selectedWebinarDetail.meetingId && (
                                  <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                                    <span className="text-[11px] font-bold text-slate-400 block mb-1">Meeting ID</span>
                                    <span className="text-sm font-black font-mono text-slate-800">{selectedWebinarDetail.meetingId}</span>
                                  </div>
                                )}
                                {selectedWebinarDetail.passcode && (
                                  <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                                    <span className="text-[11px] font-bold text-slate-400 block mb-1">Passcode</span>
                                    <span className="text-sm font-black font-mono text-slate-800">{selectedWebinarDetail.passcode}</span>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Room Controls Badges */}
                            <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100 space-y-3">
                              <h4 className="text-xs font-black text-slate-500 uppercase tracking-wider">Live Controls Settings</h4>
                              <div className="flex items-center justify-between py-2 border-b border-slate-200/60">
                                <span className="text-xs font-bold text-slate-700">Cloud Recording</span>
                                <span className="text-xs font-black text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                                  {selectedWebinarDetail.enableRecording !== false ? 'Enabled' : 'Disabled'}
                                </span>
                              </div>
                              <div className="flex items-center justify-between py-2">
                                <span className="text-xs font-bold text-slate-700">Automatic Seat Confirmation</span>
                                <span className="text-xs font-black text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                                  {selectedWebinarDetail.autoSeatConfirm !== false ? 'Enabled' : 'Manual'}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}

                        {webinarDetailTab === 'Stats' && (
                          <div className="space-y-6 animate-fadeIn">
                            <div className="grid grid-cols-2 gap-3">
                              <div className="bg-orange-50/70 border border-orange-100 rounded-2xl p-4">
                                <span className="text-[11px] font-bold text-orange-600 uppercase tracking-wider block">Peak Attendance</span>
                                <span className="text-2xl font-black text-slate-900 block mt-1">
                                  {selectedWebinarDetail.peakAttendance ?? '—'}
                                </span>
                                <span className="text-[10px] font-medium text-slate-500 mt-0.5 block">Concurrent learners</span>
                              </div>

                              <div className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-4">
                                <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider block">Completion Rate</span>
                                <span className="text-2xl font-black text-slate-900 block mt-1">
                                  {selectedWebinarDetail.completionRate != null ? selectedWebinarDetail.completionRate + '%' : '—'}
                                </span>
                                <span className="text-[10px] font-medium text-slate-500 mt-0.5 block">Attended &gt;75% session</span>
                              </div>

                              <div className="bg-blue-50/70 border border-blue-100 rounded-2xl p-4">
                                <span className="text-[11px] font-bold text-blue-600 uppercase tracking-wider block">Capacity Filled</span>
                                <span className="text-2xl font-black text-slate-900 block mt-1">
                                  {capacityLabel(selectedWebinarDetail)}
                                </span>
                                <span className="text-[10px] font-medium text-slate-500 mt-0.5 block">
                                  {selectedWebinarDetail.enrolledSeats || 0} of {selectedWebinarDetail.totalSeats || 500} seats
                                </span>
                              </div>

                              <div className="bg-purple-50/70 border border-purple-100 rounded-2xl p-4">
                                <span className="text-[11px] font-bold text-purple-600 uppercase tracking-wider block">Cloud Recording</span>
                                <span className="text-2xl font-black text-slate-900 block mt-1">
                                  {selectedWebinarDetail.enableRecording !== false ? 'Active' : 'Off'}
                                </span>
                                <span className="text-[10px] font-medium text-slate-500 mt-0.5 block">Bunny Stream sync</span>
                              </div>
                            </div>

                            {/* Attendee Roster */}
                            <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100 space-y-3">
                              <div className="flex items-center justify-between">
                                <h4 className="text-xs font-black text-slate-500 uppercase tracking-wider">Enrolled Attendees</h4>
                                <span className="text-xs font-bold text-slate-400">{selectedWebinarDetail.enrolledSeats ?? 0} registered</span>
                              </div>
                              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                                {(() => {
                                  const attendees = webinarAttendees(selectedWebinarDetail);
                                  if (!attendees.length) return <p className="text-sm text-slate-500">No attendee details available.</p>;
                                  return attendees.map((att, idx) => (
                                    <div key={att.id || idx} className="flex items-center justify-between p-3 rounded-xl bg-white border border-slate-200/70">
                                      <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-600 font-black text-xs flex items-center justify-center">
                                          {(att.fullName || att.name || 'U').charAt(0).toUpperCase()}
                                        </div>
                                        <div>
                                          <p className="text-xs font-bold text-slate-900">{att.fullName || att.name || 'Enrolled Student'}</p>
                                          <p className="text-[10px] font-medium text-slate-400">{att.email || ''}</p>
                                        </div>
                                      </div>
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-700">
                                        {att.status || 'Registered'}
                                      </span>
                                    </div>
                                  ));
                                })()}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Bottom Floating Action Bar matching Image 2 */}
                      <div className="sticky bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200 px-6 py-4 flex items-center justify-between z-30 shadow-lg">
                        {/* Delete Webinar Icon */}
                        <button
                          onClick={() => {
                            handleDeleteWebinar(selectedWebinarDetail.id);
                            setSelectedWebinarDetail(null);
                          }}
                          className="p-3 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-2xl transition-all cursor-pointer"
                          title="Delete Webinar"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>

                        {/* Share Meeting Link Icon */}
                        <button
                          onClick={() => handleCopyMeetingLink(selectedWebinarDetail)}
                          className="p-3 text-slate-600 hover:text-orange-600 hover:bg-orange-50 rounded-2xl transition-all cursor-pointer"
                          title="Share / Copy Link"
                        >
                          <Share2 className="w-5 h-5" />
                        </button>

                        {/* Host Studio Red Button */}
                        <button
                          onClick={() => handleGoToLive(selectedWebinarDetail)}
                          className="py-3 px-6 bg-[#ef4444] hover:bg-red-600 active:scale-95 text-white rounded-2xl text-xs sm:text-sm font-black flex items-center gap-2 shadow-md shadow-red-500/25 transition-all cursor-pointer uppercase"
                        >
                          <Video className="w-4 h-4 fill-white stroke-none" />
                          <span>Host Studio</span>
                        </button>

                        {/* Stats / Analytics Icon */}
                        <button
                          onClick={() => setWebinarDetailTab('Stats')}
                          className={`p-3 rounded-2xl transition-all cursor-pointer ${
                            webinarDetailTab === 'Stats'
                              ? 'text-orange-600 bg-orange-50'
                              : 'text-slate-600 hover:text-orange-600 hover:bg-orange-50'
                          }`}
                          title="View Analytics & Stats"
                        >
                          <BarChart2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ) : (
                <motion.div
                  key="webinars"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-6 pb-24"
                >
                  {/* Top Bar: Search on left & Create Webinar button on right center */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                    <div className="relative flex-1">
                      <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search by title, speaker, category..."
                        value={webinarSearchQuery}
                        onChange={(e) => setWebinarSearchQuery(e.target.value)}
                        className="w-full pl-12 pr-12 py-3.5 bg-white border border-slate-200/90 rounded-2xl text-sm font-medium text-slate-800 placeholder-slate-400 shadow-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all"
                      />
                      {webinarSearchQuery && (
                        <button
                          onClick={() => setWebinarSearchQuery('')}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <button
                      onClick={() => { setWebinarStep(1); setIsAddWebinarOpen(true); }}
                      className="flex items-center justify-center gap-2 px-6 py-3.5 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white rounded-2xl text-sm font-black shadow-lg shadow-orange-500/25 transition-all cursor-pointer whitespace-nowrap self-stretch sm:self-auto shrink-0"
                    >
                      <Plus className="w-4 h-4 stroke-[3]" />
                      Create Webinar
                    </button>
                  </div>

                  {(() => {
                    const totalSessions = webinarsList.length;
                    const liveCount = webinarsList.filter(w => (w.status || '').toUpperCase() === 'LIVE').length;
                    const upcomingCount = webinarsList.filter(w => (w.status || '').toUpperCase() === 'UPCOMING').length;
                    const endedCount = webinarsList.filter(w => (w.status || '').toUpperCase() === 'ENDED').length;

                    const adminSessionsCount = webinarsList.filter(w => (w.creatorType || '').toLowerCase().includes('admin')).length;
                    const trainerSessionsCount = webinarsList.filter(w => (w.creatorType || '').toLowerCase().includes('trainer')).length;

                    const q = webinarSearchQuery.toLowerCase().trim();
                    const filtered = webinarsList.filter(w => {
                      // Status filter
                      if (webinarStatusFilter === 'live' && (w.status || '').toUpperCase() !== 'LIVE') return false;
                      if (webinarStatusFilter === 'upcoming' && (w.status || '').toUpperCase() !== 'UPCOMING') return false;
                      if (webinarStatusFilter === 'ended' && (w.status || '').toUpperCase() !== 'ENDED') return false;

                      // Creator filter
                      if (webinarCreatorFilter === 'admin' && !(w.creatorType || '').toLowerCase().includes('admin')) return false;
                      if (webinarCreatorFilter === 'trainer' && !(w.creatorType || '').toLowerCase().includes('trainer')) return false;

                      // Search query
                      if (q) {
                        const matchTitle = (w.title || '').toLowerCase().includes(q);
                        const matchSpeaker = (w.speakerName || w.speaker || '').toLowerCase().includes(q);
                        const matchRole = (w.speakerRole || '').toLowerCase().includes(q);
                        const matchLang = (w.language || '').toLowerCase().includes(q);
                        const matchCreator = (w.creatorType || '').toLowerCase().includes(q);
                        if (!matchTitle && !matchSpeaker && !matchRole && !matchLang && !matchCreator) return false;
                      }
                      return true;
                    });

                    return (
                      <div className="space-y-6">
                        {/* Top Stats Cards (4 Tabs) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          {/* Total Sessions Card (Orange highlighted) */}
                          <div
                            onClick={() => { setWebinarStatusFilter('all'); setWebinarCreatorFilter('all'); }}
                            className={`p-5 rounded-3xl border-2 transition-all cursor-pointer ${
                              webinarStatusFilter === 'all' && webinarCreatorFilter === 'all'
                                ? 'border-orange-400 bg-orange-50/50 shadow-sm'
                                : 'border-slate-200/80 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div className="w-10 h-10 rounded-2xl bg-orange-100/90 text-orange-500 flex items-center justify-center mb-4">
                              <Video className="w-5 h-5 fill-orange-500/20" />
                            </div>
                            <div className="text-3xl font-black text-slate-900 tracking-tight">{totalSessions}</div>
                            <div className="text-xs font-bold text-slate-500 mt-1">Total Sessions</div>
                          </div>

                          {/* Live Now Card */}
                          <div
                            onClick={() => { setWebinarStatusFilter('live'); setWebinarCreatorFilter('all'); }}
                            className={`p-5 rounded-3xl border transition-all cursor-pointer ${
                              webinarStatusFilter === 'live' && webinarCreatorFilter === 'all'
                                ? 'border-2 border-rose-400 bg-rose-50/40 shadow-sm'
                                : 'border-slate-200/80 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-4">
                              <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center">
                                <Radio className="w-5 h-5" />
                              </div>
                              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                            </div>
                            <div className="text-3xl font-black text-slate-900 tracking-tight">{liveCount}</div>
                            <div className="text-xs font-bold text-slate-500 mt-1">Live Now</div>
                          </div>

                          {/* Upcoming Card */}
                          <div
                            onClick={() => { setWebinarStatusFilter('upcoming'); setWebinarCreatorFilter('all'); }}
                            className={`p-5 rounded-3xl border transition-all cursor-pointer ${
                              webinarStatusFilter === 'upcoming' && webinarCreatorFilter === 'all'
                                ? 'border-2 border-blue-400 bg-blue-50/40 shadow-sm'
                                : 'border-slate-200/80 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-500 flex items-center justify-center mb-4">
                              <Calendar className="w-5 h-5" />
                            </div>
                            <div className="text-3xl font-black text-slate-900 tracking-tight">{upcomingCount}</div>
                            <div className="text-xs font-bold text-slate-500 mt-1">Upcoming</div>
                          </div>

                          {/* Trainer Hosted Card (New 4th Tab) */}
                          <div
                            onClick={() => {
                              if (webinarCreatorFilter === 'trainer') {
                                setWebinarCreatorFilter('all');
                              } else {
                                setWebinarCreatorFilter('trainer');
                                setWebinarStatusFilter('all');
                              }
                            }}
                            className={`p-5 rounded-3xl border transition-all cursor-pointer ${
                              webinarCreatorFilter === 'trainer'
                                ? 'border-2 border-purple-400 bg-purple-50/50 shadow-sm'
                                : 'border-slate-200/80 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div className="w-10 h-10 rounded-2xl bg-purple-100/90 text-purple-600 flex items-center justify-center mb-4">
                              <UserCheck className="w-5 h-5" />
                            </div>
                            <div className="text-3xl font-black text-slate-900 tracking-tight">{trainerSessionsCount}</div>
                            <div className="text-xs font-bold text-slate-500 mt-1">Trainer Hosted</div>
                          </div>
                        </div>

                        {/* Filter Pills in a Single Line */}
                        <div className="flex items-center gap-2.5 overflow-x-auto pb-1 scrollbar-none flex-nowrap">
                          <button
                            onClick={() => setWebinarStatusFilter('all')}
                            className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                              webinarStatusFilter === 'all'
                                ? 'border-2 border-orange-400 bg-orange-50 text-orange-600 shadow-sm'
                                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            All ({totalSessions})
                          </button>
                          <button
                            onClick={() => setWebinarStatusFilter('live')}
                            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                              webinarStatusFilter === 'live'
                                ? 'border-2 border-orange-400 bg-orange-50 text-orange-600 shadow-sm'
                                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                            Live Now ({liveCount})
                          </button>
                          <button
                            onClick={() => setWebinarStatusFilter('upcoming')}
                            className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                              webinarStatusFilter === 'upcoming'
                                ? 'border-2 border-orange-400 bg-orange-50 text-orange-600 shadow-sm'
                                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            Upcoming ({upcomingCount})
                          </button>
                          <button
                            onClick={() => setWebinarStatusFilter('ended')}
                            className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                              webinarStatusFilter === 'ended' && webinarCreatorFilter === 'all'
                                ? 'border-2 border-orange-400 bg-orange-50 text-orange-600 shadow-sm'
                                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            Ended ({endedCount})
                          </button>
                          <button
                            onClick={() => {
                              if (webinarCreatorFilter === 'trainer') {
                                setWebinarCreatorFilter('all');
                              } else {
                                setWebinarCreatorFilter('trainer');
                                setWebinarStatusFilter('all');
                              }
                            }}
                            className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                              webinarCreatorFilter === 'trainer'
                                ? 'border-2 border-purple-400 bg-purple-50 text-purple-600 shadow-sm'
                                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            Trainer Hosted ({trainerSessionsCount})
                          </button>

                          <div className="h-5 w-px bg-slate-200 shrink-0 mx-0.5" />

                          <button
                            onClick={() => setWebinarCreatorFilter('all')}
                            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                              webinarCreatorFilter === 'all'
                                ? 'border-2 border-orange-400 bg-orange-50 text-orange-600 shadow-sm'
                                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            <span>✓</span> All Creators
                          </button>
                          <button
                            onClick={() => setWebinarCreatorFilter('admin')}
                            className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                              webinarCreatorFilter === 'admin'
                                ? 'border-2 border-orange-400 bg-orange-50 text-orange-600 shadow-sm'
                                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            Admin Sessions ({adminSessionsCount})
                          </button>
                          <button
                            onClick={() => setWebinarCreatorFilter('trainer')}
                            className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                              webinarCreatorFilter === 'trainer'
                                ? 'border-2 border-orange-400 bg-orange-50 text-orange-600 shadow-sm'
                                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            Trainer Sessions ({trainerSessionsCount})
                          </button>
                        </div>

                        {/* Section Title */}
                        <div className="pt-2">
                          <h3 className="text-xl font-black text-slate-900 tracking-tight">
                            {filtered.length} {filtered.length === 1 ? 'Webinar' : 'Webinars'}
                          </h3>
                        </div>

                        {/* Webinars Cards List */}
                        {filtered.length === 0 ? (
                          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center shadow-sm">
                            <Video className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                            <p className="text-slate-700 font-bold text-base">No webinars match your filters</p>
                            <p className="text-slate-400 text-xs mt-1">Try resetting filters or click "+ Create Webinar" to add one.</p>
                            <button
                              onClick={() => { setWebinarStatusFilter('all'); setWebinarCreatorFilter('all'); setWebinarSearchQuery(''); }}
                              className="mt-4 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer"
                            >
                              Reset Filters
                            </button>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {filtered.map(w => {
                              const isLive = (w.status || '').toUpperCase() === 'LIVE';
                              const isEnded = (w.status || '').toUpperCase() === 'ENDED';
                              const speakerInit = (w.speakerName || w.speaker || 'S').charAt(0).toUpperCase();
                              const seatsLeft = Math.max(0, Number(w.totalSeats || 500) - Number(w.enrolledSeats || 0));

                              return (
                                <div
                                  key={w.id}
                                  className="bg-white rounded-3xl border border-slate-200/90 shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden flex flex-col justify-between"
                                >
                                  {/* Top Card Area */}
                                  <div
                                    onClick={() => {
                                      setSelectedWebinarDetail(w);
                                      setWebinarDetailTab('Overview');
                                    }}
                                    className="cursor-pointer group"
                                    title="Click to view webinar studio details"
                                  >
                                    {/* 16:9 Banner Image with Overlays */}
                                    <div className="relative w-full aspect-video bg-slate-900 overflow-hidden">
                                      <img
                                        src={w.bannerUrl || defaultWebinarBanner}
                                        alt={w.title}
                                        className="w-full h-full object-cover"
                                        onError={(e) => { e.target.src = defaultWebinarBanner; }}
                                      />
                                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/60 pointer-events-none" />

                                      {/* Top-Left Badge: LIVE / ENDED / UPCOMING */}
                                      <div className="absolute top-3 left-3">
                                        {isLive ? (
                                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wide bg-rose-950/80 text-rose-300 border border-rose-500/50 backdrop-blur-md shadow-sm">
                                            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                                            LIVE
                                          </span>
                                        ) : isEnded ? (
                                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wide bg-black/70 text-slate-300 border border-white/20 backdrop-blur-md shadow-sm">
                                            <CheckCircle className="w-3.5 h-3.5 text-slate-300" />
                                            ENDED
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wide bg-amber-950/80 text-amber-300 border border-amber-500/50 backdrop-blur-md shadow-sm">
                                            <Clock className="w-3.5 h-3.5 text-amber-300" />
                                            UPCOMING
                                          </span>
                                        )}
                                      </div>

                                      {/* Top-Right Badges: Stream Service + FREE */}
                                      <div className="absolute top-3 right-3 flex items-center gap-1.5">
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-black/70 text-white backdrop-blur-md border border-white/20">
                                          <span className="text-[10px]">❄</span>
                                          {w.streamService || 'Bunny.net'}
                                        </span>
                                        <span className="px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-[#10b981] text-white shadow-sm">
                                          {w.isFree ? 'FREE' : (w.price ? `₹${w.price}` : 'FREE')}
                                        </span>
                                      </div>

                                      {/* Bottom-Left Badge: Admin Team / Trainer */}
                                      <div className="absolute bottom-3 left-3">
                                        <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold text-white shadow-sm ${
                                          (w.creatorType || '').toLowerCase().includes('trainer') ? 'bg-purple-600' : 'bg-[#06b6d4]'
                                        }`}>
                                          <Users className="w-3.5 h-3.5" />
                                          {(w.creatorType || '').toLowerCase().includes('trainer') ? 'Trainer Hosted' : (w.creatorType || 'Admin Team')}
                                        </span>
                                      </div>

                                      {/* Bottom-Right Badge: Duration */}
                                      <div className="absolute bottom-3 right-3">
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-black/70 text-white backdrop-blur-md border border-white/20">
                                          <Clock className="w-3 h-3 text-slate-300" />
                                          {w.duration || '2.0 Hours'}
                                        </span>
                                      </div>
                                    </div>

                                    {/* Card Content */}
                                    <div className="p-5 space-y-3.5">
                                      {/* Language aligned right */}
                                      <div className="flex justify-end">
                                        <span className="text-xs font-bold text-slate-400 tracking-wide">{w.language || 'English'}</span>
                                      </div>

                                      {/* Webinar Title */}
                                      <h4 className="text-lg font-black text-slate-900 leading-snug line-clamp-2 tracking-tight">
                                        {w.title}
                                      </h4>

                                      {/* Speaker info */}
                                      <div className="flex items-center gap-3 pt-0.5">
                                        <div className="w-10 h-10 rounded-full bg-cyan-100 text-cyan-800 font-black text-sm flex items-center justify-center shrink-0 uppercase shadow-inner">
                                          {speakerInit}
                                        </div>
                                        <div>
                                          <p className="text-sm font-black text-slate-900 leading-tight">
                                            {w.speakerName || w.speaker || 'shahid nadaf'}
                                          </p>
                                          <p className="text-xs text-slate-400 font-medium">
                                            {w.speakerRole || 'Instructor'}
                                          </p>
                                        </div>
                                      </div>

                                      {/* Schedule Capsule */}
                                      <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-100/70 border border-slate-200/60 text-xs font-bold text-slate-700">
                                        <Clock className="w-4 h-4 text-orange-500 shrink-0" />
                                        <span className="truncate">
                                          {w.dateStr || 'Sat, 24 Oct 2026'} • {w.timeStr || w.dateTime || '4:30 AM - 7:00 PM'}
                                        </span>
                                      </div>

                                      {/* Seats & Enrollment */}
                                      <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                                        <div className="flex items-center gap-1.5 font-black text-slate-800">
                                          <Users className="w-4 h-4 text-slate-500" />
                                          <span>{w.enrolledSeats || 0} / {w.totalSeats || 500} Enrolled</span>
                                        </div>
                                        <span className="text-slate-400 font-semibold">{seatsLeft} seats left</span>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Card Action Buttons (Bottom) */}
                                  <div className="p-5 pt-0">
                                    <div className="flex items-center gap-2 pt-3 border-t border-slate-100 relative">
                                      {isLive ? (
                                        <>
                                          <a
                                            href={w.hostConsoleUrl || '#'}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex-1 py-2.5 px-3 bg-[#ef4444] hover:bg-red-600 active:scale-95 text-white rounded-xl text-xs font-black flex items-center justify-center gap-1.5 shadow-md shadow-red-500/20 transition-all text-center"
                                          >
                                            <Radio className="w-3.5 h-3.5" />
                                            Host Console
                                          </a>
                                          <button
                                            onClick={() => {
                                              setSelectedWebinarDetail(w);
                                              setWebinarDetailTab('Overview');
                                            }}
                                            className="py-2.5 px-3 border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                          >
                                            <SlidersHorizontal className="w-3.5 h-3.5 text-orange-500" />
                                            Manage
                                          </button>
                                        </>
                                      ) : (
                                        <>
                                          <button
                                            onClick={() => {
                                              setSelectedWebinarDetail(w);
                                              setWebinarDetailTab('Overview');
                                            }}
                                            className="flex-1 py-2.5 px-3 border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                          >
                                            <SlidersHorizontal className="w-3.5 h-3.5 text-orange-500" />
                                            Manage Session
                                          </button>
                                          <button
                                            onClick={() => {
                                              const newSeats = prompt(`Update Total Seats for "${w.title}":`, w.totalSeats || 500);
                                              if (newSeats !== null && !isNaN(Number(newSeats))) {
                                                setWebinarsList(prev => prev.map(item => item.id === w.id ? { ...item, totalSeats: Number(newSeats) } : item));
                                              }
                                            }}
                                            className="py-2.5 px-3 border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                          >
                                            <Users className="w-3.5 h-3.5 text-slate-600" />
                                            Seats
                                          </button>
                                        </>
                                      )}

                                      {/* Three-dots Menu */}
                                      <div className="relative">
                                        <button
                                          onClick={() => setActiveWebinarMenuId(activeWebinarMenuId === w.id ? null : w.id)}
                                          className="p-2.5 rounded-xl border border-slate-200 hover:border-slate-300 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
                                          title="More actions"
                                        >
                                          <MoreVertical className="w-4 h-4" />
                                        </button>

                                        {activeWebinarMenuId === w.id && (
                                          <div className="absolute right-0 bottom-full mb-2 w-52 bg-white rounded-2xl shadow-xl border border-slate-100 py-1.5 z-30 animate-fadeIn divide-y divide-slate-100">
                                            <div className="py-1">
                                              {/* 1. Go to Live */}
                                              <button
                                                onClick={() => handleGoToLive(w)}
                                                className="w-full text-left px-4 py-2.5 text-xs font-bold text-slate-700 hover:text-orange-600 hover:bg-orange-50/70 flex items-center gap-2.5 transition-colors cursor-pointer group"
                                              >
                                                <Radio className="w-3.5 h-3.5 text-rose-500 group-hover:scale-110 transition-transform" />
                                                <span>Go to Live</span>
                                              </button>

                                              {/* 2. View Registration */}
                                              <button
                                                onClick={() => {
                                                  setViewRegistrationsWebinar(w);
                                                  setActiveWebinarMenuId(null);
                                                }}
                                                className="w-full text-left px-4 py-2.5 text-xs font-bold text-slate-700 hover:text-orange-600 hover:bg-orange-50/70 flex items-center gap-2.5 transition-colors cursor-pointer group"
                                              >
                                                <Users className="w-3.5 h-3.5 text-blue-500 group-hover:scale-110 transition-transform" />
                                                <span>View Registration</span>
                                              </button>

                                              {/* 3. Session Analytics */}
                                              <button
                                                onClick={() => {
                                                  setViewAnalyticsWebinar(w);
                                                  setActiveWebinarMenuId(null);
                                                }}
                                                className="w-full text-left px-4 py-2.5 text-xs font-bold text-slate-700 hover:text-orange-600 hover:bg-orange-50/70 flex items-center gap-2.5 transition-colors cursor-pointer group"
                                              >
                                                <BarChart2 className="w-3.5 h-3.5 text-emerald-500 group-hover:scale-110 transition-transform" />
                                                <span>Session Analytics</span>
                                              </button>

                                              {/* 4. Copy Meeting Links */}
                                              <button
                                                onClick={() => handleCopyMeetingLink(w)}
                                                className="w-full text-left px-4 py-2.5 text-xs font-bold text-slate-700 hover:text-orange-600 hover:bg-orange-50/70 flex items-center gap-2.5 transition-colors cursor-pointer group"
                                              >
                                                <Copy className="w-3.5 h-3.5 text-purple-500 group-hover:scale-110 transition-transform" />
                                                <span>Copy Meeting Links</span>
                                              </button>
                                            </div>

                                            {/* 5. Delete Webinar */}
                                            <div className="pt-1">
                                              <button
                                                onClick={() => {
                                                  handleDeleteWebinar(w.id);
                                                  setActiveWebinarMenuId(null);
                                                }}
                                                className="w-full text-left px-4 py-2.5 text-xs font-bold text-red-600 hover:bg-red-50 flex items-center gap-2.5 transition-colors cursor-pointer group"
                                              >
                                                <Trash2 className="w-3.5 h-3.5 text-red-500 group-hover:scale-110 transition-transform" />
                                                <span>Delete Webinar</span>
                                              </button>
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </motion.div>
                )
              )}

              {/* ════════ Subscription Tab ════════ */}
              {activeTab === 'subscription' && (
                <motion.div
                  key="subscription"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-6 pb-24"
                >
                  {/* Top Header */}
                  <div className="flex items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/90 shadow-sm">
                    <div className="flex items-center gap-3.5">
                      <button
                        onClick={() => setActiveTab('overview')}
                        className="p-2 text-slate-700 hover:text-black rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                        title="Back to Overview"
                      >
                        <ArrowLeft className="w-5 h-5" />
                      </button>
                      <div className="w-10 h-10 rounded-2xl bg-orange-50 border border-orange-100 text-orange-500 flex items-center justify-center font-bold shrink-0">
                        <Award className="w-5 h-5 text-orange-500" />
                      </div>
                      <div>
                        <h2 className="text-xl font-black text-slate-900 tracking-tight">Subscriptions</h2>
                        <p className="text-xs text-slate-400 font-medium">Manage subscription packages, validity and active trainer memberships</p>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        setEditingPlanId(null);
                        setNewSubscription({
                          name: '',
                          description: '',
                          status: 'Active',
                          validityDays: 30,
                          commission: 20.0,
                          courseLimit: 10,
                          webinarLimit: 5,
                          price: 299,
                          ribbonTag: ''
                        });
                        setIsAddSubscriptionOpen(true);
                      }}
                      className="flex items-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white rounded-2xl text-xs font-black shadow-lg shadow-orange-500/25 transition-all cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4 stroke-[3]" />
                      <span>Create Subscription Plan</span>
                    </button>
                  </div>

                  {/* Sub-Tabs: Subscription Plans | Active Memberships */}
                  <div className="flex items-center gap-8 border-b border-slate-200 px-2 pt-1">
                    <button
                      onClick={() => setSubscriptionSubTab('plans')}
                      className={`pb-3 text-sm font-black tracking-tight relative cursor-pointer transition-colors ${
                        subscriptionSubTab === 'plans' ? 'text-orange-600' : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      Subscription Plans
                      {subscriptionSubTab === 'plans' && (
                        <motion.div layoutId="subTabIndicator" className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-500 rounded-full" />
                      )}
                    </button>
                    <button
                      onClick={() => setSubscriptionSubTab('memberships')}
                      className={`pb-3 text-sm font-black tracking-tight relative cursor-pointer transition-colors ${
                        subscriptionSubTab === 'memberships' ? 'text-orange-600' : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      Active Memberships
                      {subscriptionSubTab === 'memberships' && (
                        <motion.div layoutId="subTabIndicator" className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-500 rounded-full" />
                      )}
                    </button>
                  </div>

                  {/* ── SubTab 1: Subscription Plans (Image 1) ── */}
                  {subscriptionSubTab === 'plans' && (
                    <div className="space-y-6">
                      {subscriptionsList.length === 0 ? (
                        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
                          <Award className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                          <p className="text-slate-500 font-bold">No subscription plans found</p>
                          <p className="text-slate-400 text-xs mt-1">Click "Create Subscription Plan" to add your first package.</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                          {subscriptionsList.map(plan => (
                            <div
                              key={plan.id}
                              className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-4 hover:shadow-md transition-shadow relative overflow-hidden"
                            >
                              {/* Top Row: Plan Name + Ribbon Tag + Status */}
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                  <h3 className="text-xl font-black text-slate-900 tracking-tight">{plan.name}</h3>
                                  {plan.ribbonTag && (
                                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-orange-500 text-white shadow-xs">
                                      {plan.ribbonTag}
                                    </span>
                                  )}
                                </div>
                                <span className={`px-3 py-1 rounded-full text-xs font-black ${
                                  (plan.status || '').toLowerCase() === 'active'
                                    ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                                    : 'bg-slate-100 text-slate-500 border border-slate-200'
                                }`}>
                                  {plan.status || 'Active'}
                                </span>
                              </div>

                              {/* 2x2 Configuration Badges */}
                              <div className="bg-slate-50/70 p-3 rounded-2xl border border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-orange-100/70 text-orange-800">
                                  <Clock className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                                  <span>Validity: {plan.validityDays || 10} Days</span>
                                </div>
                                <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-blue-100/70 text-blue-800">
                                  <BookOpen className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                  <span>Course Limit: {plan.courseLimit || 10}</span>
                                </div>
                                <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-purple-100/70 text-purple-800">
                                  <Video className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                                  <span>Webinar Limit: {plan.webinarLimit || 5}</span>
                                </div>
                                <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-100/70 text-emerald-800">
                                  <Percent className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                  <span>% Commission: {plan.commission || 20}%</span>
                                </div>
                              </div>

                              {/* Divider & Bottom Actions */}
                              <div className="border-t border-slate-100 pt-3 flex items-center justify-between">
                                <span className="text-2xl font-black text-orange-600">
                                  ₹{Number(plan.price).toLocaleString()}
                                </span>

                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => handleOpenEditSubscription(plan)}
                                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-black transition-colors cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-orange-500" />
                                    Edit
                                  </button>
                                  <button
                                    onClick={() => handleDeleteSubscription(plan.id)}
                                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-red-200 hover:border-red-300 bg-white hover:bg-red-50 text-red-600 text-xs font-black transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                    Delete
                                  </button>
                                  <div className="relative">
                                    <button
                                      onClick={() => setActivePlanMenuId(activePlanMenuId === plan.id ? null : plan.id)}
                                      className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                                      title="More"
                                    >
                                      <MoreVertical className="w-4 h-4" />
                                    </button>
                                    {activePlanMenuId === plan.id && (
                                      <>
                                        <div
                                          className="fixed inset-0 z-10"
                                          onClick={() => setActivePlanMenuId(null)}
                                        />
                                        <div className="absolute right-0 bottom-full mb-2 w-48 bg-white rounded-2xl shadow-xl border border-slate-100 py-1.5 z-20 divide-y divide-slate-50 animate-fadeIn">
                                          {/* Duplicate Plan */}
                                          <button
                                            onClick={() => handleDuplicatePlan(plan)}
                                            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-orange-600 transition-colors cursor-pointer text-left"
                                          >
                                            <Copy className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                            <span>Duplicate Plan</span>
                                          </button>

                                          {/* Preview Plan */}
                                          <button
                                            onClick={() => {
                                              setPreviewPlan(plan);
                                              setActivePlanMenuId(null);
                                            }}
                                            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-orange-600 transition-colors cursor-pointer text-left"
                                          >
                                            <Eye className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                            <span>Preview Plan</span>
                                          </button>

                                          {/* Disable / Enable Plan */}
                                          <button
                                            onClick={() => {
                                              handleTogglePlanStatus(plan.id, plan.status);
                                              setActivePlanMenuId(null);
                                            }}
                                            className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer text-left ${
                                              (plan.status || '').toLowerCase() === 'active'
                                                ? 'text-amber-600 hover:bg-amber-50'
                                                : 'text-emerald-600 hover:bg-emerald-50'
                                            }`}
                                          >
                                            <Ban className="w-3.5 h-3.5 shrink-0" />
                                            <span>{(plan.status || '').toLowerCase() === 'active' ? 'Disable Plan' : 'Enable Plan'}</span>
                                          </button>
                                        </div>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* ── SubTab 2: Active Memberships (Image 2) ── */}
                  {subscriptionSubTab === 'memberships' && (
                    <div className="space-y-4">
                      {/* Search & Filter Bar */}
                      <div className="flex items-center gap-3">
                        <div className="relative flex-1">
                          <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            placeholder="Search Trainer ..."
                            value={membershipSearch}
                            onChange={(e) => setMembershipSearch(e.target.value)}
                            className="w-full pl-12 pr-4 py-3 bg-white border border-slate-200/90 rounded-2xl text-sm font-medium text-slate-800 placeholder-slate-400 shadow-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all"
                          />
                        </div>

                        {/* Status Filter Dropdown */}
                        <div className="relative">
                          <button
                            onClick={() => setIsMembershipFilterOpen(!isMembershipFilterOpen)}
                            className="flex items-center gap-2 px-5 py-3 bg-white border border-slate-200/90 rounded-2xl text-sm font-bold text-slate-700 shadow-sm hover:border-slate-300 transition-all cursor-pointer"
                          >
                            <span>{membershipStatusFilter}</span>
                            <ChevronDown className="w-4 h-4 text-slate-400" />
                          </button>

                          {isMembershipFilterOpen && (
                            <div className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-xl border border-slate-100 py-1.5 z-30 divide-y divide-slate-50 animate-fadeIn">
                              {['All', 'Active', 'Expired', 'Trial', 'Suspended'].map(st => (
                                <button
                                  key={st}
                                  onClick={() => {
                                    setMembershipStatusFilter(st);
                                    setIsMembershipFilterOpen(false);
                                  }}
                                  className={`w-full text-left px-5 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                                    membershipStatusFilter === st
                                      ? 'bg-slate-100 text-slate-900'
                                      : 'text-slate-600 hover:bg-slate-50'
                                  }`}
                                >
                                  {st}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Memberships List */}
                      {(() => {
                        const sq = membershipSearch.toLowerCase().trim();
                        const filteredMembers = membershipsList.filter(m => {
                          const matchSearch = !sq || 
                            (m.trainerName || '').toLowerCase().includes(sq) || 
                            (m.trainerId || '').toLowerCase().includes(sq) || 
                            (m.planName || '').toLowerCase().includes(sq);
                          if (!matchSearch) return false;
                          if (membershipStatusFilter === 'All') return true;
                          if (membershipStatusFilter === 'Trial') return (m.planName || '').toLowerCase().includes('trial');
                          return (m.status || '').toLowerCase() === membershipStatusFilter.toLowerCase();
                        });

                        if (filteredMembers.length === 0) {
                          return (
                            <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
                              <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                              <p className="text-slate-500 font-bold">No memberships found</p>
                              <p className="text-slate-400 text-xs mt-1">Try resetting search or filters, or gift a membership below.</p>
                            </div>
                          );
                        }

                        return (
                          <div className="space-y-3">
                            {filteredMembers.map(mem => (
                              <div
                                key={mem.id}
                                className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 hover:shadow-md transition-shadow flex items-center justify-between"
                              >
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <h4 className="text-base font-black text-slate-900">{mem.trainerName}</h4>
                                    {mem.trainerId && (
                                      <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-purple-50 text-purple-700 border border-purple-200">
                                        ID: {mem.trainerId}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-500 font-bold">
                                    Plan: {mem.planName} • Status:{' '}
                                    <span className={
                                      mem.status === 'Active'
                                        ? 'text-emerald-600 font-black'
                                        : (mem.status === 'Suspended' ? 'text-red-500 font-black' : 'text-slate-500 font-black')
                                    }>
                                      {mem.status}
                                    </span>
                                  </p>
                                  <p className="text-xs text-slate-400 font-medium">
                                    {mem.daysRemaining} Days Remaining • Expires: {mem.expiresAt}
                                  </p>
                                </div>

                                <div className="relative">
                                  <button
                                    onClick={() => setActiveMemberMenuId(activeMemberMenuId === mem.id ? null : mem.id)}
                                    className="p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-50 cursor-pointer"
                                  >
                                    <MoreVertical className="w-5 h-5" />
                                  </button>

                                  {activeMemberMenuId === mem.id && (
                                    <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-2xl shadow-xl border border-slate-100 py-1.5 z-20 divide-y divide-slate-50">
                                      <button
                                        onClick={() => {
                                          handleToggleMemberStatus(mem.id);
                                          setActiveMemberMenuId(null);
                                        }}
                                        className="w-full text-left px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                      >
                                        {mem.status === 'Active' ? 'Suspend Plan' : 'Activate Plan'}
                                      </button>
                                      <button
                                        onClick={() => {
                                          handleRenewMembership(mem.id);
                                          setActiveMemberMenuId(null);
                                        }}
                                        className="w-full text-left px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                      >
                                        +30 Days Extension
                                      </button>
                                      <button
                                        onClick={() => {
                                          handleDeleteMembership(mem.id);
                                          setActiveMemberMenuId(null);
                                        }}
                                        className="w-full text-left px-4 py-2.5 text-xs font-bold text-red-600 hover:bg-red-50 cursor-pointer"
                                      >
                                        Delete Membership
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      })()}

                      {/* Bottom Floating Gift Membership Button (Image 2) */}
                      <div className="fixed bottom-6 right-6 sm:bottom-8 sm:right-8 z-30">
                        <button
                          onClick={() => setIsGiftMembershipOpen(true)}
                          className="flex items-center gap-2.5 px-6 py-4 bg-[#7c3aed] hover:bg-purple-700 active:scale-95 text-white rounded-2xl text-sm font-black shadow-xl shadow-purple-500/30 transition-all cursor-pointer"
                        >
                          <Gift className="w-5 h-5" />
                          <span>Gift Membership</span>
                        </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {/* ════════ Career Guidance Tab ════════ */}
              {activeTab === 'career_guidance' && (
                <motion.div
                  key="career_guidance"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-6 pb-16"
                >
                  {/* ── View A: Student Career Details (Matches Mobile Screenshot Exactly) ── */}
                  {selectedCareerStudentId ? (() => {
                    const student = careerStudentsList.find(s => s.id === selectedCareerStudentId) || careerStudentsList[0];
                    if (!student) return null;
                    return (
                      <div className="max-w-3xl mx-auto space-y-5 animate-fadeIn">
                        {/* Minimal Back Navigation */}
                        <div className="flex items-center justify-between">
                          <button
                            onClick={() => setSelectedCareerStudentId(null)}
                            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 hover:text-slate-900 font-bold text-xs shadow-xs transition-all cursor-pointer"
                          >
                            <ArrowLeft className="w-4 h-4" />
                            <span>Back to Applications</span>
                          </button>
                        </div>

                        {/* 1. Learner Profile Card (Screenshot 1) */}
                        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-5">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                              <div className="w-14 h-14 rounded-full bg-orange-100 text-orange-600 font-black text-2xl flex items-center justify-center shrink-0 shadow-inner">
                                {student.initial || student.studentName.charAt(0)}
                              </div>
                              <div>
                                <div className="flex items-center gap-2.5 flex-wrap">
                                  <h3 className="text-xl font-black text-slate-900 tracking-tight">{student.studentName}</h3>
                                  <span className={`px-3 py-0.5 rounded-full text-xs font-black ${
                                    student.status === 'Verified'
                                      ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                                      : (student.status === 'Needs Modification'
                                        ? 'bg-rose-50 text-rose-600 border border-rose-100'
                                        : 'bg-amber-50 text-amber-600 border border-amber-100')
                                  }`}>
                                    {student.status || 'Verified'}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-400 font-bold mt-0.5">
                                  Student ID: <span className="font-mono text-slate-600">{student.studentId}</span>
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Contact & Meta rows */}
                          <div className="space-y-3 pt-2 border-t border-slate-100">
                            {/* Email with Send Arrow */}
                            <div className="flex items-center justify-between py-1">
                              <div className="flex items-center gap-3 text-slate-700">
                                <Mail className="w-4 h-4 text-orange-500 shrink-0" />
                                <span className="text-sm font-bold text-orange-600 underline underline-offset-2">
                                  {student.email}
                                </span>
                              </div>
                              <button
                                onClick={() => setIsSendCareerEmailOpen(true)}
                                className="p-1.5 text-orange-500 hover:text-orange-600 hover:bg-orange-50 rounded-xl transition-all cursor-pointer"
                                title="Compose email"
                              >
                                <Send className="w-4 h-4 stroke-[2.5]" />
                              </button>
                            </div>

                            {/* Phone */}
                            <div className="flex items-center gap-3 text-slate-700 py-1">
                              <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                              <span className="text-sm font-bold text-slate-700">{student.phone}</span>
                            </div>

                            {/* Completed Course / Applied Opportunity */}
                            <div className="py-1">
                              <div className="flex items-center gap-3 text-slate-900">
                                <GraduationCap className="w-4 h-4 text-slate-400 shrink-0" />
                                <span className="text-sm font-black text-slate-900">
                                  {student.appliedCompany ? 'Applied Opportunity:' : 'Completed Course:'}{' '}
                                  <span className="text-orange-600">{student.completedCourse?.title}</span>
                                </span>
                              </div>
                              {student.appliedCompany && (
                                <p className="text-xs text-slate-500 font-bold pl-7 mt-0.5">
                                  Target Company: <span className="text-slate-800">{student.appliedCompany}</span> • Role: <span className="text-slate-800">{student.appliedJobTitle}</span>
                                </p>
                              )}
                              {student.qualification && (
                                <p className="text-xs text-slate-500 font-bold pl-7 mt-0.5">
                                  Qualification: <span className="text-slate-800">{student.qualification} {student.percentage ? `(${student.percentage}%)` : ''}</span> • Experience: <span className="text-slate-800">{student.experience || 'Fresher'}</span>
                                </p>
                              )}
                              {!student.appliedCompany && (
                                <p className="text-xs text-slate-400 font-medium pl-7 mt-0.5">
                                  Course ID: <span className="font-mono">{student.completedCourse?.id}</span>
                                </p>
                              )}
                            </div>

                            {/* Submitted Date */}
                            <div className="flex items-center gap-3 text-slate-500 py-1">
                              <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                              <span className="text-xs font-bold text-slate-500">Submitted On: {student.submittedOn}</span>
                            </div>
                          </div>
                        </div>

                        {/* 2. Completed Course Information (Screenshot 1) */}
                        <div className="space-y-3">
                          <h4 className="text-lg font-black text-slate-900 tracking-tight">Completed Course Information</h4>
                          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-4">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-2xl bg-orange-50 border border-orange-100 text-orange-600 flex items-center justify-center font-bold shrink-0">
                                  <GraduationCap className="w-5 h-5 text-orange-600" />
                                </div>
                                <div>
                                  <h5 className="text-lg font-black text-slate-900">{student.completedCourse?.title}</h5>
                                  <p className="text-xs text-slate-400 font-medium">Course ID: {student.completedCourse?.id}</p>
                                </div>
                              </div>
                              <span className="px-3 py-1 rounded-full text-xs font-black bg-emerald-50 text-emerald-600 border border-emerald-100">
                                COMPLETED
                              </span>
                            </div>

                            <div className="flex items-start gap-4 p-4 rounded-2xl bg-slate-50/70 border border-slate-100">
                              <div className="w-16 h-16 rounded-xl bg-orange-100 flex items-center justify-center text-orange-600 text-3xl shrink-0 shadow-inner">
                                📚
                              </div>
                              <div className="space-y-1">
                                <p className="text-xs font-bold text-orange-600">
                                  Category: <span className="text-slate-700">{student.completedCourse?.category}</span>
                                </p>
                                <p className="text-xs font-bold text-slate-600">
                                  Trainer: <span className="text-slate-900">{student.completedCourse?.trainer}</span>
                                </p>
                                <p className="text-xs font-bold text-slate-600">
                                  Duration: <span className="text-slate-900">{student.completedCourse?.duration}</span>
                                </p>
                              </div>
                            </div>

                            {student.completedCourse?.description && (
                              <p className="text-xs text-slate-600 font-medium leading-relaxed bg-white p-3.5 rounded-xl border border-slate-100">
                                {student.completedCourse.description}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* 3. Uploaded Resume & Verification (Screenshot 1 & 2) */}
                        <div className="space-y-3">
                          <h4 className="text-lg font-black text-slate-900 tracking-tight">Uploaded Resume & Verification</h4>
                          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50/80 border border-slate-100">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center font-black text-xs shrink-0">
                                  PDF
                                </div>
                                <div>
                                  <h5 className="text-sm font-black text-slate-900 truncate max-w-[220px]">
                                    {student.resume?.fileName || 'AMITGUPTA.pdf'}
                                  </h5>
                                  <p className="text-xs text-slate-500 font-medium">
                                    Status: <span className={student.resume?.status === 'Verified' ? 'text-emerald-600 font-black' : 'text-amber-600 font-black'}>
                                      {student.resume?.status || 'Verified'}
                                    </span>
                                  </p>
                                </div>
                              </div>
                              <button
                                onClick={() => alert(`Opening ${student.resume?.fileName || 'Resume'} for preview...`)}
                                className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-full border-2 border-orange-500 text-orange-600 hover:bg-orange-50 font-black text-xs transition-colors cursor-pointer"
                              >
                                <Download className="w-4 h-4 text-orange-500" />
                                <span>View Resume</span>
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                              <button
                                onClick={() => handleVerifyCareerResume(student.id)}
                                className="flex items-center justify-center gap-2 py-3.5 px-6 bg-[#22c55e] hover:bg-green-600 active:scale-98 text-white rounded-2xl font-black text-sm shadow-md shadow-green-500/20 transition-all cursor-pointer"
                              >
                                <CheckCircle className="w-5 h-5 stroke-[2.5]" />
                                <span>Verify Resume</span>
                              </button>
                              <button
                                onClick={() => handleRequestCareerModification(student.id)}
                                className="flex items-center justify-center gap-2 py-3.5 px-6 border-2 border-red-500 hover:bg-red-50 active:scale-98 text-red-600 rounded-2xl font-black text-sm transition-all cursor-pointer"
                              >
                                <Pencil className="w-4 h-4 text-red-500 stroke-[2.5]" />
                                <span>Request Modification</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* 4. Career Guidance Updates (Digital Notepad) (Screenshot 2 & 3) */}
                        <div className="space-y-3">
                          <h4 className="text-lg font-black text-slate-900 tracking-tight">Career Guidance Updates (Digital Notepad)</h4>
                          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-4">
                            <div className="bg-slate-50/80 rounded-2xl p-4 border border-slate-200/90 focus-within:bg-white focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                              <textarea
                                rows={4}
                                value={careerNotepadInput}
                                onChange={e => setCareerNotepadInput(e.target.value)}
                                placeholder="Type career update for this student (e.g. Interview scheduled with ABC Technologies for 25 September ..."
                                className="w-full bg-transparent text-sm font-medium text-slate-800 placeholder-slate-400 outline-none resize-none leading-relaxed"
                              />
                            </div>

                            <div className="flex justify-end">
                              <button
                                onClick={() => handleSaveCareerNotepadUpdate(student.id)}
                                className="flex items-center gap-2 px-6 py-3.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-98 text-white rounded-2xl font-black text-sm shadow-lg shadow-orange-500/25 transition-all cursor-pointer"
                              >
                                <Save className="w-4 h-4" />
                                <span>Save Update</span>
                              </button>
                            </div>

                            {/* Saved Career Updates Sub-section */}
                            <div className="pt-3 border-t border-slate-100 space-y-3">
                              <h5 className="text-sm font-black text-slate-900">Saved Career Updates</h5>
                              {(!student.notepadUpdates || student.notepadUpdates.length === 0) ? (
                                <p className="text-xs text-slate-400 font-medium italic">No updates recorded yet.</p>
                              ) : (
                                <div className="space-y-2.5">
                                  {student.notepadUpdates.map(u => (
                                    <div key={u.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                                      <div className="flex items-center justify-between text-xs font-bold">
                                        <span className="text-orange-600 font-black">{u.date}</span>
                                        <span className="text-slate-400">{u.author}</span>
                                      </div>
                                      <p className="text-xs font-bold text-slate-800 pt-0.5">{u.note}</p>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* 5. Email History (Screenshot 3) */}
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className="text-lg font-black text-slate-900 tracking-tight">Email History</h4>
                            <button
                              onClick={() => setIsSendCareerEmailOpen(true)}
                              className="text-xs font-black text-orange-600 hover:text-orange-700 flex items-center gap-1 cursor-pointer"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              <span>+ Compose Email</span>
                            </button>
                          </div>
                          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-3">
                            {(!student.emailHistory || student.emailHistory.length === 0) ? (
                              <p className="text-xs text-slate-400 font-medium italic">No emails sent yet.</p>
                            ) : (
                              student.emailHistory.map(em => (
                                <div key={em.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs font-black text-slate-500">{em.date}</span>
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-600 border border-emerald-100">
                                      {em.status || 'Status: SENT'}
                                    </span>
                                  </div>
                                  <h6 className="text-sm font-black text-slate-900">{em.subject}</h6>
                                  <p className="text-xs text-slate-600 font-medium line-clamp-2 leading-relaxed">
                                    {em.body}
                                  </p>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })() : careerSubTab === 'companies' ? (
                    /* ── View C: Hiring Partner Companies (Admin creates companies & custom credentials) ── */
                    <div className="space-y-6">
                      {/* Header Card */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/90 shadow-sm">
                        <div className="flex items-center gap-3.5">
                          <div className="w-11 h-11 rounded-2xl bg-orange-50 border border-orange-100 text-orange-500 flex items-center justify-center font-bold shrink-0 shadow-inner">
                            <Building2 className="w-5 h-5 text-orange-500" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <h2 className="text-xl font-black text-slate-900 tracking-tight">Hiring Partner Companies</h2>
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-orange-50 text-orange-600 border border-orange-100">
                                Domain Recruiters
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 font-medium mt-0.5">
                              Create Banking, Finance, IT companies & assign custom login Email & Password credentials
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <button
                            onClick={() => setCareerSubTab('students')}
                            className="flex items-center gap-1.5 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-2xl text-xs font-black transition-all cursor-pointer shadow-2xs active:scale-95"
                          >
                            <ArrowLeft className="w-4 h-4 text-slate-500" />
                            <span>Student Applications</span>
                          </button>
                          <button
                            onClick={handleOpenAddCompanyModal}
                            className="flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-95 text-white rounded-2xl text-xs font-black shadow-lg shadow-orange-500/25 transition-all cursor-pointer"
                          >
                            <Plus className="w-4 h-4 stroke-[3]" />
                            <span>+ Add Company</span>
                          </button>
                        </div>
                      </div>

                      {/* Domain Filters */}
                      <div className="flex items-center gap-2 overflow-x-auto pb-1">
                        {['All', 'Banking', 'Finance', 'IT'].map(domain => {
                          const count = domain === 'All'
                            ? companiesList.length
                            : companiesList.filter(c => (c.industry || '').toLowerCase() === domain.toLowerCase()).length;
                          return (
                            <button
                              key={domain}
                              onClick={() => setCompanyFilterIndustry(domain)}
                              className={`px-4 py-2 rounded-2xl text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                                companyFilterIndustry === domain
                                  ? 'bg-orange-500 text-white shadow-md shadow-orange-500/25'
                                  : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
                              }`}
                            >
                              {domain === 'All' ? '🌐 All Domains' : domain === 'Banking' ? '🏦 Banking' : domain === 'Finance' ? '📈 Finance' : '💻 IT & Tech'} ({count})
                            </button>
                          );
                        })}
                      </div>

                      {/* Companies Cards Grid */}
                      {(() => {
                        const q = searchQuery.toLowerCase().trim();
                        const filtered = companiesList.filter(comp => {
                          const matchSearch = !q ||
                            (comp.name || '').toLowerCase().includes(q) ||
                            (comp.industry || '').toLowerCase().includes(q) ||
                            (comp.email || '').toLowerCase().includes(q) ||
                            (comp.contactPerson || '').toLowerCase().includes(q) ||
                            (comp.targetCourse || '').toLowerCase().includes(q);
                          if (!matchSearch) return false;
                          if (companyFilterIndustry === 'All') return true;
                          return (comp.industry || '').toLowerCase() === companyFilterIndustry.toLowerCase();
                        });

                        if (filtered.length === 0) {
                          return (
                            <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
                              <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                              <p className="text-slate-500 font-bold">No companies found in this domain</p>
                              <p className="text-slate-400 text-xs mt-1">Click "Add New Company" to create one with custom credentials.</p>
                              <button
                                onClick={handleOpenAddCompanyModal}
                                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-500 text-white font-bold text-xs"
                              >
                                <Plus className="w-4 h-4" /> Add Company Now
                              </button>
                            </div>
                          );
                        }

                        return (
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                            {filtered.map(company => {
                              const isPwVisible = !!showCompanyPasswordMap[company.id];
                              const isBanking = (company.industry || '').toLowerCase() === 'banking';
                              const isFinance = (company.industry || '').toLowerCase() === 'finance';
                              const isIT = (company.industry || '').toLowerCase() === 'it' || (company.industry || '').toLowerCase().includes('tech');

                              return (
                                <div
                                  key={company.id}
                                  className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-4 hover:shadow-xl hover:border-orange-400 transition-all relative overflow-hidden"
                                >
                                  {/* Top Row: Company Name & Industry Badge */}
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-3.5">
                                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-xl shrink-0 shadow-inner ${
                                        isBanking ? 'bg-emerald-100 text-emerald-700' : isFinance ? 'bg-purple-100 text-purple-700' : isIT ? 'bg-cyan-100 text-cyan-700' : 'bg-orange-100 text-orange-600'
                                      }`}>
                                        {isBanking ? '🏦' : isFinance ? '📈' : isIT ? '💻' : '🏢'}
                                      </div>
                                      <div>
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <h4 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">{company.name}</h4>
                                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                                            isBanking ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                                            isFinance ? 'bg-purple-50 text-purple-700 border border-purple-200' :
                                            isIT ? 'bg-cyan-50 text-cyan-700 border border-cyan-200' :
                                            'bg-slate-100 text-slate-700 border border-slate-200'
                                          }`}>
                                            {company.industry}
                                          </span>
                                        </div>
                                        <p className="text-xs text-slate-400 font-medium mt-0.5">
                                          📍 {company.location || 'India'} • HR: <span className="font-bold text-slate-700">{company.contactPerson || 'HR Manager'}</span>
                                        </p>
                                      </div>
                                    </div>

                                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-600 border border-emerald-100 shrink-0">
                                      ACTIVE
                                    </span>
                                  </div>

                                  {/* Credentials Highlight Box */}
                                  <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-50 to-orange-50/30 border border-slate-200/90 space-y-2.5">
                                    <div className="flex items-center justify-between text-xs font-black text-slate-700">
                                      <span className="flex items-center gap-1.5 text-orange-600">
                                        <Key className="w-3.5 h-3.5 text-orange-500" />
                                        Login Credentials (Company Recruiter)
                                      </span>
                                      <button
                                        onClick={() => handleCopyCompanyCredentials(company)}
                                        className="text-[11px] font-black text-orange-600 hover:text-orange-700 flex items-center gap-1 cursor-pointer bg-white px-2 py-0.5 rounded-lg border border-orange-200 shadow-2xs hover:bg-orange-50"
                                        title="Copy Email & Password to Clipboard"
                                      >
                                        <Copy className="w-3 h-3" />
                                        <span>{companyCopiedId === company.id ? 'Copied!' : 'Copy Both'}</span>
                                      </button>
                                    </div>

                                    {/* Email Row */}
                                    <div className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-slate-100 text-xs">
                                      <div className="flex items-center gap-2 text-slate-500 truncate">
                                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                        <span className="font-semibold text-slate-700 truncate">{company.email}</span>
                                      </div>
                                      <button
                                        onClick={() => {
                                          navigator.clipboard?.writeText(company.email);
                                          alert(`Email copied: ${company.email}`);
                                        }}
                                        className="text-slate-400 hover:text-orange-500 p-1 cursor-pointer"
                                        title="Copy Email"
                                      >
                                        <Copy className="w-3 h-3" />
                                      </button>
                                    </div>

                                    {/* Password Row */}
                                    <div className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-slate-100 text-xs">
                                      <div className="flex items-center gap-2 text-slate-500">
                                        <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                        <span className="font-mono font-bold text-slate-800">
                                          {isPwVisible ? company.password : '••••••••••••'}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <button
                                          onClick={() => setShowCompanyPasswordMap(prev => ({ ...prev, [company.id]: !prev[company.id] }))}
                                          className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                                          title={isPwVisible ? 'Hide Password' : 'Show Password'}
                                        >
                                          <Eye className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          onClick={() => {
                                            navigator.clipboard?.writeText(company.password);
                                            alert(`Password copied for ${company.name}`);
                                          }}
                                          className="text-slate-400 hover:text-orange-500 p-1 cursor-pointer"
                                          title="Copy Password"
                                        >
                                          <Copy className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Qualification Requirement & Matching */}
                                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3 text-xs">
                                    <div className="space-y-0.5">
                                      <span className="text-[10px] uppercase font-black tracking-wider text-slate-400">Target Course</span>
                                      <p className="font-black text-slate-800 flex items-center gap-1.5">
                                        <GraduationCap className="w-3.5 h-3.5 text-orange-500" />
                                        {company.targetCourse || 'banking course'}
                                      </p>
                                    </div>
                                    <div className="text-right">
                                      <span className="text-[10px] uppercase font-black tracking-wider text-slate-400">Candidates Pool</span>
                                      <p className="font-black text-emerald-600">
                                        ✓ 2 Eligible Learners
                                      </p>
                                    </div>
                                  </div>

                                  {/* Footer Actions */}
                                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                                    <button
                                      onClick={() => handleTestLoginAsCompany(company)}
                                      className="flex items-center gap-1.5 px-3.5 py-2 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white rounded-xl text-xs font-black transition-all cursor-pointer shadow-sm shadow-orange-500/20"
                                      title="Open portal logged in as this company"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                      <span>Login as Company</span>
                                    </button>

                                    <div className="flex items-center gap-1">
                                      <button
                                        onClick={() => handleOpenEditCompanyModal(company)}
                                        className="p-2 text-slate-600 hover:text-orange-600 hover:bg-orange-50 rounded-xl transition-all cursor-pointer"
                                        title="Edit Company Details & Password"
                                      >
                                        <Pencil className="w-4 h-4" />
                                      </button>
                                      <button
                                        onClick={() => handleDeleteCompany(company.id, company.name)}
                                        className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all cursor-pointer"
                                        title="Delete Company"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  ) : (
                    /* ── View B: Student Applications List ── */
                    <div className="space-y-6">
                      {/* Top Header with Corner Add Company Button (Website Orange Theme) */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/90 shadow-sm">
                        <div className="flex items-center gap-3.5">
                          <div className="w-12 h-12 rounded-2xl bg-orange-50 border border-orange-100 text-orange-500 flex items-center justify-center font-bold shrink-0 shadow-inner">
                            <GraduationCap className="w-6 h-6 text-orange-500" />
                          </div>
                          <div>
                            <h2 className="text-xl font-black text-slate-900 tracking-tight">Career Guidance & Placement</h2>
                            <p className="text-xs text-slate-400 font-medium mt-0.5">Automatic queue of course-completed learners applying for career assistance</p>
                          </div>
                        </div>

                        {/* Top-Right Corner Action Buttons */}
                        <div className="flex items-center gap-2.5 shrink-0">
                          <button
                            onClick={() => setCareerSubTab('companies')}
                            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition-all border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-2xs hover:border-slate-300 cursor-pointer active:scale-95"
                            title="View registered corporate partner companies"
                          >
                            <Building2 className="w-4 h-4 text-orange-500" />
                            <span>Partner Companies ({companiesList.length})</span>
                          </button>
                          <button
                            onClick={handleOpenAddCompanyModal}
                            className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-95 text-white rounded-2xl font-black text-xs shadow-lg shadow-orange-500/25 transition-all cursor-pointer"
                          >
                            <Plus className="w-4 h-4 stroke-[3]" />
                            <span>+ Add Company</span>
                          </button>
                        </div>
                      </div>

                      {/* Filter Tabs */}
                      <div className="flex items-center gap-2 overflow-x-auto pb-1">
                        {['All', 'Verified', 'Pending', 'Needs Modification'].map(tab => (
                          <button
                            key={tab}
                            onClick={() => setCareerFilterTab(tab)}
                            className={`px-4 py-2 rounded-2xl text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                              careerFilterTab === tab
                                ? 'bg-orange-500 text-white shadow-md shadow-orange-500/25'
                                : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
                            }`}
                          >
                            {tab} Applications ({
                              tab === 'All'
                                ? careerStudentsList.length
                                : (tab === 'Pending'
                                    ? careerStudentsList.filter(s => s.status === 'Pending' || s.status === 'Under Review').length
                                    : careerStudentsList.filter(s => s.status === tab).length)
                            })
                          </button>
                        ))}
                      </div>

                      {/* Applications List */}
                      {(() => {
                        const q = searchQuery.toLowerCase().trim();
                        const filtered = careerStudentsList.filter(s => {
                          const matchSearch = !q ||
                            (s.studentName || '').toLowerCase().includes(q) ||
                            (s.studentId || '').toLowerCase().includes(q) ||
                            (s.email || '').toLowerCase().includes(q) ||
                            (s.appliedCompany || '').toLowerCase().includes(q) ||
                            (s.completedCourse?.title || '').toLowerCase().includes(q);
                          if (!matchSearch) return false;
                          if (careerFilterTab === 'All') return true;
                          if (careerFilterTab === 'Pending') return s.status === 'Pending' || s.status === 'Under Review';
                          return (s.status || '').toLowerCase() === careerFilterTab.toLowerCase();
                        });

                        if (filtered.length === 0) {
                          return (
                            <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
                              <GraduationCap className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                              <p className="text-slate-500 font-bold">No student applications found</p>
                              <p className="text-slate-400 text-xs mt-1">Learners who complete courses or submit job applications will appear here automatically.</p>
                            </div>
                          );
                        }

                        return (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            {filtered.map(student => (
                              <div
                                key={student.id}
                                onClick={() => {
                                  setSelectedCareerStudentId(student.id);
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-4 hover:shadow-xl hover:border-orange-400 transition-all cursor-pointer relative overflow-hidden group"
                              >
                                <div className="flex items-center justify-between gap-3">
                                  <div className="flex items-center gap-3.5">
                                    <div className="w-12 h-12 rounded-full bg-orange-100 text-orange-600 font-black text-xl flex items-center justify-center shrink-0 shadow-inner group-hover:scale-105 transition-transform">
                                      {student.initial || student.studentName.charAt(0)}
                                    </div>
                                    <div>
                                      <h4 className="text-base font-black text-slate-900 group-hover:text-orange-600 transition-colors">{student.studentName}</h4>
                                      <p className="text-xs text-slate-400 font-bold">ID: {student.studentId}</p>
                                    </div>
                                  </div>

                                  <span className={`px-3 py-1 rounded-full text-xs font-black ${
                                    student.status === 'Verified'
                                      ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                                      : (student.status === 'Needs Modification'
                                        ? 'bg-rose-50 text-rose-600 border border-rose-100'
                                        : 'bg-amber-50 text-amber-600 border border-amber-100')
                                  }`}>
                                    {student.status}
                                  </span>
                                </div>

                                {/* Completed Course / Applied Opportunity Box */}
                                <div className="p-3.5 rounded-2xl bg-orange-50/60 border border-orange-100 space-y-1">
                                  <div className="flex items-center justify-between text-xs font-black">
                                    <span className="text-orange-700 flex items-center gap-1.5 truncate max-w-[80%]">
                                      <GraduationCap className="w-4 h-4 text-orange-600 shrink-0" />
                                      <span className="truncate">{student.completedCourse?.title}</span>
                                    </span>
                                    <span className="px-2 py-0.5 rounded-md text-[10px] bg-emerald-100 text-emerald-800 shrink-0">
                                      {student.completedCourse?.status || 'APPLIED'}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-500 font-medium pl-5">
                                    Submitted: {student.submittedOn} • Resume: {student.resume?.fileName}
                                  </p>
                                  {student.appliedCompany && (
                                    <div className="flex items-center gap-2 pl-5 pt-1 text-[11px] text-slate-600 font-bold">
                                      <Building2 className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                                      <span>Company: {student.appliedCompany}</span>
                                      {student.qualification && <span className="text-slate-400">• {student.qualification} {student.percentage ? `(${student.percentage}%)` : ''}</span>}
                                    </div>
                                  )}
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                                  <div className="text-xs font-bold text-slate-500">
                                    {student.email}
                                  </div>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedCareerStudentId(student.id);
                                      window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }}
                                    className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 group-hover:bg-orange-500 hover:bg-orange-600 active:scale-95 text-white rounded-xl text-xs font-black transition-all cursor-pointer shadow-sm"
                                  >
                                    <span>View Career Details</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </motion.div>
              )}

              {/* ════════ Manage Advertisement Tab ════════ */}
              {activeTab === 'advertisements' && (
                <motion.div
                  key="advertisements"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-6"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">Manage Advertisement</h2>
                      <p className="text-sm text-slate-500 mt-0.5">Upload banner advertisements and promotions displayed on the platform</p>
                    </div>
                    <label className={`flex items-center gap-2 px-5 py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-sm font-bold shadow-md shadow-orange-100 transition-all self-start sm:self-auto cursor-pointer ${isUploadingAd ? 'opacity-70 pointer-events-none' : ''}`}>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleQuickAddAdvertisement}
                        disabled={isUploadingAd}
                      />
                      {isUploadingAd ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          Uploading...
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4 stroke-[2.5]" />
                          <span>Add New Banner</span>
                        </>
                      )}
                    </label>
                  </div>

                  {advertisements.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-12 text-center">
                      <Megaphone className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                      <p className="text-slate-500 font-bold">No advertisements added yet.</p>
                      <p className="text-slate-400 text-xs mt-1">Click "Add New Banner" to add your first promotion banner.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {advertisements.map(ad => {
                        const resolvedSrc = resolveAdImageUrl(ad);
                        const isBroken = !resolvedSrc || !!brokenAdIds[ad.id];
                        const isReplacingThis = replacingAdId === ad.id;
                        const statusLabel = ad.status || (ad.isActive === false ? 'inactive' : 'active');

                        return (
                          <div key={ad.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow">
                            <div className="relative aspect-video bg-slate-100 overflow-hidden">
                              {!isBroken ? (
                                <img
                                  src={resolvedSrc}
                                  alt={ad.title || 'Advertisement'}
                                  className="w-full h-full object-cover"
                                  onError={() => setBrokenAdIds(prev => ({ ...prev, [ad.id]: true }))}
                                />
                              ) : (
                                <div className="w-full h-full bg-gradient-to-br from-orange-500 via-amber-500 to-orange-600 flex flex-col items-center justify-center p-4 text-center text-white relative">
                                  <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-xs border border-white/30 flex items-center justify-center mb-2">
                                    <Megaphone className="w-5 h-5 text-white" />
                                  </div>
                                  <p className="text-sm font-black tracking-tight leading-snug">
                                    {ad.title?.trim() || 'Bharatam Promotion Banner'}
                                  </p>
                                  <p className="text-[11px] text-orange-100 font-medium mt-0.5">
                                    Stored image unavailable — upload a new banner
                                  </p>
                                  <label className={`mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-orange-600 hover:bg-orange-50 font-black text-[11px] shadow-sm transition-all cursor-pointer ${isReplacingThis ? 'opacity-70 pointer-events-none' : ''}`}>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={(e) => handleQuickAddAdvertisement(e, ad.id)}
                                      disabled={isReplacingThis}
                                    />
                                    <Upload className="w-3.5 h-3.5" />
                                    <span>{isReplacingThis ? 'Updating...' : 'Upload Banner Image'}</span>
                                  </label>
                                </div>
                              )}
                              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[10px] font-bold bg-white/90 backdrop-blur-sm text-slate-800 shadow-sm uppercase tracking-wider">
                                {statusLabel}
                              </span>
                            </div>
                            <div className="p-4 flex items-center justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <h4 className="font-bold text-slate-900 text-sm truncate">{ad.title?.trim() || 'Advertisement Banner'}</h4>
                                <p className="text-[11px] text-slate-400 mt-0.5">
                                  {ad.createdAt ? (ad.createdAt.seconds ? new Date(ad.createdAt.seconds * 1000).toLocaleDateString() : new Date(ad.createdAt).toLocaleDateString()) : 'Active'}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <label
                                  className={`w-9 h-9 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-600 flex items-center justify-center transition-colors cursor-pointer ${isReplacingThis ? 'opacity-60 pointer-events-none' : ''}`}
                                  title="Replace banner image"
                                >
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => handleQuickAddAdvertisement(e, ad.id)}
                                    disabled={isReplacingThis}
                                  />
                                  <Upload className="w-4 h-4" />
                                </label>
                                <button
                                  onClick={() => handleDeleteAdvertisement(ad.id)}
                                  className="w-9 h-9 rounded-xl bg-red-50 hover:bg-red-100 text-red-500 flex items-center justify-center transition-colors cursor-pointer"
                                  title="Delete advertisement"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </main>

        {/* Full Screen Create Course Overlay */}
        <AnimatePresence>
          {isCreateCourseOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] bg-[#f2f4f8] flex flex-col overflow-hidden"
            >
              {/* ── Header ── */}
              <div className="flex-shrink-0 bg-white border-b border-gray-100 h-16 px-10 flex items-center gap-4 shadow-sm">
                <button
                  onClick={() => setIsCreateCourseOpen(false)}
                  className="w-9 h-9 rounded-xl bg-gray-50 hover:bg-gray-100 flex items-center justify-center transition-colors"
                >
                  <ArrowLeft className="w-5 h-5 text-gray-500" />
                </button>
                <div className="w-px h-5 bg-gray-100" />
                <h1 className="text-lg font-semibold text-gray-900">Create New Course</h1>
                <div className="ml-auto flex items-center gap-2 text-sm text-emerald-600 font-medium bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-100">
                  <ShieldCheck className="w-4 h-4" />
                  Auto-approved on publish
                </div>
              </div>

              {/* ── Body ── */}
              <div className="flex-1 overflow-hidden flex">

                {/* LEFT — Thumbnail + Preview */}
                <div className="w-80 flex-shrink-0 bg-white border-r border-gray-100 flex flex-col p-8 gap-6">
                  <div>
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Course Thumbnail</p>
                    <label className="block cursor-pointer group">
                      <input type="file" className="hidden" accept="image/*" onChange={handleThumbnailUpload} />
                      <div className={`w-full aspect-video rounded-2xl border-2 border-dashed flex flex-col items-center justify-center transition-all overflow-hidden ${newCourseForm.thumbnail
                          ? 'border-transparent'
                          : 'border-gray-200 hover:border-orange-300 bg-gray-50 hover:bg-orange-50/30'
                        }`}>
                        {newCourseForm.thumbnail ? (
                          <div className="relative w-full h-full">
                            <img src={newCourseForm.thumbnail} alt="Thumbnail" className="w-full h-full object-cover rounded-2xl" />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl flex items-center justify-center">
                              <span className="text-white text-sm font-medium">Change Image</span>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center mb-3">
                              <ImageIcon className="w-6 h-6 text-orange-400" />
                            </div>
                            <p className="text-sm font-medium text-gray-500">Click to upload</p>
                            <p className="text-xs text-gray-300 mt-1">JPG, PNG · up to 5MB</p>
                          </>
                        )}
                      </div>
                    </label>
                  </div>

                  {/* Preview card */}
                  <div className="mt-auto">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Preview</p>
                    <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 space-y-2">
                      <p className="text-sm font-semibold text-gray-800 leading-snug line-clamp-2">
                        {newCourseForm.title || <span className="text-gray-300">Course title will appear here</span>}
                      </p>
                      {newCourseForm.category && (
                        <span className="inline-block px-2.5 py-1 bg-orange-100 text-orange-600 text-xs font-medium rounded-lg">
                          {newCourseForm.category}
                        </span>
                      )}
                      <p className="text-sm font-semibold text-gray-700">
                        {newCourseForm.isFree ? (
                          <span className="text-emerald-600">Free</span>
                        ) : newCourseForm.price ? (
                          <span>₹{newCourseForm.price}</span>
                        ) : (
                          <span className="text-gray-300">Price not set</span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                {/* RIGHT — Form */}
                <div className="flex-1 overflow-y-auto">
                  <div className="max-w-2xl mx-auto px-10 py-8 space-y-7">

                    {/* Title */}
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-600">Course Title <span className="text-red-400">*</span></label>
                      <input
                        type="text"
                        placeholder="e.g. Complete Python Bootcamp"
                        value={newCourseForm.title}
                        onChange={e => setNewCourseForm({ ...newCourseForm, title: e.target.value })}
                        className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3.5 text-sm text-gray-900 placeholder:text-gray-300 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all"
                      />
                    </div>

                    {/* Description */}
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-600">Description</label>
                      <textarea
                        placeholder="What will students learn in this course?"
                        rows={4}
                        value={newCourseForm.description}
                        onChange={e => setNewCourseForm({ ...newCourseForm, description: e.target.value })}
                        className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3.5 text-sm text-gray-900 placeholder:text-gray-300 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all resize-none"
                      />
                    </div>

                    {/* Category */}
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-600">Category <span className="text-red-400">*</span></label>
                      <div className="flex flex-wrap gap-2">
                        {(() => {
                          // Merge Firestore categories + course-derived categories
                          const names = new Set();
                          categoriesList.forEach(c => { if (c.name) names.add(c.name.trim()); });
                          coursesList.forEach(c => { const n = (c.subject || c.category || '').trim(); if (n) names.add(n); });
                          const allCats = [...names].sort();
                          return allCats.length > 0 ? allCats : ['Mathematics', 'Language', 'Science', 'Philosophy', 'Arts'];
                        })().map(cat => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setNewCourseForm({ ...newCourseForm, category: cat })}
                            className={`px-4 py-2 rounded-lg text-sm font-medium border transition-all ${newCourseForm.category === cat
                                ? 'bg-orange-500 border-orange-500 text-white shadow-sm'
                                : 'bg-white border-gray-200 text-gray-600 hover:border-orange-300 hover:text-orange-500'
                              }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                      {/* Custom category input */}
                      <input
                        type="text"
                        placeholder="Or type a custom category..."
                        value={!['Mathematics', 'Language', 'Science', 'Philosophy', 'Arts'].includes(newCourseForm.category) && !categoriesList.find(c => c.name === newCourseForm.category) && !coursesList.find(c => (c.subject || c.category) === newCourseForm.category) ? newCourseForm.category : ''}
                        onChange={e => setNewCourseForm({ ...newCourseForm, category: e.target.value })}
                        className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 placeholder:text-gray-300 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all mt-2"
                      />
                    </div>

                    {/* Price */}
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-600">Pricing</label>
                      <div className="flex items-center gap-4">
                        {/* Free toggle */}
                        <button
                          type="button"
                          onClick={() => setNewCourseForm({ ...newCourseForm, isFree: !newCourseForm.isFree })}
                          className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-sm font-medium transition-all ${newCourseForm.isFree
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-white border-gray-200 text-gray-500 hover:border-gray-300'
                            }`}
                        >
                          <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all ${newCourseForm.isFree ? 'border-emerald-500 bg-emerald-500' : 'border-gray-300'
                            }`}>
                            {newCourseForm.isFree && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                          </div>
                          Free Course
                        </button>

                        {/* Price input */}
                        <div className="flex-1 relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-medium text-gray-400">₹</span>
                          <input
                            type="number"
                            placeholder="0"
                            value={newCourseForm.price}
                            onChange={e => setNewCourseForm({ ...newCourseForm, price: e.target.value })}
                            disabled={newCourseForm.isFree}
                            className="w-full bg-white border border-gray-200 rounded-xl pl-8 pr-4 py-3.5 text-sm text-gray-900 placeholder:text-gray-300 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all disabled:bg-gray-50 disabled:text-gray-300 disabled:cursor-not-allowed"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Divider */}
                    <div className="border-t border-gray-100" />

                    {/* Publish */}
                    <div className="flex items-center gap-4 pb-4">
                      <button
                        type="button"
                        onClick={() => setIsCreateCourseOpen(false)}
                        className="px-6 py-3.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-all"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleAdminCreateCourse}
                        className="flex-1 flex items-center justify-center gap-2.5 py-3.5 bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold rounded-xl transition-all active:scale-[0.98] shadow-md shadow-orange-200"
                      >
                        <Upload className="w-4 h-4" />
                        Publish Course
                      </button>
                    </div>

                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Full Screen Upload Content Overlay */}
        <AnimatePresence>
          {isUploadMediaOpen && (
            <motion.div
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 50 }}
              className="fixed inset-0 z-[100] bg-[#f8f9fc] flex flex-col overflow-y-auto"
            >
              {/* Header */}
              <div className="bg-[#f8f9fc] px-6 py-4 flex items-center gap-4 sticky top-0 z-10">
                <button onClick={() => setIsUploadMediaOpen(false)} className="p-2 hover:bg-white rounded-xl transition-colors">
                  <ArrowLeft className="w-6 h-6 text-gray-900" />
                </button>
                <h2 className="text-xl font-black text-gray-900">Upload Content</h2>
              </div>

              <div className="max-w-2xl mx-auto w-full p-6 pb-24 space-y-6">
                {/* Info Box */}
                <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-2xl flex gap-3 items-center justify-center text-center">
                  <CheckCircle className="w-5 h-5 text-emerald-500" />
                  <span className="font-bold text-emerald-700 text-sm">Admin upload - files stay in external storage</span>
                </div>

                {/* Select Course */}
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2 ml-1">Select Course</label>
                  <select
                    value={newMediaForm.courseId}
                    onChange={e => setNewMediaForm({ ...newMediaForm, courseId: e.target.value })}
                    className="w-full bg-white border border-gray-100 rounded-[1.5rem] px-5 py-4 outline-none focus:border-purple-300 font-bold text-gray-900 shadow-sm appearance-none"
                  >
                    <option value="" disabled>Select a course...</option>
                    {coursesList.map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </div>

                {/* Video Title */}
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2 ml-1">Video Title</label>
                  <input
                    type="text"
                    placeholder="e.g. Chapter 1: Introduction"
                    value={newMediaForm.title}
                    onChange={e => setNewMediaForm({ ...newMediaForm, title: e.target.value })}
                    className="w-full bg-white border border-gray-100 rounded-[1.5rem] px-5 py-4 outline-none focus:border-purple-300 font-bold text-gray-900 shadow-sm placeholder:text-gray-400 placeholder:font-medium"
                  />
                </div>

                {/* File Upload Drag Zone */}
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2 ml-1">Upload File</label>
                  <label className={`block w-full border-[3px] border-dashed rounded-[1.5rem] p-8 flex flex-col items-center justify-center cursor-pointer transition-colors ${selectedFile ? 'border-purple-300 bg-purple-50/50' : 'border-gray-200 bg-white hover:border-purple-300 hover:bg-purple-50/30'
                    }`}>
                    <input
                      type="file"
                      className="hidden"
                      accept={newMediaForm.type === 'video' ? 'video/*' : '.pdf,application/pdf'}
                      onChange={e => {
                        const file = e.target.files[0];
                        if (file) {
                          setSelectedFile(file);
                          setNewMediaForm({ ...newMediaForm, url: '' });
                        }
                      }}
                    />
                    {selectedFile ? (
                      <div className="text-center">
                        <div className="w-14 h-14 bg-purple-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                          <Video className="w-7 h-7 text-purple-500" />
                        </div>
                        <p className="font-bold text-purple-700">{selectedFile.name}</p>
                        <p className="text-xs text-gray-400 mt-1">{(selectedFile.size / (1024 * 1024)).toFixed(2)} MB</p>
                        <button
                          onClick={e => { e.preventDefault(); setSelectedFile(null); }}
                          className="mt-3 text-xs font-bold text-red-400 hover:text-red-500"
                        >Remove</button>
                      </div>
                    ) : (
                      <>
                        <div className="w-14 h-14 bg-purple-50 rounded-2xl flex items-center justify-center mb-3">
                          <Upload className="w-7 h-7 text-purple-400" />
                        </div>
                        <p className="font-bold text-gray-700">Click to select a file</p>
                        <p className="text-xs text-gray-400 mt-1">{newMediaForm.type === 'video' ? 'MP4, MOV, MKV' : 'PDF'} · Uploads directly to Bunny.net</p>
                      </>
                    )}
                  </label>
                </div>

                {/* OR Divider */}
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-px bg-gray-100"></div>
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Or paste CDN URL</span>
                  <div className="flex-1 h-px bg-gray-100"></div>
                </div>

                {/* CDN URL Input */}
                <div>
                  <input
                    type="text"
                    placeholder="https://firstprojectnew.b-cdn.net/videos/..."
                    value={newMediaForm.url}
                    disabled={!!selectedFile}
                    onChange={e => setNewMediaForm({ ...newMediaForm, url: e.target.value })}
                    className="w-full bg-white border border-gray-100 rounded-[1.5rem] px-5 py-4 outline-none focus:border-purple-300 font-bold text-gray-900 shadow-sm placeholder:text-gray-400 placeholder:font-medium disabled:opacity-40 disabled:bg-gray-50"
                  />
                </div>

                {/* Duration and Price */}
                <div className="flex gap-4">
                  <div className="flex-1">
                    <label className="block text-sm font-bold text-gray-700 mb-2 ml-1">Duration (min)</label>
                    <input
                      type="text"
                      placeholder="e.g. 25"
                      value={newMediaForm.duration}
                      onChange={e => setNewMediaForm({ ...newMediaForm, duration: e.target.value })}
                      className="w-full bg-white border border-gray-100 rounded-[1.5rem] px-5 py-4 outline-none focus:border-purple-300 font-bold text-gray-900 shadow-sm placeholder:text-gray-400 placeholder:font-medium"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="block text-sm font-bold text-gray-700 mb-2 ml-1">Price (₹)</label>
                    <input
                      type="text"
                      placeholder="e.g. 49"
                      value={newMediaForm.price}
                      onChange={e => setNewMediaForm({ ...newMediaForm, price: e.target.value })}
                      className="w-full bg-white border border-gray-100 rounded-[1.5rem] px-5 py-4 outline-none focus:border-purple-300 font-bold text-gray-900 shadow-sm placeholder:text-gray-400 placeholder:font-medium"
                    />
                  </div>
                </div>

                {/* Module ID */}
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2 ml-1">Module ID</label>
                  <input
                    type="text"
                    placeholder="e.g. mod_001"
                    value={newMediaForm.moduleId}
                    onChange={e => setNewMediaForm({ ...newMediaForm, moduleId: e.target.value })}
                    className="w-full bg-white border border-gray-100 rounded-[1.5rem] px-5 py-4 outline-none focus:border-purple-300 font-bold text-gray-900 shadow-sm placeholder:text-gray-400 placeholder:font-medium"
                  />
                </div>

                {/* Order */}
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2 ml-1">Order (Auto)</label>
                  <input
                    type="text"
                    placeholder="Select a course"
                    value={getNextOrderForSelectedMedia()}
                    readOnly
                    className="w-full bg-gray-50 border border-gray-100 rounded-[1.5rem] px-5 py-4 outline-none font-bold text-gray-500 shadow-sm placeholder:text-gray-400 placeholder:font-medium"
                  />
                </div>

                {/* Content Type */}
                <div className="flex items-center gap-4 py-2">
                  <label className="block text-sm font-bold text-gray-700 ml-1">Content Type:</label>
                  <div className="flex bg-gray-50 p-1.5 rounded-[1rem] shadow-inner border border-gray-100">
                    <button
                      onClick={() => setNewMediaForm({ ...newMediaForm, type: 'video' })}
                      className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${newMediaForm.type === 'video' ? 'bg-orange-100 text-orange-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                      {newMediaForm.type === 'video' && <CheckCircle className="w-4 h-4" />} Video
                    </button>
                    <button
                      onClick={() => setNewMediaForm({ ...newMediaForm, type: 'pdf' })}
                      className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${newMediaForm.type === 'pdf' ? 'bg-white border border-gray-200 text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                      {newMediaForm.type === 'pdf' && <CheckCircle className="w-4 h-4" />} PDF
                    </button>
                  </div>
                </div>

                {/* Upload Progress Bar */}
                {isUploading && (
                  <div className="bg-white rounded-[1.5rem] p-5 border border-purple-100 shadow-sm">
                    <div className="flex justify-between mb-3">
                      <span className="text-sm font-bold text-gray-700">Uploading to Bunny.net...</span>
                      <span className="text-sm font-bold text-purple-600">{uploadProgress}%</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
                      <motion.div
                        className="h-full bg-gradient-to-r from-purple-500 to-orange-400 rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${uploadProgress}%` }}
                        transition={{ duration: 0.3 }}
                      />
                    </div>
                    {uploadProgress === 100 && (
                      <p className="text-xs font-bold text-emerald-500 mt-2 text-center">✅ Upload complete! Saving to database...</p>
                    )}
                  </div>
                )}

                {/* Publish Button */}
                <div className="pt-2">
                  <button
                    onClick={handleAdminUploadMedia}
                    disabled={isUploading}
                    className="w-full bg-gradient-to-r from-orange-500 to-orange-400 text-white font-bold text-lg py-5 rounded-[1.5rem] shadow-lg shadow-orange-200 hover:shadow-xl hover:-translate-y-1 transition-all active:scale-95 flex items-center justify-center gap-3 disabled:opacity-70 disabled:cursor-not-allowed disabled:translate-y-0"
                  >
                    {isUploading ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        {uploadProgress < 100 ? `Uploading ${uploadProgress}%...` : 'Saving...'}
                      </>
                    ) : (
                      <><Upload className="w-5 h-5" /> Publish Content</>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isAddCategoryOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] bg-[#f2f4f8] flex flex-col overflow-hidden"
            >
              {/* Header */}
              <div className="flex-shrink-0 bg-white border-b border-gray-100 px-10 h-16 flex items-center gap-6 shadow-sm">
                <button
                  onClick={() => { setIsAddCategoryOpen(false); setNewCategoryName(''); setNewTagName(''); setCategorySearch(''); setTagSearch(''); }}
                  className="w-9 h-9 rounded-xl bg-gray-50 hover:bg-gray-100 flex items-center justify-center transition-colors"
                >
                  <ArrowLeft className="w-5 h-5 text-gray-600" />
                </button>
                
                {/* Tab Switcher */}
                <div className="flex bg-slate-100 p-1 rounded-xl">
                  <button
                    onClick={() => setCategoryActiveTab('categories')}
                    className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${categoryActiveTab === 'categories' ? 'bg-white text-orange-500 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    Course Categories
                  </button>
                  <button
                    onClick={() => setCategoryActiveTab('tags')}
                    className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${categoryActiveTab === 'tags' ? 'bg-white text-orange-500 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    Course Tags
                  </button>
                </div>

                <span className="ml-auto text-sm font-semibold text-gray-400">
                  {categoryActiveTab === 'categories' ? (
                    (() => {
                      const firestoreNames = new Set(categoriesList.map(c => (c.name || '').trim().toLowerCase()));
                      const courseNames = new Set();
                      coursesList.forEach(c => { const n = (c.subject || c.category || '').trim(); if (n) courseNames.add(n.toLowerCase()); });
                      const total = firestoreNames.size + [...courseNames].filter(n => !firestoreNames.has(n)).length;
                      return `${total} ${total === 1 ? 'category' : 'categories'}`;
                    })()
                  ) : (
                    `${tagsList.length} ${tagsList.length === 1 ? 'tag' : 'tags'}`
                  )}
                </span>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-hidden flex">

                {/* LEFT — Add form */}
                <div className="w-96 flex-shrink-0 bg-white border-r border-gray-100 flex flex-col p-8 gap-6">
                  {categoryActiveTab === 'categories' ? (
                    <>
                      <div>
                        <h2 className="text-base font-bold text-gray-800 mb-1">Add Category</h2>
                        <p className="text-sm text-gray-400">Enter a name to create a new course category.</p>
                      </div>

                      <div className="space-y-3">
                        <input
                          type="text"
                          value={newCategoryName}
                          onChange={e => setNewCategoryName(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' && handleAddCategory()}
                          placeholder="Enter category name"
                          className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-5 py-4 text-base font-medium text-gray-900 placeholder:text-gray-300 outline-none focus:border-orange-400 focus:bg-white transition-all"
                        />
                        <button
                          onClick={handleAddCategory}
                          disabled={!newCategoryName.trim()}
                          className="w-full flex items-center justify-center gap-2 py-4 bg-orange-500 hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-base rounded-2xl transition-all active:scale-[0.98] shadow-md shadow-orange-200"
                        >
                          <Plus className="w-5 h-5" />
                          Add Category
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <h2 className="text-base font-bold text-gray-800 mb-1">Add Tag</h2>
                        <p className="text-sm text-gray-400">Enter a name to create a new course tag.</p>
                      </div>

                      <div className="space-y-3">
                        <input
                          type="text"
                          value={newTagName}
                          onChange={e => setNewTagName(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' && handleAddTag()}
                          placeholder="Enter tag name"
                          className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-5 py-4 text-base font-medium text-gray-900 placeholder:text-gray-300 outline-none focus:border-orange-400 focus:bg-white transition-all"
                        />
                        <button
                          onClick={handleAddTag}
                          disabled={!newTagName.trim()}
                          className="w-full flex items-center justify-center gap-2 py-4 bg-orange-500 hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-base rounded-2xl transition-all active:scale-[0.98] shadow-md shadow-orange-200"
                        >
                          <Plus className="w-5 h-5" />
                          Add Tag
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* RIGHT — Taxonomy list */}
                <div className="flex-1 flex flex-col overflow-hidden">
                  {categoryActiveTab === 'categories' ? (
                    <>
                      {/* Toolbar */}
                      <div className="flex-shrink-0 px-10 py-5 flex items-center justify-between">
                        <h3 className="text-base font-bold text-gray-800">Available Categories</h3>
                        <div className="relative">
                          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300" />
                          <input
                            type="text"
                            placeholder="Search..."
                            value={categorySearch}
                            onChange={e => setCategorySearch(e.target.value)}
                            className="pl-11 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-700 placeholder:text-gray-300 outline-none focus:border-orange-400 transition-all w-52 shadow-sm"
                          />
                        </div>
                      </div>

                      {/* List */}
                      <div className="flex-1 overflow-y-auto px-10 pb-10">
                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                          {(() => {
                            const fromFirestore = categoriesList.map(cat => ({
                              id: cat.id,
                              name: cat.name || '',
                              fromFirestore: true,
                            }));

                            const firestoreNames = new Set(fromFirestore.map(c => c.name.trim().toLowerCase()));

                            const fromCourses = [];
                            const seen = new Set(firestoreNames);
                            coursesList.forEach(course => {
                              const name = (course.subject || course.category || '').trim();
                              if (name && !seen.has(name.toLowerCase())) {
                                seen.add(name.toLowerCase());
                                fromCourses.push({ id: `course-cat-${name}`, name, fromFirestore: false });
                              }
                            });

                            const allCategories = [...fromFirestore, ...fromCourses].sort((a, b) =>
                              a.name.localeCompare(b.name)
                            );

                            const filtered = allCategories.filter(cat =>
                              !categorySearch ||
                              cat.name.toLowerCase().includes(categorySearch.toLowerCase())
                            );

                            if (filtered.length === 0) {
                              return (
                                <div className="py-20 flex flex-col items-center gap-3">
                                  <div className="w-14 h-14 bg-orange-50 rounded-2xl flex items-center justify-center">
                                    <Tags className="w-6 h-6 text-orange-300" />
                                  </div>
                                  <p className="text-base font-semibold text-gray-400">
                                    {categorySearch ? 'No matching categories' : 'No categories yet'}
                                  </p>
                                  <p className="text-sm text-gray-300">
                                    {categorySearch ? 'Try a different search term' : 'Add your first category on the left'}
                                  </p>
                                </div>
                              );
                            }

                            return (
                              <ul className="divide-y divide-gray-50">
                                {filtered.map((cat, idx) => (
                                  <motion.li
                                    key={cat.id}
                                    initial={{ opacity: 0, x: -8 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: idx * 0.03 }}
                                    className="flex items-center gap-4 px-6 py-4 hover:bg-orange-50/40 transition-colors group"
                                  >
                                    <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
                                      <Tags className="w-5 h-5 text-orange-500" />
                                    </div>

                                    <span className="flex-1 text-base font-semibold text-gray-800">
                                      {cat.name}
                                    </span>

                                    {cat.fromFirestore && (
                                      <button
                                        onClick={() => handleDeleteCategory(cat.id)}
                                        className="opacity-0 group-hover:opacity-100 w-8 h-8 rounded-lg bg-red-50 hover:bg-red-100 flex items-center justify-center transition-all"
                                      >
                                        <Trash2 className="w-4 h-4 text-red-400" />
                                      </button>
                                    )}
                                  </motion.li>
                                ))}
                              </ul>
                            );
                          })()}
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* Toolbar */}
                      <div className="flex-shrink-0 px-10 py-5 flex items-center justify-between">
                        <h3 className="text-base font-bold text-gray-800">Available Tags</h3>
                        <div className="relative">
                          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300" />
                          <input
                            type="text"
                            placeholder="Search..."
                            value={tagSearch}
                            onChange={e => setTagSearch(e.target.value)}
                            className="pl-11 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-700 placeholder:text-gray-300 outline-none focus:border-orange-400 transition-all w-52 shadow-sm"
                          />
                        </div>
                      </div>

                      {/* List */}
                      <div className="flex-1 overflow-y-auto px-10 pb-10">
                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                          {(() => {
                            const filtered = tagsList.filter(tag =>
                              !tagSearch ||
                              (tag.name || '').toLowerCase().includes(tagSearch.toLowerCase())
                            );

                            if (filtered.length === 0) {
                              return (
                                <div className="py-20 flex flex-col items-center gap-3">
                                  <div className="w-14 h-14 bg-indigo-50 rounded-2xl flex items-center justify-center">
                                    <Tags className="w-6 h-6 text-indigo-300" />
                                  </div>
                                  <p className="text-base font-semibold text-gray-400">
                                    {tagSearch ? 'No matching tags' : 'No tags yet'}
                                  </p>
                                  <p className="text-sm text-gray-300">
                                    {tagSearch ? 'Try a different search term' : 'Add your first tag on the left'}
                                  </p>
                                </div>
                              );
                            }

                            return (
                              <ul className="divide-y divide-gray-50">
                                {filtered.map((tag, idx) => (
                                  <motion.li
                                    key={tag.id}
                                    initial={{ opacity: 0, x: -8 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: idx * 0.03 }}
                                    className="flex items-center gap-4 px-6 py-4 hover:bg-indigo-50/40 transition-colors group"
                                  >
                                    <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
                                      <Tags className="w-5 h-5 text-indigo-500" />
                                    </div>

                                    <span className="flex-1 text-base font-semibold text-gray-800">
                                      {tag.name}
                                    </span>

                                    <button
                                      onClick={() => handleDeleteTag(tag.id)}
                                      className="opacity-0 group-hover:opacity-100 w-8 h-8 rounded-lg bg-red-50 hover:bg-red-100 flex items-center justify-center transition-all"
                                    >
                                      <Trash2 className="w-4 h-4 text-red-400" />
                                    </button>
                                  </motion.li>
                                ))}
                              </ul>
                            );
                          })()}
                        </div>
                      </div>
                    </>
                  )}
                </div>

              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isPoliciesModalOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] bg-[#f2f4f8] flex flex-col overflow-hidden"
            >
              {/* Header */}
              <div className="flex-shrink-0 bg-white border-b border-gray-100 px-10 h-16 flex items-center justify-between shadow-sm">
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => setIsPoliciesModalOpen(false)}
                    className="w-9 h-9 rounded-xl bg-gray-50 hover:bg-gray-100 flex items-center justify-center transition-colors"
                  >
                    <ArrowLeft className="w-5 h-5 text-gray-600" />
                  </button>
                  <h1 className="text-xl font-bold text-gray-900">Content Policies & Guidelines</h1>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setIsPoliciesModalOpen(false)}
                    className="px-5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-sm rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSavePolicies}
                    disabled={isSavingPolicies}
                    className="px-6 py-2 bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white font-bold text-sm rounded-xl transition-all shadow-md shadow-rose-200 flex items-center gap-2"
                  >
                    {isSavingPolicies ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Saving...
                      </>
                    ) : (
                      'Save Policies'
                    )}
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-10 max-w-4xl mx-auto w-full space-y-8">
                {/* Intro Card */}
                <div className="bg-rose-50/50 border border-rose-100 p-6 rounded-2xl flex gap-4 items-start">
                  <ShieldAlert className="w-6 h-6 text-rose-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold text-rose-900 mb-1">Global Platform Guidelines</h3>
                    <p className="text-xs text-rose-700 font-medium leading-relaxed">
                      Updating these policy definitions will modify the dynamic legal texts presented to trainers during onboarding and students inside course catalogs. Ensure language is clear, descriptive, and complies with educational service policies.
                    </p>
                  </div>
                </div>

                {/* Form fields */}
                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 space-y-6">
                  {/* Terms of Use */}
                  <div className="space-y-2">
                    <label className="block text-sm font-bold text-slate-800">Terms & Conditions of Service</label>
                    <p className="text-xs text-slate-400 font-medium">Standard terms, usage limits, and course distribution conditions.</p>
                    <textarea
                      value={policiesInput.terms}
                      onChange={e => setPoliciesInput({ ...policiesInput, terms: e.target.value })}
                      placeholder="Enter terms and conditions text..."
                      rows={6}
                      className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-4 text-sm font-medium text-slate-800 placeholder:text-slate-300 outline-none focus:border-rose-400 focus:bg-white transition-all resize-y"
                    />
                  </div>

                  {/* Privacy Policy */}
                  <div className="space-y-2">
                    <label className="block text-sm font-bold text-slate-800">Privacy Policy</label>
                    <p className="text-xs text-slate-400 font-medium">User privacy statement, cookies usage, data handling, and telemetry.</p>
                    <textarea
                      value={policiesInput.privacy}
                      onChange={e => setPoliciesInput({ ...policiesInput, privacy: e.target.value })}
                      placeholder="Enter privacy policy text..."
                      rows={6}
                      className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-4 text-sm font-medium text-slate-800 placeholder:text-slate-300 outline-none focus:border-rose-400 focus:bg-white transition-all resize-y"
                    />
                  </div>

                  {/* Trainer Guidelines */}
                  <div className="space-y-2">
                    <label className="block text-sm font-bold text-slate-800">Trainer & Curriculum Guidelines</label>
                    <p className="text-xs text-slate-400 font-medium">Core rules, verification requirements, and code of conduct for content creators.</p>
                    <textarea
                      value={policiesInput.trainerGuidelines}
                      onChange={e => setPoliciesInput({ ...policiesInput, trainerGuidelines: e.target.value })}
                      placeholder="Enter trainer guidelines text..."
                      rows={6}
                      className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-4 text-sm font-medium text-slate-800 placeholder:text-slate-300 outline-none focus:border-rose-400 focus:bg-white transition-all resize-y"
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Approve Payout Modal ── */}
        <AnimatePresence>
          {approvePayoutModal && (
            <motion.div
              key="approve-payout-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
              onClick={(e) => { if (e.target === e.currentTarget) { setApprovePayoutModal(null); setApprovePayoutForm({ payAmount: '', utrId: '', proofFile: null, proofPreview: '', proofUrl: '' }); } }}
            >
              <motion.div
                key="approve-payout-modal"
                initial={{ opacity: 0, scale: 0.95, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 16 }}
                transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden"
              >
                {/* Header */}
                <div className="px-7 pt-7 pb-5">
                  <div className="flex items-center gap-3 mb-1">
                    <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                      <BadgeCheck className="w-5 h-5 text-emerald-600" />
                    </div>
                    <h2 className="text-xl font-black text-slate-900">Approve Payout</h2>
                  </div>
                  <p className="text-sm text-slate-400 mt-1 ml-13 pl-0.5">
                    Enter payment details below before approving the payout for{' '}
                    <span className="font-semibold text-slate-600">{approvePayoutModal.trainerName || 'Trainer'}</span>.
                  </p>
                </div>

                {/* Body */}
                <div className="px-7 pb-6 space-y-5">
                  {/* Pay Amount */}
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Pay Amount (₹)</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-base">₹</span>
                      <input
                        type="number"
                        min="1"
                        value={approvePayoutForm.payAmount}
                        onChange={e => setApprovePayoutForm(f => ({ ...f, payAmount: e.target.value }))}
                        className="w-full pl-8 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-semibold text-slate-900 outline-none focus:border-emerald-400 focus:bg-white transition-all"
                        placeholder="0.00"
                      />
                    </div>
                  </div>

                  {/* UTR / Transaction ID */}
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Transaction / UTR ID</label>
                    <input
                      type="text"
                      value={approvePayoutForm.utrId}
                      onChange={e => setApprovePayoutForm(f => ({ ...f, utrId: e.target.value }))}
                      className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-semibold text-slate-900 outline-none focus:border-emerald-400 focus:bg-white transition-all"
                      placeholder="e.g. UPI Ref / UTR No"
                    />
                  </div>

                  {/* Transaction Screenshot / Proof */}
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Transaction Screenshot / Proof</label>
                    {approvePayoutForm.proofPreview ? (
                      <div className="relative">
                        <img
                          src={approvePayoutForm.proofPreview}
                          alt="Proof"
                          className="w-full h-40 object-cover rounded-2xl border border-slate-200"
                        />
                        <button
                          onClick={() => setApprovePayoutForm(f => ({ ...f, proofFile: null, proofPreview: '', proofUrl: '' }))}
                          className="absolute top-2 right-2 w-7 h-7 bg-white rounded-full shadow flex items-center justify-center text-slate-500 hover:text-red-500 transition-colors"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex flex-col items-center justify-center gap-2 py-8 bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl cursor-pointer hover:border-emerald-400 hover:bg-emerald-50/30 transition-all">
                        <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center">
                          <ImageIcon className="w-5 h-5 text-orange-400" />
                        </div>
                        <span className="text-sm font-bold text-orange-500">Choose Screenshot / Proof</span>
                        <span className="text-xs text-slate-400">PNG, JPG or PDF</span>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          className="hidden"
                          onChange={e => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            setApprovePayoutForm(f => ({
                              ...f,
                              proofFile: file,
                              proofPreview: file.type.startsWith('image/') ? URL.createObjectURL(file) : '',
                            }));
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>

                {/* Footer */}
                <div className="px-7 pb-7 flex items-center gap-3">
                  <button
                    onClick={() => { setApprovePayoutModal(null); setApprovePayoutForm({ payAmount: '', utrId: '', proofFile: null, proofPreview: '', proofUrl: '' }); }}
                    className="flex-1 py-3.5 rounded-2xl border border-slate-200 text-sm font-bold text-slate-500 hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    disabled={isSubmittingApproval || !approvePayoutForm.payAmount || !approvePayoutForm.utrId}
                    onClick={async () => {
                      if (!approvePayoutForm.payAmount || !approvePayoutForm.utrId) {
                        alert('Please fill in Pay Amount and Transaction/UTR ID.');
                        return;
                      }
                      setIsSubmittingApproval(true);
                      try {
                        let proofUrl = '';
                        // Upload proof image to Bunny CDN if provided
                        if (approvePayoutForm.proofFile) {
                          try {
                            const { cdnUrl } = await uploadToBunny(approvePayoutForm.proofFile, 'payout-proofs');
                            proofUrl = cdnUrl || '';
                          } catch (uploadErr) {
                            console.warn('Proof upload failed, proceeding without it:', uploadErr);
                          }
                        }

                        const w = approvePayoutModal;
                        // Update withdrawal request to approved with payment details
                        await updateDoc(doc(db, 'bharatam_withdrawal_requests', w.id), {
                          status: 'approved',
                          approvedAt: serverTimestamp(),
                          approvedBy: user?.fullName || 'Super Admin',
                          paidAmount: Number(approvePayoutForm.payAmount),
                          utrId: approvePayoutForm.utrId.trim(),
                          proofUrl,
                        });

                        // Update trainer_wallet withdrawn balance
                        if (w.trainerId) {
                          try {
                            const walletRef = doc(db, 'trainer_wallets', w.trainerId);
                            const wDoc = await getDoc(walletRef);
                            if (wDoc.exists()) {
                              const currentWithdrawn = Number(wDoc.data().withdrawn || 0);
                              await updateDoc(walletRef, { withdrawn: currentWithdrawn + Number(approvePayoutForm.payAmount), updatedAt: new Date() });
                            }
                          } catch (walletErr) {
                            console.warn('Wallet update failed:', walletErr);
                          }
                        }

                        setApprovePayoutModal(null);
                        setApprovePayoutForm({ payAmount: '', utrId: '', proofFile: null, proofPreview: '', proofUrl: '' });
                      } catch (err) {
                        alert('Failed to approve payout: ' + err.message);
                      } finally {
                        setIsSubmittingApproval(false);
                      }
                    }}
                    className="flex-1 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-black transition-colors shadow-md shadow-emerald-100 flex items-center justify-center gap-2"
                  >
                    {isSubmittingApproval ? (
                      <><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Processing…</>
                    ) : (
                      <><BadgeCheck className="w-4 h-4" /> Proceed</>
                    )}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {selectedInspectUser && (() => {
            const person = selectedInspectUser;
            const isTrainer = (person.role || '').toLowerCase() === 'trainer';
            
            // 1. Calculate specific numbers based on real database records
            const personCourses = coursesList.filter(c => c.trainerId === person.id || c.trainerName === (person.fullName || person.name));
            const personPurchases = purchasesList.filter(p => p.userId === person.id || p.studentEmail === person.email);
            const personWithdrawals = withdrawalsList.filter(w => w.trainerId === person.id);

            // 2. Aggregate figures
            const totalSpent = personPurchases.reduce((s, p) => s + getPurchaseAmount(p), 0);
            
            let trainerRevenue = 0;
            let trainerCommissionCut = 0;
            personCourses.forEach(c => {
              // Find purchases for this course
              const coursePurchases = purchasesList.filter(p => p.courseId === c.id);
              coursePurchases.forEach(p => {
                const amt = getPurchaseAmount(p);
                const comm = typeof p.commission === 'number'
                  ? p.commission
                  : (typeof c.commission === 'number' ? c.commission : globalCommission);
                trainerRevenue += amt;
                trainerCommissionCut += Math.round((amt * comm) / 100);
              });
            });

            return (
              <div className="fixed inset-0 z-[150] overflow-hidden flex justify-end">
                {/* Backdrop overlay */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 0.6 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setSelectedInspectUser(null)}
                  className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
                />

                {/* Sliding panel */}
                <motion.div
                  initial={{ x: '100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '100%' }}
                  transition={{ type: 'spring', damping: 26, stiffness: 220 }}
                  className="relative max-w-xl sm:max-w-2xl w-full h-full bg-[#f8fafc] border-l border-slate-100 shadow-2xl flex flex-col z-10"
                >
                  {/* Header Banner */}
                  <div className="bg-white border-b border-slate-100 p-6 sm:p-7 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-orange-50/50 rounded-full blur-3xl pointer-events-none" />
                    
                    <div className="flex items-start justify-between relative z-10">
                      <div className="flex items-center gap-4.5">
                        <div className={`w-16 h-16 rounded-2xl flex items-center justify-center font-black text-2xl overflow-hidden shadow-sm border ${
                          isTrainer 
                            ? 'bg-gradient-to-br from-orange-500 to-amber-500 border-orange-200 text-white' 
                            : 'bg-gradient-to-br from-blue-500 to-indigo-500 border-blue-200 text-white'
                        }`}>
                          {person.profileUrl
                            ? <img src={person.profileUrl} alt="" className="w-full h-full object-cover" />
                            : (person.fullName || person.name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
                          }
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-xl font-black text-slate-900 tracking-tight">{person.fullName || person.name}</h3>
                            <span className={`inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                              isTrainer 
                                ? 'bg-orange-50 border-orange-100 text-orange-600' 
                                : 'bg-blue-50 border-blue-100 text-blue-600'
                            }`}>
                              {isTrainer ? '🏫 Trainer' : '🎓 Student'}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-slate-400 mt-1 flex items-center gap-1.5">{person.email}</p>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1.5 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-300" /> Joined {getJoinDate(person.createdAt)}
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={() => setSelectedInspectUser(null)}
                        className="p-2 hover:bg-slate-50 border border-slate-100 hover:border-slate-200 rounded-xl transition-all shadow-sm bg-white"
                      >
                        <X className="w-4 h-4 text-slate-400 hover:text-slate-700" />
                      </button>
                    </div>

                    {/* Quick Stats Grid */}
                    <div className="grid grid-cols-3 gap-3.5 mt-6 bg-slate-50/70 border border-slate-100 p-4 rounded-2xl">
                      {isTrainer ? (
                        <>
                          <div className="text-center sm:text-left">
                            <p className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider">Active Courses</p>
                            <p className="text-lg font-black text-slate-900 mt-0.5">{personCourses.length}</p>
                          </div>
                          <div className="text-center sm:text-left border-l border-slate-200/60 pl-3.5">
                            <p className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider">Total Sales</p>
                            <p className="text-lg font-black text-emerald-600 mt-0.5">₹{trainerRevenue.toLocaleString()}</p>
                          </div>
                          <div className="text-center sm:text-left border-l border-slate-200/60 pl-3.5">
                            <p className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider">Platform Cut</p>
                            <p className="text-lg font-black text-rose-500 mt-0.5">₹{trainerCommissionCut.toLocaleString()}</p>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="text-center sm:text-left">
                            <p className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider">Enrolled Courses</p>
                            <p className="text-lg font-black text-slate-900 mt-0.5">{personPurchases.length}</p>
                          </div>
                          <div className="text-center sm:text-left border-l border-slate-200/60 pl-3.5">
                            <p className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider">Total Spent</p>
                            <p className="text-lg font-black text-indigo-600 mt-0.5">₹{totalSpent.toLocaleString()}</p>
                          </div>
                          <div className="text-center sm:text-left border-l border-slate-200/60 pl-3.5">
                            <p className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider">Account Status</p>
                            <span className={`inline-flex items-center gap-1 text-[9px] font-black uppercase mt-1 px-2.5 py-0.5 rounded-md border ${
                              person.isBlocked ? 'bg-red-50 border-red-100 text-red-500' : 'bg-emerald-50 border-emerald-100 text-emerald-600'
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${person.isBlocked ? 'bg-red-400' : 'bg-emerald-400'}`} />
                              {person.isBlocked ? 'Blocked' : 'Active'}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Tabs Selector */}
                  <div className="bg-white px-6 py-3 border-b border-slate-100 flex justify-center sm:justify-start">
                    <div className="flex bg-slate-100/80 p-1 rounded-xl w-full sm:w-auto gap-1">
                      {isTrainer ? (
                        <>
                          <button
                            onClick={() => setInspectActiveTab('courses')}
                            className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold transition-all ${
                              inspectActiveTab === 'courses' 
                                ? 'bg-white text-slate-900 shadow-sm border border-slate-200/40' 
                                : 'text-slate-400 hover:text-slate-700'
                            }`}
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            Courses ({personCourses.length})
                          </button>
                          <button
                            onClick={() => setInspectActiveTab('finance')}
                            className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold transition-all ${
                              inspectActiveTab === 'finance' 
                                ? 'bg-white text-slate-900 shadow-sm border border-slate-200/40' 
                                : 'text-slate-400 hover:text-slate-700'
                            }`}
                          >
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                            Withdrawals ({personWithdrawals.length})
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => setInspectActiveTab('enrollments')}
                            className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold transition-all ${
                              inspectActiveTab === 'enrollments' 
                                ? 'bg-white text-slate-900 shadow-sm border border-slate-200/40' 
                                : 'text-slate-400 hover:text-slate-700'
                            }`}
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            Enrolled ({personPurchases.length})
                          </button>
                          <button
                            onClick={() => setInspectActiveTab('finance')}
                            className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold transition-all ${
                              inspectActiveTab === 'finance' 
                                ? 'bg-white text-slate-900 shadow-sm border border-slate-200/40' 
                                : 'text-slate-400 hover:text-slate-700'
                            }`}
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            Invoices ({personPurchases.length})
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Tab Scroll Content */}
                  <div className="flex-1 overflow-y-auto p-6 space-y-4">
                    {inspectActiveTab === 'courses' && (
                      <div className="space-y-3.5">
                        {personCourses.length === 0 ? (
                          <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center shadow-sm">
                            <span className="text-4xl block mb-2">📚</span>
                            <p className="text-sm font-bold text-slate-400">No courses created yet.</p>
                          </div>
                        ) : (
                          personCourses.map(c => (
                            <div key={c.id} className="bg-white rounded-2xl border border-slate-100 hover:border-slate-200/80 hover:shadow-md transition-all duration-300 p-4 flex items-center justify-between group">
                              <div className="flex items-center gap-3">
                                <div className="w-12 h-12 bg-slate-50 border border-slate-100 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center transition-transform group-hover:scale-105">
                                  {c.thumbnail 
                                    ? <img src={c.thumbnail} alt="" className="w-full h-full object-cover" />
                                    : <span className="text-xl">🎓</span>
                                  }
                                </div>
                                <div>
                                  <h4 className="text-sm font-bold text-slate-800 tracking-tight group-hover:text-orange-500 transition-colors">{c.title}</h4>
                                  <div className="flex items-center gap-2 mt-1.5">
                                    <span className="bg-slate-50 border border-slate-100 text-slate-600 rounded-md px-2 py-0.5 text-[9px] font-black uppercase tracking-wider">
                                      {c.subject || c.category || 'General'}
                                    </span>
                                    <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider border ${
                                      c.status === 'Approved' ? 'bg-emerald-50 border-emerald-100 text-emerald-600' : 'bg-amber-50 border-amber-100 text-amber-600'
                                    }`}>
                                      {c.status || 'Pending'}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className="text-sm font-black text-slate-900">₹{Number(c.price || 0).toLocaleString()}</p>
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-slate-400 mt-1">
                                  Fee: <span className="font-extrabold text-orange-500">{c.commission !== undefined && c.commission !== null ? `${c.commission}%` : `${globalCommission}%`}</span>
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {inspectActiveTab === 'enrollments' && (
                      <div className="space-y-3.5">
                        {personPurchases.length === 0 ? (
                          <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center shadow-sm">
                            <span className="text-4xl block mb-2">📚</span>
                            <p className="text-sm font-bold text-slate-400">Not enrolled in any courses yet.</p>
                          </div>
                        ) : (
                          personPurchases.map(p => {
                            const matchedC = coursesList.find(c => c.id === p.courseId);
                            return (
                              <div key={p.id} className="bg-white rounded-2xl border border-slate-100 hover:border-slate-200/80 hover:shadow-md transition-all duration-300 p-4 flex items-center justify-between group">
                                <div className="flex items-center gap-3">
                                  <div className="w-12 h-12 bg-slate-50 border border-slate-100 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center transition-transform group-hover:scale-105">
                                    {(matchedC && matchedC.thumbnail)
                                      ? <img src={matchedC.thumbnail} alt="" className="w-full h-full object-cover" />
                                      : <span className="text-xl">🎓</span>
                                    }
                                  </div>
                                  <div>
                                    <h4 className="text-sm font-bold text-slate-800 tracking-tight group-hover:text-blue-500 transition-colors">{p.courseTitle || matchedC?.title || 'Course Package'}</h4>
                                    <p className="text-[10px] font-bold text-slate-400 mt-1.5 flex items-center gap-1">
                                      <Clock className="w-3.5 h-3.5 text-slate-300" /> Enrolled {getJoinDate(p.createdAt)}
                                    </p>
                                  </div>
                                </div>
                                <div className="text-right">
                                  <span className="px-2.5 py-1 bg-emerald-50 border border-emerald-100 text-emerald-600 rounded-lg text-[9px] font-black uppercase tracking-wider">
                                    Studying
                                  </span>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}

                    {inspectActiveTab === 'finance' && (
                      <div className="space-y-3.5">
                        {isTrainer ? (
                          // Trainer Payouts
                          personWithdrawals.length === 0 ? (
                            <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center shadow-sm">
                              <span className="text-4xl block mb-2">💸</span>
                              <p className="text-sm font-bold text-slate-400">No withdrawal claims filed yet.</p>
                            </div>
                          ) : (
                            personWithdrawals.map(w => (
                              <div key={w.id} className="bg-white rounded-2xl border border-slate-100 hover:border-slate-200/80 hover:shadow-md transition-all duration-300 p-4 flex items-center justify-between">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <h4 className="text-sm font-bold text-slate-800">Bank Withdrawal</h4>
                                    <span className={`px-2 py-0.5 text-[9px] font-black uppercase tracking-wider rounded-md border ${
                                      w.status === 'approved' 
                                        ? 'bg-emerald-50 border-emerald-100 text-emerald-600' 
                                        : w.status === 'rejected' 
                                          ? 'bg-rose-50 border-rose-100 text-rose-500' 
                                          : 'bg-amber-50 border-amber-100 text-amber-600'
                                    }`}>
                                      {w.status || 'Pending'}
                                    </span>
                                  </div>
                                  <p className="text-[10px] font-bold text-slate-400 mt-1.5 flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-slate-300" /> Filed: {getJoinDate(w.createdAt)} {w.bankAccount && `· A/C ****${String(w.bankAccount).slice(-4)}`}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <p className="text-sm font-black text-slate-900">₹{Number(w.amount || 0).toLocaleString()}</p>
                                </div>
                              </div>
                            ))
                          )
                        ) : (
                          // Student Purchases
                          personPurchases.length === 0 ? (
                            <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center shadow-sm">
                              <span className="text-4xl block mb-2">🧾</span>
                              <p className="text-sm font-bold text-slate-400">No transaction history available.</p>
                            </div>
                          ) : (
                            personPurchases.map(p => (
                              <div key={p.id} className="bg-white rounded-2xl border border-slate-100 hover:border-slate-200/80 hover:shadow-md transition-all duration-300 p-4 flex items-center justify-between group">
                                <div>
                                  <h4 className="text-sm font-bold text-slate-800 tracking-tight group-hover:text-indigo-500 transition-colors">{p.courseTitle || 'Banking Course'}</h4>
                                  <p className="text-[10px] font-bold text-slate-400 mt-1.5 flex items-center gap-1">
                                    Invoice: {getJoinDate(p.createdAt)} · {p.paymentMethod || 'Online Pay'}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <p className="text-sm font-black text-emerald-600">₹{Number(p.amount || p.price || 0).toLocaleString()}</p>
                                </div>
                              </div>
                            ))
                          )
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              </div>
            );
          })()}
        </AnimatePresence>

        {/* Schedule / Create Webinar Multi-Step Modal */}
        <AnimatePresence>
          {isAddWebinarOpen && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm overflow-hidden">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                className="bg-[#f8fafc] rounded-[2.5rem] p-5 sm:p-8 max-w-2xl w-full shadow-2xl border border-white max-h-[90vh] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden flex flex-col"
              >
                <div>
                  {/* Modal Header */}
                  <div className="flex items-center justify-between pb-4 border-b border-slate-200/70">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (webinarStep === 2) setWebinarStep(1);
                          else setIsAddWebinarOpen(false);
                        }}
                        className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer"
                        title="Back"
                      >
                        <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
                      </button>
                      <h3 className="text-xl font-black text-slate-900 tracking-tight">Create Webinar</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsAddWebinarOpen(false)}
                      className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Stepper Indicator */}
                  <div className="pt-4 pb-2">
                    <div className="flex items-center gap-2.5">
                      <span className="px-3 py-1 rounded-full text-xs font-black tracking-wider uppercase bg-orange-100 text-orange-600">
                        STEP {webinarStep} OF 2
                      </span>
                      <span className="text-sm font-black text-slate-900">
                        {webinarStep === 1 ? 'Session & Speaker Info' : 'Schedule & Stream Controls'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-3">
                      <div className="h-1.5 flex-1 rounded-full bg-orange-500 transition-all" />
                      <div className={`h-1.5 flex-1 rounded-full transition-all ${webinarStep === 2 ? 'bg-orange-500' : 'bg-slate-200'}`} />
                    </div>
                  </div>

                  {/* STEP 1: Session & Speaker Info */}
                  {webinarStep === 1 && (
                    <div className="space-y-5 mt-4">
                      {/* Section 1: Webinar Information */}
                      <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm space-y-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-500 flex items-center justify-center font-bold">
                            <Info className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-sm font-black text-slate-900">Webinar Information</h4>
                            <p className="text-xs text-slate-400 font-medium">Provide webinar title, short summary, and classification</p>
                          </div>
                        </div>

                        {/* Title */}
                        <div className="flex items-center gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 focus-within:border-orange-500 focus-within:bg-white transition-all">
                          <Type className="w-4 h-4 text-orange-500 shrink-0" />
                          <input
                            type="text"
                            placeholder="Webinar Title"
                            value={newWebinar.title}
                            onChange={e => setNewWebinar({ ...newWebinar, title: e.target.value })}
                            className="w-full bg-transparent text-sm font-bold text-slate-900 placeholder-slate-400 outline-none"
                          />
                        </div>

                        {/* Subtitle / Short Summary */}
                        <div className="flex items-center gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 focus-within:border-orange-500 focus-within:bg-white transition-all">
                          <AlignLeft className="w-4 h-4 text-orange-500 shrink-0" />
                          <input
                            type="text"
                            placeholder="Subtitle / Short Summary"
                            value={newWebinar.subtitle}
                            onChange={e => setNewWebinar({ ...newWebinar, subtitle: e.target.value })}
                            className="w-full bg-transparent text-sm font-bold text-slate-900 placeholder-slate-400 outline-none"
                          />
                        </div>

                        {/* Full Description */}
                        <div className="flex items-start gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 focus-within:border-orange-500 focus-within:bg-white transition-all">
                          <FileText className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                          <textarea
                            rows={3}
                            placeholder="Full Description"
                            value={newWebinar.description}
                            onChange={e => setNewWebinar({ ...newWebinar, description: e.target.value })}
                            className="w-full bg-transparent text-sm font-semibold text-slate-800 placeholder-slate-400 outline-none resize-none"
                          />
                        </div>
                      </div>

                      {/* Section 2: Speaker Information */}
                      <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm space-y-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-500 flex items-center justify-center font-bold">
                            <UserCheck className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-sm font-black text-slate-900">Speaker Information</h4>
                            <p className="text-xs text-slate-400 font-medium">Speaker name, professional designation, and language</p>
                          </div>
                        </div>

                        {/* Speaker Name */}
                        <div>
                          <label className="text-xs font-bold text-slate-600 block mb-1.5 ml-1">Speaker Name</label>
                          <div className="flex items-center gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 focus-within:border-orange-500 focus-within:bg-white transition-all">
                            <UserCheck className="w-4 h-4 text-orange-500 shrink-0" />
                            <input
                              type="text"
                              placeholder="Speaker Name"
                              value={newWebinar.speakerName}
                              onChange={e => setNewWebinar({ ...newWebinar, speakerName: e.target.value })}
                              className="w-full bg-transparent text-sm font-bold text-slate-900 placeholder-slate-400 outline-none"
                            />
                          </div>
                        </div>

                        {/* Designation */}
                        <div>
                          <label className="text-xs font-bold text-slate-600 block mb-1.5 ml-1">Designation</label>
                          <div className="flex items-center gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 focus-within:border-orange-500 focus-within:bg-white transition-all">
                            <Briefcase className="w-4 h-4 text-orange-500 shrink-0" />
                            <input
                              type="text"
                              placeholder="Designation"
                              value={newWebinar.speakerRole}
                              onChange={e => setNewWebinar({ ...newWebinar, speakerRole: e.target.value })}
                              className="w-full bg-transparent text-sm font-bold text-slate-900 placeholder-slate-400 outline-none"
                            />
                          </div>
                        </div>

                        {/* Language */}
                        <div>
                          <label className="text-xs font-bold text-slate-600 block mb-1.5 ml-1">Language</label>
                          <div className="flex items-center gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 focus-within:border-orange-500 focus-within:bg-white transition-all relative">
                            <Globe className="w-4 h-4 text-orange-500 shrink-0" />
                            <select
                              value={newWebinar.language}
                              onChange={e => setNewWebinar({ ...newWebinar, language: e.target.value })}
                              className="w-full bg-transparent text-sm font-bold text-slate-900 outline-none appearance-none cursor-pointer pr-8"
                            >
                              <option value="English">English</option>
                              <option value="Hindi">Hindi</option>
                              <option value="Hinglish">Hinglish</option>
                              <option value="Tamil">Tamil</option>
                              <option value="Spanish">Spanish</option>
                              <option value="Marathi">Marathi</option>
                            </select>
                            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-4 pointer-events-none" />
                          </div>
                        </div>

                        {/* Difficulty */}
                        <div>
                          <label className="text-xs font-bold text-slate-600 block mb-1.5 ml-1">Difficulty</label>
                          <div className="flex items-center gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 focus-within:border-orange-500 focus-within:bg-white transition-all relative">
                            <BarChart2 className="w-4 h-4 text-orange-500 shrink-0" />
                            <select
                              value={newWebinar.difficulty}
                              onChange={e => setNewWebinar({ ...newWebinar, difficulty: e.target.value })}
                              className="w-full bg-transparent text-sm font-bold text-slate-900 outline-none appearance-none cursor-pointer pr-8"
                            >
                              <option value="Beginner">Beginner</option>
                              <option value="Intermediate">Intermediate</option>
                              <option value="Advanced">Advanced</option>
                            </select>
                            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-4 pointer-events-none" />
                          </div>
                        </div>
                      </div>

                      {/* Section 3: Pricing & Capacity */}
                      <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm space-y-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-500 flex items-center justify-center font-bold">
                            <Tag className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-sm font-black text-slate-900">Pricing & Capacity</h4>
                            <p className="text-xs text-slate-400 font-medium">Configure registration pricing and maximum participant seats</p>
                          </div>
                        </div>

                        {/* Free Webinar Toggle Box */}
                        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 flex items-center justify-between">
                          <div>
                            <h5 className="text-sm font-black text-slate-900">Free Webinar</h5>
                            <p className="text-xs text-slate-400 mt-0.5">Allow students to register and join for free</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setNewWebinar(prev => ({ ...prev, isFree: !prev.isFree }))}
                            className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${newWebinar.isFree ? 'bg-orange-500' : 'bg-slate-300'}`}
                          >
                            <span className={`w-5 h-5 rounded-full bg-white shadow-md block absolute top-0.5 transition-transform ${newWebinar.isFree ? 'right-0.5' : 'left-0.5'}`} />
                          </button>
                        </div>

                        {/* Price Input if Paid */}
                        {!newWebinar.isFree && (
                          <div className="flex items-center gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 focus-within:border-orange-500 focus-within:bg-white transition-all">
                            <span className="text-orange-500 font-black text-base px-1">₹</span>
                            <input
                              type="number"
                              placeholder="Registration Fee (₹)"
                              value={newWebinar.price}
                              onChange={e => setNewWebinar({ ...newWebinar, price: e.target.value })}
                              className="w-full bg-transparent text-sm font-bold text-slate-900 placeholder-slate-400 outline-none"
                            />
                          </div>
                        )}

                        {/* Participant Seat Limit */}
                        <div className="space-y-3 pt-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-black text-slate-900">Participant Seat Limit:</span>
                            <span className="px-3.5 py-1 rounded-full text-xs font-black bg-orange-100 text-orange-600">
                              {newWebinar.totalSeats || 300} Seats
                            </span>
                          </div>
                          <input
                            type="range"
                            min="20"
                            max="2000"
                            step="10"
                            value={newWebinar.totalSeats || 300}
                            onChange={e => setNewWebinar({ ...newWebinar, totalSeats: Number(e.target.value) })}
                            className="w-full accent-orange-500 h-2 bg-slate-200 rounded-lg cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* STEP 2: Schedule & Stream Controls */}
                  {webinarStep === 2 && (
                    <div className="space-y-4 mt-4">
                      {/* Section 1: Date & Time Schedule */}
                      <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm space-y-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-2xl bg-orange-100/80 text-orange-500 flex items-center justify-center font-bold">
                            <Calendar className="w-5 h-5" />
                          </div>
                          <div>
                            <h4 className="text-sm font-black text-slate-900">Date & Time Schedule</h4>
                            <p className="text-xs text-slate-400 font-medium">Set session launch date and time window</p>
                          </div>
                        </div>

                        {/* Webinar Launch Date */}
                        <div>
                          <div
                            onClick={openDatePicker}
                            className="flex items-center justify-between gap-3 bg-slate-50/70 hover:bg-orange-50/50 border border-slate-200/80 hover:border-orange-400 rounded-2xl p-4 transition-all cursor-pointer group"
                            title="Click to open interactive calendar"
                          >
                            <div className="flex items-center gap-3.5 flex-1 min-w-0">
                              <div className="w-11 h-11 rounded-2xl bg-orange-100/70 text-orange-500 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                                <Calendar className="w-5 h-5" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <label className="text-[11px] font-bold text-slate-400 block mb-0.5 cursor-pointer">Webinar Launch Date</label>
                                <span className="text-sm sm:text-base font-black text-slate-900 block truncate">
                                  {newWebinar.launchDate || 'Thursday, 05 November 2026'}
                                </span>
                              </div>
                            </div>
                            <div className="p-1.5 rounded-xl text-slate-400 group-hover:text-orange-500 group-hover:bg-orange-100/60 transition-colors">
                              <Calendar className="w-5 h-5 shrink-0" />
                            </div>
                          </div>
                        </div>

                        {/* Start Time & End Time */}
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <div
                              onClick={() => openClockPicker('startTime')}
                              className="bg-slate-50/70 hover:bg-orange-50/50 border border-slate-200/80 hover:border-orange-400 rounded-2xl p-3 transition-all cursor-pointer group"
                              title="Click to open clock dial"
                            >
                              <label className="text-[11px] font-bold text-slate-400 block mb-1 cursor-pointer">Start Time</label>
                              <div className="flex items-center gap-2">
                                <Clock className="w-4 h-4 text-orange-500 shrink-0 group-hover:scale-110 transition-transform" />
                                <span className="text-sm font-black text-slate-900">
                                  {newWebinar.startTime || '3:43 PM'}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div>
                            <div
                              onClick={() => openClockPicker('endTime')}
                              className="bg-slate-50/70 hover:bg-orange-50/50 border border-slate-200/80 hover:border-orange-400 rounded-2xl p-3 transition-all cursor-pointer group"
                              title="Click to open clock dial"
                            >
                              <label className="text-[11px] font-bold text-slate-400 block mb-1 cursor-pointer">End Time</label>
                              <div className="flex items-center gap-2">
                                <div className="w-4 h-4 rounded-full bg-orange-500 text-white flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                                  <Clock className="w-2.5 h-2.5 text-white stroke-[2.5]" />
                                </div>
                                <span className="text-sm font-black text-slate-900">
                                  {newWebinar.endTime || '5:43 PM'}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Section 2: Streaming Platform & Links */}
                      <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm space-y-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-2xl bg-orange-100/80 text-orange-500 flex items-center justify-center font-bold">
                            <Video className="w-5 h-5" />
                          </div>
                          <div>
                            <h4 className="text-sm font-black text-slate-900">Streaming Platform & Links</h4>
                            <p className="text-xs text-slate-400 font-medium">Select live platform provider, join link, meeting ID, and passcode</p>
                          </div>
                        </div>

                        {/* Platform Provider */}
                        <div>
                          <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-3 focus-within:border-orange-500 focus-within:bg-white transition-all relative">
                            <label className="text-[11px] font-bold text-slate-400 block mb-1">Platform Provider</label>
                            <div className="flex items-center gap-2.5">
                              <Radio className="w-4 h-4 text-orange-500 shrink-0" />
                              <select
                                value={newWebinar.streamService}
                                onChange={e => setNewWebinar({ ...newWebinar, streamService: e.target.value })}
                                className="w-full bg-transparent text-sm font-black text-slate-900 outline-none appearance-none cursor-pointer pr-7"
                              >
                                <option value="In-App Stream (Bunny.net)">In-App Stream (Bunny.net)</option>
                                <option value="Zoom Meeting">Zoom Meeting</option>
                                <option value="Google Meet">Google Meet</option>
                                <option value="YouTube Live">YouTube Live</option>
                              </select>
                              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-4 bottom-3.5 pointer-events-none" />
                            </div>
                          </div>
                        </div>

                        {/* Live Meeting Join URL */}
                        <div>
                          <div className="flex items-center gap-3 bg-slate-50/70 border border-slate-200/80 rounded-2xl p-3.5 focus-within:border-orange-500 focus-within:bg-white transition-all">
                            <Link2 className="w-4 h-4 text-orange-500 shrink-0" />
                            <input
                              type="url"
                              placeholder="Live Meeting Join URL (e.g. https://...)"
                              value={newWebinar.joinUrl}
                              onFocus={(e) => {
                                if (!newWebinar.joinUrl || !newWebinar.joinUrl.trim()) {
                                  const prefix = 'https://';
                                  setNewWebinar(prev => ({ ...prev, joinUrl: prefix }));
                                  setTimeout(() => {
                                    try {
                                      e.target?.setSelectionRange(prefix.length, prefix.length);
                                    } catch (_) {}
                                  }, 0);
                                }
                              }}
                              onClick={(e) => {
                                if (!newWebinar.joinUrl || !newWebinar.joinUrl.trim()) {
                                  const prefix = 'https://';
                                  setNewWebinar(prev => ({ ...prev, joinUrl: prefix }));
                                  setTimeout(() => {
                                    try {
                                      e.target?.setSelectionRange(prefix.length, prefix.length);
                                    } catch (_) {}
                                  }, 0);
                                }
                              }}
                              onChange={e => setNewWebinar({ ...newWebinar, joinUrl: e.target.value })}
                              className="w-full bg-transparent text-sm font-black text-slate-900 placeholder-slate-400 outline-none"
                            />
                          </div>
                        </div>

                        {/* Meeting ID & Passcode */}
                        <div className="grid grid-cols-2 gap-3">
                          <div className="flex items-center gap-2.5 bg-slate-50/70 border border-slate-200/80 rounded-2xl p-3.5 focus-within:border-orange-500 focus-within:bg-white transition-all">
                            <Hash className="w-4 h-4 text-orange-500 shrink-0" />
                            <input
                              type="text"
                              placeholder="Meeting ID"
                              value={newWebinar.meetingId}
                              onChange={e => setNewWebinar({ ...newWebinar, meetingId: e.target.value })}
                              className="w-full bg-transparent text-sm font-black text-slate-900 placeholder-slate-400 outline-none"
                            />
                          </div>

                          <div className="flex items-center gap-2.5 bg-slate-50/70 border border-slate-200/80 rounded-2xl p-3.5 focus-within:border-orange-500 focus-within:bg-white transition-all">
                            <Lock className="w-4 h-4 text-orange-500 shrink-0" />
                            <input
                              type="text"
                              placeholder="Passcode"
                              value={newWebinar.passcode}
                              onChange={e => setNewWebinar({ ...newWebinar, passcode: e.target.value })}
                              className="w-full bg-transparent text-sm font-black text-slate-900 placeholder-slate-400 outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Section 3: Live Room Controls */}
                      <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm space-y-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-2xl bg-orange-100/80 text-orange-500 flex items-center justify-center font-bold">
                            <SlidersHorizontal className="w-5 h-5" />
                          </div>
                          <div>
                            <h4 className="text-sm font-black text-slate-900">Live Room Controls</h4>
                            <p className="text-xs text-slate-400 font-medium">Manage recording and seat confirmation settings</p>
                          </div>
                        </div>

                        {/* Enable Cloud Recording Toggle */}
                        <div className="flex items-center justify-between py-2 border-b border-slate-100">
                          <span className="text-sm font-black text-slate-900">Enable Cloud Recording</span>
                          <button
                            type="button"
                            onClick={() => setNewWebinar(prev => ({ ...prev, enableRecording: !prev.enableRecording }))}
                            className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${newWebinar.enableRecording ? 'bg-orange-500' : 'bg-slate-300'}`}
                          >
                            <span className={`w-5 h-5 rounded-full bg-white shadow-md block absolute top-0.5 transition-transform ${newWebinar.enableRecording ? 'right-0.5' : 'left-0.5'}`} />
                          </button>
                        </div>

                        {/* Automatic Seat Confirmation Toggle */}
                        <div className="flex items-center justify-between py-2">
                          <span className="text-sm font-black text-slate-900">Automatic Seat Confirmation</span>
                          <button
                            type="button"
                            onClick={() => setNewWebinar(prev => ({ ...prev, autoSeatConfirm: !prev.autoSeatConfirm }))}
                            className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${newWebinar.autoSeatConfirm ? 'bg-orange-500' : 'bg-slate-300'}`}
                          >
                            <span className={`w-5 h-5 rounded-full bg-white shadow-md block absolute top-0.5 transition-transform ${newWebinar.autoSeatConfirm ? 'right-0.5' : 'left-0.5'}`} />
                          </button>
                        </div>
                      </div>

                      {/* Section 4: Summary Card */}
                      <div className="bg-orange-50/60 border border-orange-200/70 rounded-3xl p-4 sm:p-5 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-orange-500 text-white shadow-sm">
                            {newWebinar.language || 'ENGLISH'}
                          </span>
                          <span className="text-xs font-black uppercase tracking-wider text-emerald-600">
                            {newWebinar.isFree ? 'FREE WEBINAR' : `₹${newWebinar.price} WEBINAR`}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-slate-600">
                          Speaker: {newWebinar.speakerName || 'Admin Host'} ({newWebinar.speakerRole || 'Lead Instructor'})
                        </p>
                      </div>

                      {/* Action Buttons directly below Free Webinar Section (Matching Reference) */}
                      <div className="grid grid-cols-2 gap-3 pt-2">
                        <button
                          type="button"
                          onClick={handleSaveDraft}
                          className="w-full py-3.5 px-4 rounded-full border-2 border-slate-900 bg-white hover:bg-slate-50 active:scale-95 text-orange-600 font-black text-sm flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
                        >
                          <FileText className="w-4 h-4 text-orange-500" />
                          <span>Save Draft</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleAddWebinar(e, false)}
                          className="w-full py-3.5 px-4 rounded-full bg-gradient-to-r from-orange-500 to-orange-400 hover:from-orange-600 hover:to-orange-500 active:scale-95 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 transition-all cursor-pointer"
                        >
                          <Rocket className="w-4 h-4 stroke-[2.5]" />
                          <span>Publish Webinar</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Bottom Action Bar */}
                  <div className="flex items-center justify-between gap-3 pt-3.5 border-t border-slate-200/80 bg-[#f8fafc] -mx-5 sm:-mx-8 px-5 sm:px-8 py-3 rounded-b-[2.5rem] mt-3">
                    {webinarStep === 1 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setIsAddWebinarOpen(false)}
                          className="text-red-500 hover:text-red-600 font-bold text-sm px-3 py-2 cursor-pointer transition-colors"
                        >
                          ✕ Cancel
                        </button>

                        <div className="flex items-center gap-2 sm:gap-3">
                          <button
                            type="button"
                            onClick={(e) => handleAddWebinar(e, true)}
                            className="border-2 border-orange-400 bg-white hover:bg-orange-50 active:scale-95 text-orange-600 rounded-2xl px-4 sm:px-5 py-3 text-xs sm:text-sm font-black flex items-center gap-2 transition-all cursor-pointer shadow-sm"
                            title="Publish immediately with current values"
                          >
                            <Zap className="w-4 h-4 fill-orange-500" />
                            Quick Publish
                          </button>

                          <button
                            type="button"
                            onClick={() => setWebinarStep(2)}
                            className="bg-orange-500 hover:bg-orange-600 active:scale-95 text-white rounded-2xl px-5 sm:px-6 py-3 text-xs sm:text-sm font-black flex items-center gap-2 shadow-lg shadow-orange-500/25 transition-all cursor-pointer"
                          >
                            Next Step
                            <ArrowRight className="w-4 h-4 stroke-[3]" />
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setWebinarStep(1)}
                          className="border-2 border-slate-300 hover:border-slate-400 bg-white active:scale-95 text-slate-800 rounded-full px-6 py-3 text-xs sm:text-sm font-black flex items-center gap-2 transition-all cursor-pointer shadow-sm"
                        >
                          <ArrowLeft className="w-4 h-4 stroke-[3]" />
                          Previous
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleAddWebinar(e, false)}
                          className="bg-gradient-to-r from-orange-500 to-orange-400 hover:from-orange-600 hover:to-orange-500 active:scale-95 text-white rounded-full px-6 sm:px-7 py-3 text-xs sm:text-sm font-black flex items-center gap-2 shadow-lg shadow-orange-500/25 transition-all cursor-pointer"
                        >
                          <Rocket className="w-4 h-4 stroke-[2.5]" />
                          Publish Webinar
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Interactive Calendar Modal for Launch Date */}
        <AnimatePresence>
          {isDatePickerOpen && (
            <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                className="bg-white rounded-3xl p-5 sm:p-6 max-w-sm w-full shadow-2xl border border-slate-100 space-y-4"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-500 flex items-center justify-center font-bold">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <h4 className="text-sm font-black text-slate-900">Select Webinar Date</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsDatePickerOpen(false)}
                    className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Month & Year Navigation */}
                <div className="flex items-center justify-between px-2">
                  <button
                    type="button"
                    onClick={() => setCalendarViewDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
                    className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 active:scale-95 transition-all cursor-pointer"
                    title="Previous Month"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  <span className="text-sm font-black text-slate-900">
                    {calendarViewDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
                  </span>

                  <button
                    type="button"
                    onClick={() => setCalendarViewDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
                    className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 active:scale-95 transition-all cursor-pointer"
                    title="Next Month"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Weekday labels */}
                <div className="grid grid-cols-7 gap-1 text-center">
                  {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(day => (
                    <span key={day} className="text-xs font-bold text-slate-400 py-1">{day}</span>
                  ))}
                </div>

                {/* Days Grid */}
                {(() => {
                  const year = calendarViewDate.getFullYear();
                  const month = calendarViewDate.getMonth();
                  const firstDayIndex = new Date(year, month, 1).getDay();
                  const totalDays = new Date(year, month + 1, 0).getDate();

                  const days = [];
                  for (let i = 0; i < firstDayIndex; i++) {
                    days.push(<div key={`blank-${i}`} className="w-8 h-8" />);
                  }

                  for (let d = 1; d <= totalDays; d++) {
                    const thisDate = new Date(year, month, d);
                    const dateStr = formatWebinarDate(thisDate);
                    const isSelected = newWebinar.launchDate === dateStr;
                    const isToday = new Date().toDateString() === thisDate.toDateString();

                    days.push(
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setNewWebinar(prev => ({
                            ...prev,
                            launchDate: dateStr,
                            dateStr: dateStr
                          }));
                          setIsDatePickerOpen(false);
                        }}
                        className={`w-8 h-8 mx-auto rounded-full text-xs font-bold flex items-center justify-center transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-orange-500 text-white font-black shadow-md scale-105'
                            : isToday
                              ? 'border border-orange-400 text-orange-600 hover:bg-orange-50'
                              : 'text-slate-700 hover:bg-orange-50 hover:text-orange-600'
                        }`}
                      >
                        {d}
                      </button>
                    );
                  }

                  return <div className="grid grid-cols-7 gap-1 text-center">{days}</div>;
                })()}

                {/* Footer Actions */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      const todayStr = formatWebinarDate(new Date());
                      setNewWebinar(prev => ({ ...prev, launchDate: todayStr, dateStr: todayStr }));
                      setIsDatePickerOpen(false);
                    }}
                    className="text-xs font-bold text-orange-600 hover:underline cursor-pointer"
                  >
                    Select Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsDatePickerOpen(false)}
                    className="px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Interactive Circular Clock Dial Modal for Time Selection */}
        <AnimatePresence>
          {isClockOpen && (
            <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                className="bg-white rounded-3xl p-5 sm:p-6 max-w-sm w-full shadow-2xl border border-slate-100 space-y-4 text-center"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-500 flex items-center justify-center font-bold">
                      <Clock className="w-4 h-4" />
                    </div>
                    <h4 className="text-sm font-black text-slate-900">
                      Set {clockTarget === 'startTime' ? 'Start Time' : 'End Time'}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsClockOpen(false)}
                    className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Digital Display & AM/PM Switch */}
                <div className="flex items-center justify-center gap-3 bg-orange-50/70 border border-orange-200/80 rounded-2xl p-3">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setClockMode('hour')}
                      className={`text-2xl sm:text-3xl font-black px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                        clockMode === 'hour'
                          ? 'bg-orange-500 text-white shadow-sm'
                          : 'text-slate-800 hover:bg-orange-100'
                      }`}
                    >
                      {String(clockHour).padStart(2, '0')}
                    </button>
                    <span className="text-2xl font-black text-orange-500">:</span>
                    <button
                      type="button"
                      onClick={() => setClockMode('minute')}
                      className={`text-2xl sm:text-3xl font-black px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                        clockMode === 'minute'
                          ? 'bg-orange-500 text-white shadow-sm'
                          : 'text-slate-800 hover:bg-orange-100'
                      }`}
                    >
                      {String(clockMinute).padStart(2, '0')}
                    </button>
                  </div>

                  <div className="flex flex-col gap-1 border-l border-orange-200/70 pl-3">
                    <button
                      type="button"
                      onClick={() => setClockPeriod('AM')}
                      className={`px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                        clockPeriod === 'AM'
                          ? 'bg-orange-500 text-white shadow-sm'
                          : 'bg-white text-slate-600 hover:bg-orange-100'
                      }`}
                    >
                      AM
                    </button>
                    <button
                      type="button"
                      onClick={() => setClockPeriod('PM')}
                      className={`px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                        clockPeriod === 'PM'
                          ? 'bg-orange-500 text-white shadow-sm'
                          : 'bg-white text-slate-600 hover:bg-orange-100'
                      }`}
                    >
                      PM
                    </button>
                  </div>
                </div>

                <p className="text-xs font-bold text-slate-400">
                  {clockMode === 'hour' ? 'Tap an hour on the clock dial' : 'Tap a minute or adjust below'}
                </p>

                {/* Circular Clock Face (Dial) */}
                <div className="relative w-56 h-56 mx-auto rounded-full bg-slate-100/90 border border-slate-200 shadow-inner flex items-center justify-center select-none">
                  {/* Center Dot */}
                  <div className="w-3 h-3 rounded-full bg-orange-500 z-20 shadow-sm" />

                  {/* Rotating Clock Hand */}
                  {clockMode === 'hour' ? (
                    <div
                      className="absolute top-1/2 left-1/2 w-0.5 bg-orange-500 pointer-events-none transition-transform duration-200 z-10"
                      style={{
                        height: '75px',
                        transform: `translate(-50%, -100%) rotate(${clockHour * 30}deg)`,
                        transformOrigin: '50% 100%'
                      }}
                    >
                      <div className="w-7 h-7 rounded-full bg-orange-500 -top-3.5 -left-3.25 absolute flex items-center justify-center text-white font-black text-xs shadow-md">
                        {clockHour}
                      </div>
                    </div>
                  ) : (
                    <div
                      className="absolute top-1/2 left-1/2 w-0.5 bg-orange-500 pointer-events-none transition-transform duration-200 z-10"
                      style={{
                        height: '75px',
                        transform: `translate(-50%, -100%) rotate(${clockMinute * 6}deg)`,
                        transformOrigin: '50% 100%'
                      }}
                    >
                      <div className="w-7 h-7 rounded-full bg-orange-500 -top-3.5 -left-3.25 absolute flex items-center justify-center text-white font-black text-[10px] shadow-md">
                        {String(clockMinute).padStart(2, '0')}
                      </div>
                    </div>
                  )}

                  {/* Dial Numbers */}
                  {clockMode === 'hour'
                    ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(h => {
                        const angle = (h * 30 - 90) * (Math.PI / 180);
                        const x = 112 + 80 * Math.cos(angle);
                        const y = 112 + 80 * Math.sin(angle);
                        const isSelected = clockHour === h;
                        return (
                          <button
                            key={h}
                            type="button"
                            onClick={() => {
                              setClockHour(h);
                              setTimeout(() => setClockMode('minute'), 250);
                            }}
                            style={{ left: `${x}px`, top: `${y}px` }}
                            className={`absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-xs font-black transition-all cursor-pointer z-20 ${
                              isSelected
                                ? 'bg-orange-500 text-white shadow-md scale-105'
                                : 'text-slate-700 hover:bg-orange-100 hover:text-orange-600'
                            }`}
                          >
                            {h}
                          </button>
                        );
                      })
                    : [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map(m => {
                        const angle = (m * 6 - 90) * (Math.PI / 180);
                        const x = 112 + 80 * Math.cos(angle);
                        const y = 112 + 80 * Math.sin(angle);
                        const isSelected = Math.abs(clockMinute - m) < 3;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setClockMinute(m)}
                            style={{ left: `${x}px`, top: `${y}px` }}
                            className={`absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-black transition-all cursor-pointer z-20 ${
                              isSelected
                                ? 'bg-orange-500 text-white shadow-md scale-105'
                                : 'text-slate-700 hover:bg-orange-100 hover:text-orange-600'
                            }`}
                          >
                            {String(m).padStart(2, '0')}
                          </button>
                        );
                      })}
                </div>

                {/* Minute Fine Tuning */}
                {clockMode === 'minute' && (
                  <div className="flex items-center justify-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setClockMinute(m => (m > 0 ? m - 1 : 59))}
                      className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-sm flex items-center justify-center cursor-pointer"
                    >
                      -
                    </button>
                    <input
                      type="range"
                      min="0"
                      max="59"
                      value={clockMinute}
                      onChange={e => setClockMinute(Number(e.target.value))}
                      className="w-36 accent-orange-500 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => setClockMinute(m => (m < 59 ? m + 1 : 0))}
                      className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-sm flex items-center justify-center cursor-pointer"
                    >
                      +
                    </button>
                    <span className="text-xs font-black text-slate-700 w-8">{String(clockMinute).padStart(2, '0')}m</span>
                  </div>
                )}

                {/* Modal Action Buttons */}
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsClockOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={applyClockTime}
                    className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-black shadow-md shadow-orange-500/25 cursor-pointer"
                  >
                    Set Time
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* View Registrations Modal */}
        <AnimatePresence>
          {viewRegistrationsWebinar && (
            <div className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                className="bg-white rounded-3xl p-6 sm:p-7 max-w-xl w-full shadow-2xl border border-slate-100 max-h-[85vh] flex flex-col"
              >
                {/* Header */}
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-500 flex items-center justify-center font-bold">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-slate-900 leading-tight">Webinar Registrations</h3>
                      <p className="text-xs text-slate-400 font-medium truncate max-w-xs sm:max-w-md">
                        {viewRegistrationsWebinar.title}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setViewRegistrationsWebinar(null)}
                    className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Summary badges */}
                <div className="grid grid-cols-3 gap-3 my-4">
                  <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3 text-center">
                    <span className="text-xs font-bold text-slate-400 block">Enrolled</span>
                    <span className="text-lg font-black text-slate-900">
                      {viewRegistrationsWebinar.enrolledSeats ?? 0} Seats
                    </span>
                  </div>
                  <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3 text-center">
                    <span className="text-xs font-bold text-slate-400 block">Total Capacity</span>
                    <span className="text-lg font-black text-slate-900">
                      {viewRegistrationsWebinar.totalSeats || 500}
                    </span>
                  </div>
                  <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3 text-center">
                    <span className="text-xs font-bold text-slate-400 block">Access</span>
                    <span className="text-lg font-black text-emerald-600">
                      {viewRegistrationsWebinar.isFree ? 'Free' : `₹${viewRegistrationsWebinar.price}`}
                    </span>
                  </div>
                </div>

                {/* Registrations list */}
                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2">Registered Attendees</h4>
                  {(() => {
                    const attendees = webinarAttendees(viewRegistrationsWebinar);
                    if (!attendees.length) return <p className="text-sm text-slate-500">No attendee details available.</p>;

                    return attendees.map((att, idx) => (
                      <div key={att.id || idx} className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50/70 border border-slate-100 hover:border-slate-200 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 font-black text-xs flex items-center justify-center">
                            {(att.fullName || att.name || 'User').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900">{att.fullName || att.name || 'Enrolled Student'}</p>
                            <p className="text-[11px] font-medium text-slate-400">{att.email || ''}</p>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-700">
                          {att.status || 'Registered'}
                        </span>
                      </div>
                    ));
                  })()}
                </div>

                {/* Footer */}
                <div className="pt-4 border-t border-slate-100 mt-4 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-400">
                    Session: {viewRegistrationsWebinar.dateStr || viewRegistrationsWebinar.launchDate}
                  </span>
                  <button
                    onClick={() => setViewRegistrationsWebinar(null)}
                    className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Session Analytics Modal */}
        <AnimatePresence>
          {viewAnalyticsWebinar && (
            <div className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                className="bg-white rounded-3xl p-6 sm:p-7 max-w-lg w-full shadow-2xl border border-slate-100 space-y-4"
              >
                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-500 flex items-center justify-center font-bold">
                      <BarChart2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-slate-900 leading-tight">Session Analytics</h3>
                      <p className="text-xs text-slate-400 font-medium truncate max-w-xs sm:max-w-sm">
                        {viewAnalyticsWebinar.title}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setViewAnalyticsWebinar(null)}
                    className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* 4 Analytics KPI Cards */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-orange-50/60 border border-orange-100 rounded-2xl p-4">
                    <span className="text-[11px] font-bold text-orange-600 uppercase tracking-wider block">Peak Attendance</span>
                    <span className="text-2xl font-black text-slate-900 block mt-1">
                      {viewAnalyticsWebinar.peakAttendance ?? '—'}
                    </span>
                    <span className="text-[10px] font-medium text-slate-500 mt-0.5 block">Live concurrent learners</span>
                  </div>

                  <div className="bg-emerald-50/60 border border-emerald-100 rounded-2xl p-4">
                    <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider block">Completion Rate</span>
                    <span className="text-2xl font-black text-slate-900 block mt-1">
                      {viewAnalyticsWebinar.completionRate != null ? viewAnalyticsWebinar.completionRate + '%' : '—'}
                    </span>
                    <span className="text-[10px] font-medium text-slate-500 mt-0.5 block">Attended &gt;75% session</span>
                  </div>

                  <div className="bg-blue-50/60 border border-blue-100 rounded-2xl p-4">
                    <span className="text-[11px] font-bold text-blue-600 uppercase tracking-wider block">Duration</span>
                    <span className="text-2xl font-black text-slate-900 block mt-1 truncate">
                      {viewAnalyticsWebinar.duration || '2.0 Hours'}
                    </span>
                    <span className="text-[10px] font-medium text-slate-500 mt-0.5 block">Session time window</span>
                  </div>

                  <div className="bg-purple-50/60 border border-purple-100 rounded-2xl p-4">
                    <span className="text-[11px] font-bold text-purple-600 uppercase tracking-wider block">Cloud Recording</span>
                    <span className="text-2xl font-black text-slate-900 block mt-1">
                      {viewAnalyticsWebinar.enableRecording !== false ? 'Active' : 'Off'}
                    </span>
                    <span className="text-[10px] font-medium text-slate-500 mt-0.5 block">Auto-backed to Bunny</span>
                  </div>
                </div>

                {/* Details box */}
                <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="font-bold text-slate-400">Speaker:</span>
                    <span className="font-black text-slate-900">{viewAnalyticsWebinar.speakerName || 'Admin Host'} ({viewAnalyticsWebinar.speakerRole || 'Lead Instructor'})</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-bold text-slate-400">Provider:</span>
                    <span className="font-black text-slate-900">{viewAnalyticsWebinar.streamService || 'In-App Stream'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-bold text-slate-400">Total Enrolled:</span>
                    <span className="font-black text-slate-900">{viewAnalyticsWebinar.enrolledSeats || 0} / {viewAnalyticsWebinar.totalSeats || 500} Seats</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-bold text-slate-400">Schedule:</span>
                    <span className="font-black text-slate-900">{viewAnalyticsWebinar.dateStr || viewAnalyticsWebinar.launchDate} ({viewAnalyticsWebinar.timeStr || viewAnalyticsWebinar.startTime})</span>
                  </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => setViewAnalyticsWebinar(null)}
                    className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs shadow-md shadow-orange-500/20 cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Add Subscription Plan Modal */}
        <AnimatePresence>
          {isAddSubscriptionOpen && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 10 }}
                className="bg-white rounded-3xl p-5 sm:p-6 max-w-[460px] w-full shadow-2xl border border-slate-100 my-auto"
              >
                {/* Modal Header */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-orange-50 border border-orange-100 text-orange-600 flex items-center justify-center font-bold">
                      <Award className="w-5 h-5 text-orange-600" />
                    </div>
                    <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                      {editingPlanId ? 'Edit Subscription Plan' : 'Create Subscription Plan'}
                    </h3>
                  </div>
                  <button
                    onClick={() => setIsAddSubscriptionOpen(false)}
                    className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Form Body - Clean and intact without internal scrollbar */}
                <form onSubmit={handleAddSubscription} className="space-y-3.5 pt-3">
                  {/* Section 1: Basic Information */}
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-orange-600 font-black text-xs uppercase tracking-wide">
                      <CreditCard className="w-4 h-4 text-orange-500" />
                      <span>Basic Information</span>
                    </div>

                    {/* Plan Name */}
                    <div className="flex items-center gap-3 bg-slate-50/80 border border-slate-200/90 rounded-2xl px-3.5 py-2.5 focus-within:border-orange-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                      <CreditCard className="w-4 h-4 text-orange-500 shrink-0" />
                      <input
                        type="text"
                        required
                        placeholder="Plan Name *"
                        value={newSubscription.name}
                        onChange={e => setNewSubscription(prev => ({ ...prev, name: e.target.value }))}
                        className="w-full bg-transparent text-sm font-bold text-slate-800 placeholder-slate-400 outline-none"
                      />
                    </div>

                    {/* Plan Description */}
                    <div className="flex items-center gap-3 bg-slate-50/80 border border-slate-200/90 rounded-2xl px-3.5 py-2.5 focus-within:border-orange-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                      <FileText className="w-4 h-4 text-orange-500 shrink-0" />
                      <input
                        type="text"
                        placeholder="Plan Description (Optional)"
                        value={newSubscription.description}
                        onChange={e => setNewSubscription(prev => ({ ...prev, description: e.target.value }))}
                        className="w-full bg-transparent text-sm font-bold text-slate-800 placeholder-slate-400 outline-none"
                      />
                    </div>

                    {/* Plan Status Toggle */}
                    <div className="flex items-center justify-between pt-0.5">
                      <div>
                        <span className="text-xs font-black text-slate-900 block">Plan Status</span>
                        <span className={`text-[11px] font-bold ${newSubscription.status === 'Active' ? 'text-emerald-500' : 'text-slate-400'}`}>
                          {newSubscription.status === 'Active' ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setNewSubscription(prev => ({ ...prev, status: prev.status === 'Active' ? 'Inactive' : 'Active' }))}
                        className={`w-12 h-6.5 rounded-full transition-colors relative cursor-pointer p-0.5 ${
                          newSubscription.status === 'Active' ? 'bg-[#22c55e]' : 'bg-slate-300'
                        }`}
                      >
                        <div
                          className={`w-5.5 h-5.5 rounded-full bg-white shadow-md transition-transform ${
                            newSubscription.status === 'Active' ? 'translate-x-5.5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Section 2: Subscription Configuration */}
                  <div className="space-y-2.5 pt-1">
                    <div className="flex items-center gap-2 text-orange-600 font-black text-xs uppercase tracking-wide">
                      <SlidersHorizontal className="w-4 h-4 text-orange-500" />
                      <span>Subscription Configuration</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      {/* Validity (Days) */}
                      <div>
                        <label className="text-[11px] font-bold text-slate-500 block mb-1">Validity (Days) *</label>
                        <div className="flex items-center gap-2 bg-slate-50/80 border border-slate-200/90 rounded-2xl px-3 py-2.5 focus-within:border-orange-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                          <Clock className="w-4 h-4 text-orange-500 shrink-0" />
                          <input
                            type="number"
                            required
                            min="1"
                            value={newSubscription.validityDays}
                            onChange={e => setNewSubscription(prev => ({ ...prev, validityDays: Number(e.target.value) }))}
                            className="w-full bg-transparent text-sm font-black text-slate-800 outline-none"
                            placeholder="30"
                          />
                        </div>
                      </div>

                      {/* Commission (%) */}
                      <div>
                        <label className="text-[11px] font-bold text-slate-500 block mb-1 truncate">Commission (%...) *</label>
                        <div className="flex items-center gap-2 bg-slate-50/80 border border-slate-200/90 rounded-2xl px-3 py-2.5 focus-within:border-orange-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                          <Percent className="w-4 h-4 text-orange-500 shrink-0" />
                          <input
                            type="number"
                            step="0.1"
                            required
                            min="0"
                            max="100"
                            value={newSubscription.commission}
                            onChange={e => setNewSubscription(prev => ({ ...prev, commission: Number(e.target.value) }))}
                            className="w-full bg-transparent text-sm font-black text-slate-800 outline-none"
                            placeholder="20.0"
                          />
                        </div>
                      </div>

                      {/* Course Limit */}
                      <div>
                        <label className="text-[11px] font-bold text-slate-500 block mb-1">Course Limit *</label>
                        <div className="flex items-center gap-2 bg-slate-50/80 border border-slate-200/90 rounded-2xl px-3 py-2.5 focus-within:border-orange-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                          <BookOpen className="w-4 h-4 text-orange-500 shrink-0" />
                          <input
                            type="number"
                            required
                            min="1"
                            value={newSubscription.courseLimit}
                            onChange={e => setNewSubscription(prev => ({ ...prev, courseLimit: Number(e.target.value) }))}
                            className="w-full bg-transparent text-sm font-black text-slate-800 outline-none"
                            placeholder="10"
                          />
                        </div>
                      </div>

                      {/* Webinar Limit */}
                      <div>
                        <label className="text-[11px] font-bold text-slate-500 block mb-1">Webinar Limit *</label>
                        <div className="flex items-center gap-2 bg-slate-50/80 border border-slate-200/90 rounded-2xl px-3 py-2.5 focus-within:border-orange-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                          <Video className="w-4 h-4 text-orange-500 shrink-0" />
                          <input
                            type="number"
                            required
                            min="0"
                            value={newSubscription.webinarLimit}
                            onChange={e => setNewSubscription(prev => ({ ...prev, webinarLimit: Number(e.target.value) }))}
                            className="w-full bg-transparent text-sm font-black text-slate-800 outline-none"
                            placeholder="5"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Section 3: Price */}
                  <div className="space-y-2.5 pt-1">
                    <div className="flex items-center gap-2 text-orange-600 font-black text-xs uppercase tracking-wide">
                      <DollarSign className="w-4 h-4 text-orange-500" />
                      <span>Price</span>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">Price (₹) *</label>
                      <div className="flex items-center gap-3 bg-slate-50/80 border border-slate-200/90 rounded-2xl px-3.5 py-2.5 focus-within:border-orange-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                        <span className="text-base font-black text-slate-500">₹</span>
                        <input
                          type="number"
                          required
                          min="0"
                          value={newSubscription.price}
                          onChange={e => setNewSubscription(prev => ({ ...prev, price: Number(e.target.value) }))}
                          className="w-full bg-transparent text-sm font-black text-slate-800 outline-none"
                          placeholder="299"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-3 bg-slate-50/80 border border-slate-200/90 rounded-2xl px-3.5 py-2.5 focus-within:border-orange-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                      <Tag className="w-4 h-4 text-orange-500 shrink-0" />
                      <input
                        type="text"
                        placeholder="Ribbon Tag (Optional, e.g. Popular)"
                        value={newSubscription.ribbonTag}
                        onChange={e => setNewSubscription(prev => ({ ...prev, ribbonTag: e.target.value }))}
                        className="w-full bg-transparent text-sm font-bold text-slate-800 placeholder-slate-400 outline-none"
                      />
                    </div>
                  </div>

                  {/* Bottom Action Buttons */}
                  <div className="flex items-center justify-between gap-4 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setIsAddSubscriptionOpen(false)}
                      className="flex-1 py-3 px-6 border-2 border-slate-800 hover:border-black bg-white text-orange-600 hover:bg-slate-50 rounded-full font-black text-sm transition-all cursor-pointer text-center"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-3 px-6 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 active:scale-95 text-white rounded-full font-black text-sm shadow-lg shadow-orange-500/25 transition-all cursor-pointer text-center"
                    >
                      {editingPlanId ? 'Update Plan' : 'Save Plan'}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Gift Membership Modal (Image 2) */}
        <AnimatePresence>
          {isGiftMembershipOpen && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 10 }}
                className="bg-white rounded-3xl p-5 sm:p-6 max-w-[440px] w-full shadow-2xl border border-slate-100 my-auto"
              >
                {/* Modal Header */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-purple-50 border border-purple-100 text-purple-600 flex items-center justify-center font-bold">
                      <Gift className="w-5 h-5 text-purple-600" />
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                        Gift Membership
                      </h3>
                      <p className="text-[11px] text-slate-400 font-medium">Assign a free subscription plan to any trainer</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsGiftMembershipOpen(false)}
                    className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSaveGiftMembership} className="space-y-4 pt-3">
                  {/* Field 1: Trainer ID / User ID */}
                  <div>
                    <label className="text-xs font-black text-slate-700 block mb-1.5">
                      Trainer ID / User ID *
                    </label>
                    <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200/90 rounded-2xl px-3.5 py-3 focus-within:border-purple-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-purple-100 transition-all">
                      <UserCheck className="w-4 h-4 text-purple-600 shrink-0" />
                      <input
                        type="text"
                        required
                        placeholder="e.g. TR-1021 or select user ID"
                        value={giftData.trainerId || ''}
                        onChange={e => handleTrainerIdChange(e.target.value)}
                        list="gift-trainers-list"
                        className="w-full bg-transparent text-sm font-bold text-slate-800 placeholder-slate-400 outline-none"
                      />
                      <datalist id="gift-trainers-list">
                        {usersList.map(u => (
                          <option key={u.id} value={u.id}>
                            {u.name || u.fullName || u.email}
                          </option>
                        ))}
                      </datalist>
                    </div>
                  </div>

                  {/* Field 2: Trainer Name */}
                  <div>
                    <label className="text-xs font-black text-slate-700 block mb-1.5">
                      Trainer Name *
                    </label>
                    <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200/90 rounded-2xl px-3.5 py-3 focus-within:border-purple-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-purple-100 transition-all">
                      <User className="w-4 h-4 text-purple-600 shrink-0" />
                      <input
                        type="text"
                        required
                        placeholder="e.g. Shahid Trainer or Sneha"
                        value={giftData.trainerName || ''}
                        onChange={e => setGiftData(prev => ({ ...prev, trainerName: e.target.value }))}
                        className="w-full bg-transparent text-sm font-bold text-slate-800 placeholder-slate-400 outline-none"
                      />
                    </div>
                  </div>

                  {/* Field 3: Gift Duration (Days) */}
                  <div>
                    <label className="text-xs font-black text-slate-700 block mb-1.5">
                      Gift Duration (Days) *
                    </label>
                    <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200/90 rounded-2xl px-3.5 py-3 focus-within:border-purple-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-purple-100 transition-all">
                      <Clock className="w-4 h-4 text-purple-600 shrink-0" />
                      <input
                        type="number"
                        required
                        min="1"
                        placeholder="e.g. 30"
                        value={giftData.validityDays}
                        onChange={e => setGiftData(prev => ({ ...prev, validityDays: Number(e.target.value) }))}
                        className="w-full bg-transparent text-sm font-bold text-slate-800 outline-none"
                      />
                    </div>
                  </div>

                  {/* Buttons */}
                  <div className="flex items-center justify-between gap-4 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setIsGiftMembershipOpen(false)}
                      className="flex-1 py-3 px-6 border-2 border-slate-800 hover:border-black bg-white text-purple-600 hover:bg-slate-50 rounded-full font-black text-sm transition-all cursor-pointer text-center"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-3 px-6 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 active:scale-95 text-white rounded-full font-black text-sm shadow-lg shadow-purple-500/25 transition-all cursor-pointer text-center flex items-center justify-center gap-2"
                    >
                      <Gift className="w-4 h-4" />
                      <span>Gift Plan</span>
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Preview Subscription Plan Modal (Matches Screenshot Exactly) */}
        <AnimatePresence>
          {previewPlan && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 10 }}
                className="bg-white rounded-[32px] p-6 sm:p-7 max-w-[440px] w-full shadow-2xl border border-slate-100 my-auto space-y-5"
              >
                {/* Header: Orange Eye Icon + Trainer Plan Preview + Close X */}
                <div className="flex items-center justify-between pb-1">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg border-2 border-orange-500 flex items-center justify-center text-orange-500 shrink-0">
                      <Eye className="w-4 h-4 stroke-[2.5]" />
                    </div>
                    <h3 className="text-xl font-black text-slate-900 tracking-tight">Trainer Plan Preview</h3>
                  </div>
                  <button
                    onClick={() => setPreviewPlan(null)}
                    className="p-1 text-slate-900 hover:text-slate-600 rounded-lg cursor-pointer transition-colors"
                  >
                    <X className="w-6 h-6 stroke-[2.5]" />
                  </button>
                </div>

                {/* Plan Card: Purple-Blue-Cyan Vibrant Gradient */}
                <div className="bg-gradient-to-r from-[#6366f1] via-[#3b82f6] to-[#06b6d4] rounded-[28px] p-6 sm:p-7 text-white shadow-xl shadow-blue-500/20 space-y-4">
                  <div>
                    <h4 className="text-2xl font-black text-white tracking-tight">{previewPlan.name}</h4>
                    <div className="text-4xl sm:text-5xl font-black text-white mt-2.5 tracking-tight">
                      ₹{Number(previewPlan.price || 0).toLocaleString()}
                    </div>
                    <p className="text-sm font-medium text-white/90 mt-1">
                      {previewPlan.validityDays || 10} Days Active Subscription
                    </p>
                  </div>

                  {/* Divider */}
                  <div className="border-t border-white/20 pt-4 space-y-3">
                    <div className="flex items-center gap-3 text-white text-sm font-semibold">
                      <BookOpen className="w-4 h-4 text-white shrink-0 stroke-[2.5]" />
                      <span>Course Limit: {previewPlan.courseLimit || 10} Courses</span>
                    </div>
                    <div className="flex items-center gap-3 text-white text-sm font-semibold">
                      <Video className="w-4 h-4 text-white shrink-0 stroke-[2.5]" />
                      <span>Webinar Limit: {previewPlan.webinarLimit || 7} Webinars</span>
                    </div>
                    <div className="flex items-center gap-3 text-white text-sm font-semibold">
                      <Percent className="w-4 h-4 text-white shrink-0 stroke-[2.5]" />
                      <span>Trainer Commission Rate: {previewPlan.commission || 20}%</span>
                    </div>
                    <div className="flex items-center gap-3 text-white text-sm font-semibold">
                      <Sparkles className="w-4 h-4 text-white shrink-0 stroke-[2.5]" />
                      <span>Analytics Tier: {previewPlan.analyticsTier || 'Basic Analytics'}</span>
                    </div>
                  </div>
                </div>

                {/* Bottom Action: Close Preview */}
                <div className="pt-2">
                  <button
                    onClick={() => setPreviewPlan(null)}
                    className="w-full py-4 bg-gradient-to-r from-[#ff6b35] to-[#f97316] hover:from-[#ea580c] hover:to-[#ea580c] active:scale-98 text-white font-black text-base rounded-2xl shadow-lg shadow-orange-500/30 transition-all cursor-pointer text-center"
                  >
                    Close Preview
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Send Career Guidance Email Modal */}
        <AnimatePresence>
          {isSendCareerEmailOpen && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 10 }}
                className="bg-white rounded-3xl p-6 sm:p-7 max-w-[480px] w-full shadow-2xl border border-slate-100 my-auto space-y-4"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-orange-50 border border-orange-100 text-orange-500 flex items-center justify-center font-bold">
                      <Mail className="w-5 h-5 text-orange-500" />
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">Compose Career Email</h3>
                      <p className="text-xs text-slate-400 font-medium">
                        Recipient: {careerStudentsList.find(s => s.id === selectedCareerStudentId)?.email || 'snehalatal@gmail.com'}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsSendCareerEmailOpen(false)}
                    className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSendCareerEmailSubmit} className="space-y-4 pt-1">
                  <div>
                    <label className="text-xs font-black text-slate-700 block mb-1">Subject *</label>
                    <input
                      type="text"
                      required
                      value={careerEmailForm.subject}
                      onChange={e => setCareerEmailForm(prev => ({ ...prev, subject: e.target.value }))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-3.5 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-orange-500 focus:bg-white"
                      placeholder="e.g. Career Guidance & Placement Opportunity"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-black text-slate-700 block mb-1">Message Body *</label>
                    <textarea
                      rows={5}
                      required
                      value={careerEmailForm.body}
                      onChange={e => setCareerEmailForm(prev => ({ ...prev, body: e.target.value }))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-sm font-medium text-slate-800 outline-none focus:border-orange-500 focus:bg-white leading-relaxed resize-none"
                      placeholder="Write your email message..."
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setIsSendCareerEmailOpen(false)}
                      className="flex-1 py-3 px-5 border-2 border-slate-200 hover:border-slate-300 text-slate-700 rounded-full font-black text-xs transition-colors cursor-pointer text-center"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-3 px-5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-95 text-white rounded-full font-black text-xs shadow-md shadow-orange-500/20 transition-all cursor-pointer text-center flex items-center justify-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Email</span>
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Add / Edit Hiring Partner Company Modal (Website Theme - Orange & Warm White) */}
        <AnimatePresence>
          {isAddCompanyOpen && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs overflow-y-auto">
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 10 }}
                className="bg-white rounded-[32px] max-w-6xl w-full shadow-2xl border border-orange-100 my-auto overflow-hidden max-h-[92vh] flex flex-col"
              >
                {/* ── Top Header (Website Orange & Clean White Theme) ── */}
                <div className="bg-white p-6 sm:p-7 flex items-center justify-between shrink-0 border-b border-slate-100">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-500 shrink-0 shadow-inner">
                      <Building2 className="w-6 h-6 text-orange-500" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                          {editingCompanyId ? 'Edit Partner Company' : 'Create Company'}
                        </h3>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-orange-50 text-orange-600 border border-orange-100">
                          Corporate Partner
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 font-medium mt-0.5">
                        Add new company details and generate login credentials
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsAddCompanyOpen(false)}
                    className="p-2.5 text-slate-400 hover:text-slate-700 rounded-2xl hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>

                {/* ── 2-Column Body Area ── */}
                <div className="p-6 sm:p-8 bg-[#f8fafc] overflow-y-auto flex-1">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    
                    {/* Left 8 Columns: Form Fields */}
                    <form onSubmit={handleSaveCompanySubmit} className="lg:col-span-8 space-y-5">
                      
                      {/* Row 1: Company Name & Company Logo */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs font-black text-slate-800 block mb-1.5">
                            Company Name <span className="text-orange-500">*</span>
                          </label>
                          <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-2xl px-3.5 py-3 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100 transition-all shadow-xs">
                            <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                            <input
                              type="text"
                              required
                              placeholder="Enter company name"
                              value={companyFormData.name}
                              onChange={e => setCompanyFormData(prev => ({ ...prev, name: e.target.value }))}
                              className="w-full bg-transparent text-xs font-bold text-slate-800 outline-none placeholder:text-slate-400 placeholder:font-normal"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-xs font-black text-slate-800 block mb-1.5">
                            Company Logo <span className="text-slate-400 font-bold text-[11px]">(Optional)</span>
                          </label>
                          <label className="flex items-center justify-center gap-3 bg-white border-2 border-dashed border-orange-200 hover:border-orange-400 rounded-2xl px-4 py-2.5 cursor-pointer transition-all hover:bg-orange-50/40 shadow-xs">
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleLogoUpload}
                              className="hidden"
                            />
                            <CloudUpload className="w-5 h-5 text-orange-500 shrink-0" />
                            <div className="text-left truncate">
                              <span className="text-xs font-black text-orange-600 block truncate">
                                {companyFormData.logoUrl ? "Logo Selected (Click to change)" : "Choose Logo"}
                              </span>
                              <span className="text-[10px] text-slate-400 block font-medium">(Auto-compressed, JPG/PNG)</span>
                            </div>
                          </label>
                        </div>
                      </div>

                      {/* Row 2: Company Email & Company Password */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs font-black text-slate-800 block mb-1.5">
                            Company Email <span className="text-orange-500">*</span>
                          </label>
                          <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-2xl px-3.5 py-3 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100 transition-all shadow-xs">
                            <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                            <input
                              type="email"
                              required
                              placeholder="Enter company email"
                              value={companyFormData.email}
                              onChange={e => setCompanyFormData(prev => ({ ...prev, email: e.target.value }))}
                              className="w-full bg-transparent text-xs font-bold text-slate-800 outline-none placeholder:text-slate-400 placeholder:font-normal"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="text-xs font-black text-slate-800">
                              Company Password <span className="text-slate-400 font-bold text-[11px]">(Auto-generated if blank)</span>
                            </label>
                            <button
                              type="button"
                              onClick={handleGeneratePassword}
                              className="text-[11px] font-black text-orange-600 hover:text-orange-700 underline cursor-pointer"
                            >
                              ⚡ Generate
                            </button>
                          </div>
                          <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-2xl px-3.5 py-3 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100 transition-all shadow-xs">
                            <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                            <input
                              type="text"
                              placeholder="Create or generate password"
                              value={companyFormData.password}
                              onChange={e => setCompanyFormData(prev => ({ ...prev, password: e.target.value }))}
                              className="w-full bg-transparent text-xs font-mono font-bold text-slate-800 outline-none placeholder:text-slate-400 placeholder:font-normal"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Row 3: Website & Location */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs font-black text-slate-800 block mb-1.5">
                            Website
                          </label>
                          <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-2xl px-3.5 py-3 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100 transition-all shadow-xs">
                            <Globe className="w-4 h-4 text-slate-400 shrink-0" />
                            <input
                              type="text"
                              placeholder="https://www.company.com"
                              value={companyFormData.website}
                              onChange={e => setCompanyFormData(prev => ({ ...prev, website: e.target.value }))}
                              className="w-full bg-transparent text-xs font-bold text-slate-800 outline-none placeholder:text-slate-400 placeholder:font-normal"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-xs font-black text-slate-800 block mb-1.5">
                            Location
                          </label>
                          <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-2xl px-3.5 py-3 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100 transition-all shadow-xs">
                            <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                            <input
                              type="text"
                              placeholder="Enter location"
                              value={companyFormData.location}
                              onChange={e => setCompanyFormData(prev => ({ ...prev, location: e.target.value }))}
                              className="w-full bg-transparent text-xs font-bold text-slate-800 outline-none placeholder:text-slate-400 placeholder:font-normal"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Row 4: Company Tagline & Description */}
                      <div className="space-y-4">
                        <div>
                          <label className="text-xs font-black text-slate-800 block mb-1.5">
                            Company Tagline / Slogan
                          </label>
                          <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-2xl px-3.5 py-3 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100 transition-all shadow-xs">
                            <Sparkles className="w-4 h-4 text-orange-500 shrink-0" />
                            <input
                              type="text"
                              placeholder="e.g. Innovating Tomorrow, Together..."
                              value={companyFormData.tagline}
                              onChange={e => setCompanyFormData(prev => ({ ...prev, tagline: e.target.value }))}
                              className="w-full bg-transparent text-xs font-bold text-slate-800 outline-none placeholder:text-slate-400 placeholder:font-normal"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-xs font-black text-slate-800 block mb-1.5">
                            Company Description
                          </label>
                          <div className="flex items-start gap-2.5 bg-white border border-slate-200 rounded-2xl p-3.5 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100 transition-all shadow-xs">
                            <FileText className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                            <textarea
                              rows={3}
                              placeholder="About the company..."
                              value={companyFormData.description}
                              onChange={e => setCompanyFormData(prev => ({ ...prev, description: e.target.value }))}
                              className="w-full bg-transparent text-xs font-medium text-slate-800 outline-none placeholder:text-slate-400 resize-none leading-relaxed"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Buttons: Create Company & Reset */}
                      <div className="flex items-center gap-3 pt-4 border-t border-slate-100">
                        <button
                          type="submit"
                          className="flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-95 text-white rounded-2xl text-xs font-black shadow-lg shadow-orange-500/25 transition-all cursor-pointer"
                        >
                          <Send className="w-4 h-4" />
                          <span>{editingCompanyId ? 'Save Company Changes' : 'Create Company'}</span>
                        </button>
                        
                        <button
                          type="button"
                          onClick={handleResetCompanyForm}
                          className="flex items-center justify-center gap-2 px-5 py-3 bg-white border border-slate-200 hover:bg-slate-50 active:scale-95 text-slate-700 rounded-2xl text-xs font-bold transition-all cursor-pointer shadow-xs"
                        >
                          <RotateCcw className="w-4 h-4 text-slate-400" />
                          <span>Reset</span>
                        </button>
                      </div>
                    </form>

                    {/* ── Right 4 Columns: Live Company Preview Card (Website Theme) ── */}
                    <div className="lg:col-span-4 space-y-3 sticky top-4">
                      <div className="flex items-center gap-2 text-slate-900 font-black text-sm px-1">
                        <Eye className="w-4 h-4 text-orange-500" />
                        <span>Company Preview</span>
                      </div>

                      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 text-center space-y-4">
                        {/* Logo Container */}
                        <div className="w-28 h-28 mx-auto rounded-3xl bg-orange-50/70 border border-orange-100 flex items-center justify-center overflow-hidden shadow-inner p-3">
                          {companyFormData.logoUrl ? (
                            <img src={companyFormData.logoUrl} alt="Logo Preview" className="w-full h-full object-contain" />
                          ) : (
                            <div className="text-4xl">
                              {companyFormData.industry === 'Banking' ? '🏦' : companyFormData.industry === 'Finance' ? '📈' : companyFormData.industry === 'IT / Software' ? '💻' : '🏢'}
                            </div>
                          )}
                        </div>

                        <div>
                          <h4 className="text-xl font-black text-slate-900 tracking-tight">
                            {companyFormData.name || "Company Name"}
                          </h4>
                          {companyFormData.tagline && (
                            <p className="text-xs font-semibold text-orange-600 italic mt-0.5">
                              "{companyFormData.tagline}"
                            </p>
                          )}
                          <p className="text-xs font-bold text-slate-500 mt-1 flex items-center justify-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-orange-500" />
                            <span>{companyFormData.location || "Location"}</span>
                          </p>
                        </div>

                        <p className="text-xs text-slate-500 font-medium leading-relaxed line-clamp-3 px-2">
                          {companyFormData.description || "Company description will appear here..."}
                        </p>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-center">
                          <span className="px-3.5 py-1.5 rounded-full bg-orange-50 border border-orange-100 text-orange-600 font-bold text-xs flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5" />
                            <span>Corporate Partner</span>
                          </span>
                        </div>

                        <button
                          type="button"
                          className="w-full py-2.5 px-4 rounded-xl border border-orange-200 text-orange-600 hover:bg-orange-50 font-black text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <span>View Details</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Add Career Guidance Modal */}
        <AnimatePresence>
          {isAddGuidanceOpen && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-slate-100"
              >
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <h3 className="text-lg font-bold text-slate-900">Add Career Guidance</h3>
                  <button onClick={() => setIsAddGuidanceOpen(false)} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <form onSubmit={handleAddGuidance} className="space-y-4 mt-5">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1.5">Topic / Title</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Bank PO 1-on-1 Mock Interview Session"
                      value={newGuidance.title}
                      onChange={e => setNewGuidance({ ...newGuidance, title: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-orange-500 focus:bg-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1.5">Mentor Name</label>
                      <input
                        type="text"
                        placeholder="e.g. Amit Verma"
                        value={newGuidance.mentor}
                        onChange={e => setNewGuidance({ ...newGuidance, mentor: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-orange-500 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1.5">Category</label>
                      <select
                        value={newGuidance.category}
                        onChange={e => setNewGuidance({ ...newGuidance, category: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm font-semibold outline-none focus:border-orange-500 focus:bg-white"
                      >
                        <option value="Interview Prep">Interview Prep</option>
                        <option value="Exam Roadmaps">Exam Roadmaps</option>
                        <option value="1-on-1 Mentorship">1-on-1 Mentorship</option>
                        <option value="Resume Review">Resume Review</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1.5">Booking / Meeting Link</label>
                    <input
                      type="url"
                      placeholder="https://..."
                      value={newGuidance.link}
                      onChange={e => setNewGuidance({ ...newGuidance, link: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-orange-500 focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1.5">Description</label>
                    <textarea
                      rows={3}
                      placeholder="Brief details about what will be covered..."
                      value={newGuidance.description}
                      onChange={e => setNewGuidance({ ...newGuidance, description: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold outline-none focus:border-orange-500 focus:bg-white resize-none"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-3 pt-3">
                    <button
                      type="button"
                      onClick={() => setIsAddGuidanceOpen(false)}
                      className="px-4 py-2.5 text-sm font-bold text-slate-500 hover:bg-slate-100 rounded-xl cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold rounded-xl shadow-md shadow-orange-100 cursor-pointer"
                    >
                      Save Resource
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isManageAdsOpen && (
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              className="fixed inset-0 z-[100] bg-slate-50 flex flex-col overflow-y-auto"
            >
              <div className="bg-slate-50 px-5 sm:px-6 py-4 flex items-center gap-4 sticky top-0 z-10 border-b border-slate-200">
                <button onClick={() => setIsManageAdsOpen(false)} className="p-2 hover:bg-white rounded-xl transition-colors">
                  <ArrowLeft className="w-6 h-6 text-slate-900" />
                </button>
                <h2 className="text-xl font-black text-slate-950">Manage Ads</h2>
              </div>

              <div className="max-w-3xl mx-auto w-full p-5 sm:p-6 space-y-5">
                <label className={`w-full bg-gradient-to-r from-orange-500 to-orange-400 text-white rounded-2xl py-5 px-5 shadow-lg shadow-orange-200 font-black text-lg flex items-center justify-center gap-3 transition-all cursor-pointer ${isUploadingAd ? 'opacity-70 pointer-events-none' : 'hover:shadow-xl hover:-translate-y-1'}`}>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleQuickAddAdvertisement}
                    disabled={isUploadingAd}
                  />
                  {isUploadingAd ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Uploading Ad...
                    </>
                  ) : (
                    <>
                      <ImageIcon className="w-6 h-6" />
                      Add New Advertisement
                    </>
                  )}
                </label>

                <div className="space-y-4">
                  {advertisements.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
                      <Megaphone className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                      <p className="text-sm font-bold text-slate-400">No advertisements added yet.</p>
                    </div>
                  ) : advertisements.map(ad => {
                    const resolvedSrc = resolveAdImageUrl(ad);
                    const isBroken = !resolvedSrc || !!brokenAdIds[ad.id];
                    const isReplacingThis = replacingAdId === ad.id;
                    const statusLabel = ad.status || (ad.isActive === false ? 'inactive' : 'active');

                    return (
                      <div key={ad.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 flex items-center gap-4">
                        {!isBroken ? (
                          <img
                            src={resolvedSrc}
                            alt={ad.title || 'Advertisement'}
                            className="w-28 h-20 sm:w-36 sm:h-24 rounded-2xl object-cover bg-slate-100 flex-shrink-0"
                            onError={() => setBrokenAdIds(prev => ({ ...prev, [ad.id]: true }))}
                          />
                        ) : (
                          <div className="w-28 h-20 sm:w-36 sm:h-24 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white flex flex-col items-center justify-center p-2 text-center flex-shrink-0">
                            <Megaphone className="w-5 h-5 mb-1" />
                            <span className="text-[10px] font-bold leading-tight">No Image</span>
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <h3 className="text-base sm:text-lg font-black text-slate-950 break-words">{ad.title?.trim() || 'Advertisement Banner'}</h3>
                          <p className="text-xs font-bold text-slate-400 mt-1">{statusLabel}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <label
                            className={`w-11 h-11 rounded-xl bg-orange-50 text-orange-600 hover:bg-orange-100 flex items-center justify-center cursor-pointer ${isReplacingThis ? 'opacity-60 pointer-events-none' : ''}`}
                            title="Replace banner image"
                          >
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleQuickAddAdvertisement(e, ad.id)}
                              disabled={isReplacingThis}
                            />
                            <Upload className="w-5 h-5" />
                          </label>
                          <button
                            onClick={() => handleDeleteAdvertisement(ad.id)}
                            className="w-11 h-11 rounded-xl bg-red-50 text-red-500 hover:bg-red-100 flex items-center justify-center cursor-pointer"
                            title="Delete advertisement"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Edit Global Commission Modal ── */}
        <AnimatePresence>
          {isEditCommissionOpen && (
            <motion.div
              key="edit-commission-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
              onClick={(e) => { if (e.target === e.currentTarget) setIsEditCommissionOpen(false); }}
            >
              <motion.div
                key="edit-commission-modal"
                initial={{ opacity: 0, scale: 0.95, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 16 }}
                className="w-full max-w-md bg-white rounded-[2rem] p-6 shadow-2xl border border-slate-100 flex flex-col gap-6 relative"
              >
                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                  <h3 className="text-lg font-black text-slate-900">Global Commission settings</h3>
                  <button 
                    onClick={() => setIsEditCommissionOpen(false)}
                    className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                  >
                    <XCircle className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-4">
                  <p className="text-xs font-semibold text-slate-500 leading-relaxed">
                    This rate is applied by default as the platform fee for all course transactions, unless a custom course-specific rate is set during its review and approval.
                  </p>
                  
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-black text-slate-700 uppercase tracking-wider">Default Rate (%)</label>
                      <span className="text-[10px] font-bold text-slate-400">Allowed: 0% to 100%</span>
                    </div>
                    <div className="flex items-center gap-4 bg-slate-50/50 p-3 rounded-2xl border border-slate-100">
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={commissionInput === '' ? 0 : commissionInput}
                        onChange={e => setCommissionInput(Number(e.target.value))}
                        className="flex-1 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-orange-500"
                      />
                      <div className="relative w-24 flex-shrink-0">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={commissionInput}
                          onChange={e => {
                            let val = e.target.value;
                            if (val !== '') {
                              const num = Number(val);
                              if (num < 0) val = 0;
                              if (num > 100) val = 100;
                            }
                            setCommissionInput(val);
                          }}
                          className="w-full bg-white border border-slate-200 rounded-xl pl-3 pr-7 py-2 text-xs font-semibold text-slate-900 placeholder:text-slate-300 outline-none focus:border-orange-500 transition-all [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          placeholder="e.g. 20"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">%</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => setIsEditCommissionOpen(false)}
                    className="flex-1 py-3.5 rounded-2xl border border-slate-200 text-sm font-bold text-slate-500 hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveGlobalCommission}
                    className="flex-1 py-3.5 rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-black transition-colors shadow-md shadow-orange-100"
                  >
                    Save Changes
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Global Promotion Notification Modal ── */}
        <AnimatePresence>
          {isPromoModalOpen && (
            <motion.div
              key="global-promo-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
              onClick={(e) => { if (e.target === e.currentTarget) setIsPromoModalOpen(false); }}
            >
              <motion.div
                key="global-promo-modal"
                initial={{ opacity: 0, scale: 0.95, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 16 }}
                className="w-full max-w-lg bg-white rounded-[2rem] p-6 shadow-2xl border border-slate-100 flex flex-col gap-6 relative"
              >
                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                  <h3 className="text-lg font-black text-slate-900">Course Promotion Banner</h3>
                  <button 
                    onClick={() => setIsPromoModalOpen(false)}
                    className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                  >
                    <XCircle className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-4">
                  <p className="text-xs font-semibold text-slate-500 leading-relaxed">
                    Set up a platform-wide floating promotion notification bar at the top of the dashboard page to promote premium courses or make site announcements.
                  </p>

                  {/* Toggle Switch */}
                  <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
                    <div>
                      <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider">Show Promo Banner</h4>
                      <p className="text-[10px] font-semibold text-slate-400 mt-0.5">Toggle to show/hide this announcement bar</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={promoForm.enabled} 
                        onChange={(e) => setPromoForm(prev => ({ ...prev, enabled: e.target.checked }))}
                        className="sr-only peer" 
                      />
                      <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-500"></div>
                    </label>
                  </div>

                  {/* Message Input */}
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-700 uppercase tracking-wider">Promotion Announcement Message</label>
                    <textarea
                      rows="3"
                      value={promoForm.message}
                      onChange={(e) => setPromoForm(prev => ({ ...prev, message: e.target.value }))}
                      placeholder="e.g. 🚀 Special Offer: Master Quantitative Aptitude with shortcuts! Flat 50% discount ends today."
                      className="w-full text-xs font-semibold p-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:border-orange-500 focus:bg-white transition-all resize-none"
                    />
                  </div>

                  {/* Course Dropdown Selector */}
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-700 uppercase tracking-wider">Link to Course (Optional)</label>
                    <select
                      value={promoForm.courseId}
                      onChange={(e) => setPromoForm(prev => ({ ...prev, courseId: e.target.value }))}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-600 outline-none focus:border-orange-500 focus:bg-white transition-all cursor-pointer"
                    >
                      <option value="">No Course Link (Announcement Only)</option>
                      {coursesList.filter(c => c.approvalStatus === 'approved' || c.status === 'Approved').map(c => (
                        <option key={c.id} value={c.id}>{c.title} (by {c.trainerName || 'Trainer'})</option>
                      ))}
                    </select>
                  </div>

                  {/* Redirect Link URL */}
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-700 uppercase tracking-wider">External Promo URL Link (Optional)</label>
                    <input
                      type="url"
                      value={promoForm.linkUrl}
                      onChange={(e) => setPromoForm(prev => ({ ...prev, linkUrl: e.target.value }))}
                      placeholder="https://example.com/promotion"
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-600 outline-none focus:border-orange-500 focus:bg-white transition-all"
                    />
                  </div>

                  {/* Expiration Date/Time */}
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-700 uppercase tracking-wider">Promotion Expiration Date & Time (Optional)</label>
                    <input
                      type="datetime-local"
                      value={promoForm.endsAt}
                      onChange={(e) => setPromoForm(prev => ({ ...prev, endsAt: e.target.value }))}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-600 outline-none focus:border-orange-500 focus:bg-white transition-all cursor-pointer"
                    />
                    <p className="text-[10px] font-semibold text-slate-400 mt-0.5">Displays a dynamic countdown (e.g. "3 days remaining") and automatically hides after this date.</p>
                  </div>
                </div>

                <div className="flex gap-3 mt-2">
                  <button
                    onClick={() => setIsPromoModalOpen(false)}
                    className="flex-1 py-3.5 rounded-2xl border border-slate-200 text-sm font-bold text-slate-500 hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveGlobalPromo}
                    className="flex-1 py-3.5 rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-black transition-colors shadow-md shadow-orange-100"
                  >
                    Save Changes
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Security & Roles Modal ── */}
        <AnimatePresence>
          {isSecurityRolesOpen && (
            <motion.div
              key="security-roles-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
              onClick={(e) => { if (e.target === e.currentTarget) setIsSecurityRolesOpen(false); }}
            >
              <motion.div
                key="security-roles-modal"
                initial={{ opacity: 0, scale: 0.95, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 16 }}
                className="w-full max-w-3xl bg-white rounded-[2rem] p-6 shadow-2xl border border-slate-100 flex flex-col gap-5 max-h-[88vh]"
              >
                <div className="flex justify-between items-center pb-3 border-b border-slate-100 shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-500 flex items-center justify-center">
                      <Shield className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-slate-900">Security &amp; Roles</h3>
                      <p className="text-xs text-slate-500 font-semibold">Manage admin access, roles, and account permissions</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsSecurityRolesOpen(false)}
                    className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
                  >
                    <XCircle className="w-5 h-5" />
                  </button>
                </div>

                {/* Role Permissions Summary */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
                  {[
                    { role: 'superadmin', label: 'Super Admin', desc: 'Full master access', cls: 'bg-orange-50 border-orange-100 text-orange-700' },
                    { role: 'admin', label: 'Admin', desc: 'Approvals & support', cls: 'bg-indigo-50 border-indigo-100 text-indigo-700' },
                    { role: 'trainer', label: 'Trainer', desc: 'Courses & payouts', cls: 'bg-emerald-50 border-emerald-100 text-emerald-700' },
                    { role: 'student', label: 'Student', desc: 'Course learning', cls: 'bg-slate-50 border-slate-200 text-slate-700' },
                  ].map(r => (
                    <div key={r.role} className={`p-3 rounded-2xl border ${r.cls}`}>
                      <p className="text-xs font-black">{r.label}</p>
                      <p className="text-[10px] font-semibold opacity-80 mt-0.5">{r.desc}</p>
                    </div>
                  ))}
                </div>

                {/* Search & Role Filter */}
                <div className="flex flex-col sm:flex-row gap-3 shrink-0">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search user by name or email..."
                      value={securityRoleSearch}
                      onChange={e => setSecurityRoleSearch(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 placeholder:text-slate-400 outline-none focus:border-indigo-400 focus:bg-white"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'superadmin', label: 'Super Admin' },
                      { id: 'admin', label: 'Admin' },
                      { id: 'trainer', label: 'Trainer' },
                    ].map(tab => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSecurityRoleFilter(tab.id)}
                        className={`px-3 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-colors cursor-pointer ${
                          securityRoleFilter === tab.id
                            ? 'bg-indigo-500 text-white shadow-sm'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Users & Role Controls List */}
                <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
                  {(() => {
                    const combinedUsers = [...usersList];
                    if (user && !combinedUsers.some(u => u.id === user.uid || (u.email && user.email && u.email.toLowerCase() === user.email.toLowerCase()))) {
                      combinedUsers.unshift({
                        id: user.uid || 'current-superadmin',
                        fullName: user.fullName || 'Super Admin',
                        email: user.email || 'bhartam123@gmail.com',
                        role: user.role || 'superadmin',
                        isBlocked: false,
                        isCurrentSession: true,
                      });
                    }

                    const q = securityRoleSearch.trim().toLowerCase();
                    const filteredUsers = combinedUsers.filter(u => {
                      const roleNorm = (u.role || 'student').toLowerCase();
                      if (securityRoleFilter !== 'all') {
                        if (securityRoleFilter === 'superadmin') {
                          if (roleNorm !== 'superadmin' && roleNorm !== 'super_admin') return false;
                        } else if (roleNorm !== securityRoleFilter) {
                          return false;
                        }
                      }
                      if (!q) return true;
                      return (u.fullName || u.name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q);
                    });

                    if (filteredUsers.length === 0) {
                      return (
                        <div className="py-12 text-center bg-slate-50 rounded-2xl border border-slate-100">
                          <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                          <p className="text-xs font-bold text-slate-400">No matching users found.</p>
                        </div>
                      );
                    }

                    return filteredUsers.map(u => {
                      const roleVal = (u.role || 'trainer').toLowerCase();
                      const isSelf = u.isCurrentSession || u.id === user?.uid;
                      return (
                        <div key={u.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50/70 border border-slate-200/70">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-600 font-black text-xs flex items-center justify-center shrink-0">
                              {(u.fullName || u.name || u.email || 'U').charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-bold text-slate-900 truncate">{u.fullName || u.name || 'Platform User'}</p>
                                {isSelf && (
                                  <span className="px-2 py-0.5 rounded-md text-[9px] font-black uppercase bg-orange-100 text-orange-600">You</span>
                                )}
                              </div>
                              <p className="text-[11px] font-medium text-slate-400 truncate">{u.email || u.id}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <select
                              value={roleVal === 'super_admin' ? 'superadmin' : roleVal}
                              disabled={isSelf || updatingUserRoleId === u.id}
                              onChange={e => handleUpdateUserRole(u, e.target.value)}
                              className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-indigo-400 disabled:opacity-60 cursor-pointer"
                            >
                              <option value="superadmin">Super Admin</option>
                              <option value="admin">Admin</option>
                              <option value="trainer">Trainer</option>
                              <option value="student">Student</option>
                            </select>
                            {!isSelf && (
                              <button
                                type="button"
                                onClick={() => handleBlockUser(u.id, u.isBlocked)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                  u.isBlocked
                                    ? 'bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100'
                                    : 'bg-red-50 text-red-600 border border-red-200 hover:bg-red-100'
                                }`}
                              >
                                {u.isBlocked ? 'Restore' : 'Revoke'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>

                <div className="pt-2 border-t border-slate-100 flex justify-end shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsSecurityRolesOpen(false)}
                    className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Audit Logs Modal ── */}
        <AnimatePresence>
          {isAuditLogsOpen && (() => {
            const derivedLogs = [];
            coursesList.forEach(c => {
              if (c.approvedAt) {
                derivedLogs.push({
                  id: `derived-course-${c.id}`,
                  category: 'course',
                  action: c.approvalStatus === 'approved' ? 'Course Approved' : 'Course Reviewed',
                  target: c.title || 'Course',
                  actor: c.trainerName ? `Reviewed (${c.trainerName})` : 'Super Admin',
                  details: `Status: ${c.status || c.approvalStatus || 'Updated'}`,
                  createdAt: c.approvedAt,
                });
              }
            });
            withdrawalsList.forEach(w => {
              if (w.status === 'approved' || w.status === 'rejected') {
                derivedLogs.push({
                  id: `derived-wd-${w.id}`,
                  category: 'payout',
                  action: w.status === 'approved' ? 'Payout Approved' : 'Payout Rejected',
                  target: w.trainerName || 'Trainer',
                  actor: w.approvedBy || w.rejectedBy || 'Super Admin',
                  details: `Amount: ₹${Number(w.paidAmount || w.amount || 0).toLocaleString()}${w.utrId ? ` • UTR: ${w.utrId}` : ''}`,
                  createdAt: w.approvedAt || w.rejectedAt || w.createdAt,
                });
              }
            });

            const allLogsMap = new Map();
            auditLogsList.forEach(l => allLogsMap.set(l.id, l));
            derivedLogs.forEach(l => {
              if (!allLogsMap.has(l.id)) allLogsMap.set(l.id, l);
            });
            const combinedLogs = Array.from(allLogsMap.values()).sort((a, b) => {
              const aT = a.createdAt?.seconds ? a.createdAt.seconds * 1000 : new Date(a.createdAt || 0).getTime();
              const bT = b.createdAt?.seconds ? b.createdAt.seconds * 1000 : new Date(b.createdAt || 0).getTime();
              return bT - aT;
            });

            const q = auditLogSearch.trim().toLowerCase();
            const filteredLogs = combinedLogs.filter(log => {
              if (auditLogFilter !== 'all' && (log.category || '').toLowerCase() !== auditLogFilter) return false;
              if (!q) return true;
              return (
                (log.action || '').toLowerCase().includes(q) ||
                (log.target || '').toLowerCase().includes(q) ||
                (log.actor || '').toLowerCase().includes(q) ||
                (log.details || '').toLowerCase().includes(q)
              );
            });

            return (
              <motion.div
                key="audit-logs-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
                onClick={(e) => { if (e.target === e.currentTarget) setIsAuditLogsOpen(false); }}
              >
                <motion.div
                  key="audit-logs-modal"
                  initial={{ opacity: 0, scale: 0.95, y: 16 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 16 }}
                  className="w-full max-w-3xl bg-white rounded-[2rem] p-6 shadow-2xl border border-slate-100 flex flex-col gap-5 max-h-[88vh]"
                >
                  <div className="flex justify-between items-center pb-3 border-b border-slate-100 shrink-0">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-500 flex items-center justify-center">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-lg font-black text-slate-900">Audit Logs</h3>
                        <p className="text-xs text-slate-500 font-semibold">Track all admin actions, approvals, and configuration changes</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleExportAuditLogs(filteredLogs)}
                        className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-black flex items-center gap-1.5 border border-emerald-200 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Export CSV
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsAuditLogsOpen(false)}
                        className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
                      >
                        <XCircle className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  {/* Search & Filter */}
                  <div className="flex flex-col sm:flex-row gap-3 shrink-0">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search logs by action, target, or admin..."
                        value={auditLogSearch}
                        onChange={e => setAuditLogSearch(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 placeholder:text-slate-400 outline-none focus:border-emerald-400 focus:bg-white"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {[
                        { id: 'all', label: 'All' },
                        { id: 'course', label: 'Courses' },
                        { id: 'payout', label: 'Payouts' },
                        { id: 'security', label: 'Security' },
                        { id: 'settings', label: 'Settings' },
                        { id: 'system', label: 'System' },
                      ].map(tab => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setAuditLogFilter(tab.id)}
                          className={`px-3 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-colors cursor-pointer ${
                            auditLogFilter === tab.id
                              ? 'bg-emerald-500 text-white shadow-sm'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Logs List */}
                  <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
                    {filteredLogs.length === 0 ? (
                      <div className="py-12 text-center bg-slate-50 rounded-2xl border border-slate-100">
                        <ShieldCheck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                        <p className="text-xs font-bold text-slate-400">No audit log entries match your filter.</p>
                      </div>
                    ) : filteredLogs.map(log => {
                      const dt = log.createdAt?.seconds
                        ? new Date(log.createdAt.seconds * 1000).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                        : (log.createdAt ? new Date(log.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recent');
                      const catColors = {
                        security: 'bg-indigo-100 text-indigo-700',
                        settings: 'bg-orange-100 text-orange-700',
                        course: 'bg-blue-100 text-blue-700',
                        payout: 'bg-emerald-100 text-emerald-700',
                        system: 'bg-slate-200 text-slate-700',
                      };
                      return (
                        <div key={log.id} className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${catColors[log.category] || 'bg-slate-200 text-slate-700'}`}>
                                {log.category || 'system'}
                              </span>
                              <span className="text-sm font-black text-slate-900">{log.action}</span>
                              {log.target && (
                                <span className="text-xs font-bold text-slate-500 truncate">• {log.target}</span>
                              )}
                            </div>
                            {log.details && (
                              <p className="text-xs font-medium text-slate-600">{log.details}</p>
                            )}
                          </div>
                          <div className="text-left sm:text-right shrink-0">
                            <p className="text-[11px] font-bold text-slate-700">{log.actor || 'Super Admin'}</p>
                            <p className="text-[10px] font-semibold text-slate-400">{dt}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between shrink-0">
                    <span className="text-xs font-bold text-slate-400">{filteredLogs.length} log entries</span>
                    <button
                      type="button"
                      onClick={() => setIsAuditLogsOpen(false)}
                      className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            );
          })()}
        </AnimatePresence>

        {/* ── Clear Cache & Reset Confirmation Modal ── */}
        <AnimatePresence>
          {isResetCacheModalOpen && (
            <motion.div
              key="reset-cache-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
              onClick={(e) => { if (e.target === e.currentTarget && !isResettingCache) setIsResetCacheModalOpen(false); }}
            >
              <motion.div
                key="reset-cache-modal"
                initial={{ opacity: 0, scale: 0.95, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 16 }}
                className="w-full max-w-md bg-white rounded-[2rem] p-6 shadow-2xl border border-red-100 flex flex-col gap-5"
              >
                <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-red-50 border border-red-100 text-red-500 flex items-center justify-center">
                      <Trash2 className="w-5 h-5" />
                    </div>
                    <h3 className="text-lg font-black text-slate-900">Clear Cache &amp; Reset</h3>
                  </div>
                  <button
                    type="button"
                    disabled={isResettingCache}
                    onClick={() => setIsResetCacheModalOpen(false)}
                    className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
                  >
                    <XCircle className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3">
                  <p className="text-xs font-semibold text-slate-600 leading-relaxed">
                    This will flush local platform cache, browser Cache Storage entries, and temporary UI state. Your active admin session and Firestore database records will remain safe.
                  </p>
                  <div className="p-3.5 rounded-2xl bg-red-50/60 border border-red-100 text-xs font-semibold text-red-700">
                    This action is irreversible for temporary local caches.
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    disabled={isResettingCache}
                    onClick={() => setIsResetCacheModalOpen(false)}
                    className="flex-1 py-3 rounded-2xl border border-slate-200 text-sm font-bold text-slate-500 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isResettingCache}
                    onClick={handleClearCacheReset}
                    className="flex-1 py-3 rounded-2xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-black transition-colors shadow-md shadow-red-100 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <RotateCcw className={`w-4 h-4 ${isResettingCache ? 'animate-spin' : ''}`} />
                    <span>{isResettingCache ? 'Clearing...' : 'Confirm Reset'}</span>
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Approve Course Custom Commission Modal ── */}
        <AnimatePresence>
          {approveCourseModal && (
            <motion.div
              key="approve-course-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
              onClick={(e) => { if (e.target === e.currentTarget) setApproveCourseModal(null); }}
            >
              <motion.div
                key="approve-course-modal"
                initial={{ opacity: 0, scale: 0.95, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 16 }}
                className="w-full max-w-lg bg-white rounded-[2rem] p-6 shadow-2xl border border-slate-100 flex flex-col gap-6 relative"
              >
                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                  <div>
                    <h3 className="text-lg font-black text-slate-900">Approve Course</h3>
                    <p className="text-xs text-slate-500 font-semibold mt-0.5 truncate max-w-[360px]">{approveCourseModal.title}</p>
                  </div>
                  <button 
                    onClick={() => setApproveCourseModal(null)}
                    className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                  >
                    <XCircle className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-4">
                  {/* Info Row */}
                  <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50/50 rounded-2xl border border-slate-100">
                    <div>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Trainer Name</p>
                      <p className="text-xs font-bold text-slate-700 mt-1">{approveCourseModal.trainerName || 'Unknown'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Course Price</p>
                      <p className="text-xs font-black text-slate-900 mt-1">
                        {approveCourseModal.price === 'Free' ? 'Free' : `₹${approveCourseModal.price}`}
                      </p>
                    </div>
                  </div>

                  {/* Custom Commission Toggle */}
                  {approveCourseModal.price !== 'Free' && (
                    <div className="space-y-3">
                      <label className="flex items-center gap-2.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={useCustomCommission}
                          onChange={(e) => {
                            setUseCustomCommission(e.target.checked);
                            setApproveCommissionInput(e.target.checked ? globalCommission : '');
                          }}
                          className="w-4 h-4 rounded text-orange-500 focus:ring-orange-500 border-slate-300"
                        />
                        <span className="text-xs font-black text-slate-700 uppercase tracking-wider">
                          Apply specific custom commission for this course
                        </span>
                      </label>

                      {useCustomCommission && (
                        <div className="space-y-3 pl-6 animate-fadeIn">
                          <div className="flex justify-between items-center max-w-sm">
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Custom Rate (%)</label>
                            <span className="text-[9px] font-bold text-slate-400">Allowed: 0% to 100%</span>
                          </div>
                          <div className="flex items-center gap-4 bg-slate-50/50 p-3 rounded-2xl border border-slate-100 max-w-sm">
                            <input
                              type="range"
                              min="0"
                              max="100"
                              value={approveCommissionInput === '' ? 0 : approveCommissionInput}
                              onChange={e => setApproveCommissionInput(Number(e.target.value))}
                              className="flex-1 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-orange-500"
                            />
                            <div className="relative w-24 flex-shrink-0">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={approveCommissionInput}
                                onChange={e => {
                                  let val = e.target.value;
                                  if (val !== '') {
                                    const num = Number(val);
                                    if (num < 0) val = 0;
                                    if (num > 100) val = 100;
                                  }
                                  setApproveCommissionInput(val);
                                }}
                                className="w-full bg-white border border-slate-200 rounded-xl pl-3 pr-7 py-2 text-xs font-semibold text-slate-900 placeholder:text-slate-300 outline-none focus:border-orange-500 transition-all [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                placeholder="e.g. 10"
                              />
                              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">%</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Revenue Preview Cards */}
                      {(() => {
                        const originalPrice = Number(approveCourseModal.price) || 0;
                        const activeCommission = useCustomCommission ? (Number(approveCommissionInput) || 0) : globalCommission;
                        const platformCut = Math.round((originalPrice * activeCommission) / 100);
                        const trainerRevenue = Math.max(0, originalPrice - platformCut);

                        return (
                          <div className="mt-4 p-4 rounded-2xl bg-orange-50/30 border border-orange-100/60 space-y-3">
                            <h4 className="text-[10px] font-black text-orange-600 uppercase tracking-widest">Transaction Share Breakup</h4>
                            <div className="grid grid-cols-3 gap-3">
                              <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm text-center">
                                <p className="text-[9px] font-bold text-slate-400 uppercase">Student Pays</p>
                                <p className="text-sm font-black text-slate-800 mt-1">₹{originalPrice}</p>
                              </div>
                              <div className="bg-red-50/50 p-3 rounded-xl border border-red-100 shadow-sm text-center">
                                <p className="text-[9px] font-bold text-red-500 uppercase">Platform Cut ({activeCommission}%)</p>
                                <p className="text-sm font-black text-red-600 mt-1">₹{platformCut}</p>
                              </div>
                              <div className="bg-emerald-50/50 p-3 rounded-xl border border-emerald-100 shadow-sm text-center">
                                <p className="text-[9px] font-bold text-emerald-500 uppercase">Trainer Earns</p>
                                <p className="text-sm font-black text-emerald-600 mt-1">₹{trainerRevenue}</p>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => setApproveCourseModal(null)}
                    className="flex-1 py-3.5 rounded-2xl border border-slate-200 text-sm font-bold text-slate-500 hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      const comm = useCustomCommission && approveCommissionInput !== '' 
                        ? Number(approveCommissionInput) 
                        : null;
                      handleConfirmCourseApproval(approveCourseModal.id, comm);
                    }}
                    className="flex-1 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-black transition-colors shadow-md shadow-emerald-100"
                  >
                    Approve Course
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobile Bottom Navigation */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-gray-100 flex items-center justify-around px-2 pt-3 pb-6 z-40 shadow-[0_-4px_30px_rgba(0,0,0,0.06)]">
          {[
            { id: 'overview', icon: LayoutDashboard, label: 'Overview' },
            { id: 'approvals', icon: CheckSquare, label: 'Approvals' },
            { id: 'people', icon: Users, label: 'People' },
            { id: 'transactions', icon: CreditCard, label: 'Txns' },
            { id: 'settings', icon: Settings, label: 'Settings' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className="flex flex-col items-center gap-1 px-2 py-1 transition-all"
            >
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${activeTab === item.id
                  ? 'bg-orange-500 shadow-lg shadow-orange-200'
                  : 'bg-transparent'
                }`}>
                <item.icon
                  className={`w-5 h-5 transition-colors ${activeTab === item.id ? 'text-white' : 'text-gray-400'}`}
                  strokeWidth={activeTab === item.id ? 2.5 : 2}
                />
              </div>
              <span className={`text-[10px] font-bold transition-colors ${activeTab === item.id ? 'text-orange-500' : 'text-gray-400'}`}>
                {item.label}
              </span>
            </button>
          ))}
        </nav>

      </div>
      {previewModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={closePreview}>
          <div className="w-full max-w-5xl p-4" onClick={(e) => e.stopPropagation()}>
            <div className="bg-white rounded-lg overflow-hidden shadow-lg">
              <div className="flex items-center justify-between p-3 border-b">
                <h3 className="font-black text-lg">{previewModal.title || 'Preview'}</h3>
                <button onClick={closePreview} className="px-3 py-1 rounded bg-gray-100 hover:bg-gray-200">Close</button>
              </div>
              <div className="p-3">
                {previewModal.url && (
                  <>
                    {(previewModal.mediaType === 'pdf' || /\.pdf($|\?)/i.test(previewModal.url)) ? (
                      <iframe src={previewModal.url} title="pdf-preview" className="w-full h-[70vh] border-0" />
                    ) : (
                      (/iframe\.mediadelivery\.net|embed|play\//i.test(previewModal.url) ? (
                        <iframe src={previewModal.url} title="video-preview" className="w-full h-[70vh] border-0" allowFullScreen />
                      ) : (
                        <video controls className="w-full h-[70vh] bg-black rounded">
                          <source src={previewModal.url} />
                        </video>
                      ))
                    )}
                  </>
                )}
              </div>
              <div className="p-3 border-t flex justify-end gap-2">
                {previewModal.url && (
                  <button onClick={() => window.open(previewModal.url, '_blank', 'noopener')} className="px-3 py-2 bg-gray-50 border rounded text-sm">Open in new tab</button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
