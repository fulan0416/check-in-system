import "./styles.css";
import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInAnonymously, 
  onAuthStateChanged,
  signInWithCustomToken
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  query, 
  where, 
  getDocs, 
  updateDoc,
  setDoc,
  deleteDoc, 
  serverTimestamp,
  doc,
  onSnapshot,
  getDoc,
  deleteField,
  writeBatch
} from 'firebase/firestore';
import { 
  UserCheck, 
  LogOut, 
  Search, 
  Clock, 
  Shield, 
  School, 
  CalendarDays,
  CheckCircle2,
  AlertCircle,
  Settings,
  Upload,
  X,
  Save,
  Image as ImageIcon,
  Plus,
  Trash2,
  User,
  Lock,
  Unlock,
  KeyRound,
  Users,
  Briefcase,
  Filter,
  ChevronRight,
  GraduationCap,
  Pencil,
  Check,
  Smile,
  ArrowRight,
  Calendar,
  AlertTriangle,
  History,
  ChevronDown,
  ChevronUp,
  Link as LinkIcon,
  Copy,
  Globe
} from 'lucide-react';

// --- Firebase Initialization ---
// 請將此處替換為您的 Firebase Config
const firebaseConfig = JSON.parse(__firebase_config);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'my-cram-school-app';

// Collection path helpers
const getRecordsCollection = () => {
  return collection(db, 'artifacts', appId, 'public', 'data', 'attendance_records');
};

const getRecordDocRef = (id: string) => {
  return doc(db, 'artifacts', appId, 'public', 'data', 'attendance_records', id);
};

// DATA SEPARATION FOR SECURITY
const getPublicSettingsRef = () => {
  return doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'public_info');
};
const getPrivateSettingsRef = () => {
  return doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'private_data');
};
const getLegacySettingsRef = () => {
  return doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'config');
};

// --- Constants ---
const CLASSES = ['HA', 'HB', 'HC', 'HD', 'SA', 'SB', 'SC', 'SD'];
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

// Helper for class colors
const getClassColor = (cls: string) => {
  if (cls.startsWith('H')) return 'bg-slate-100 text-slate-700 border-slate-300';
  if (cls.startsWith('S')) return 'bg-blue-50 text-blue-800 border-blue-200';
  return 'bg-gray-100 text-gray-600 border-gray-200';
};

// --- Types ---
type Student = {
  name: string;
  englishName: string; 
  className: string;
  schedule: number[]; 
};

export default function App() {
  const [user, setUser] = useState(null);
  const [view, setView] = useState<'teacher' | 'parent' | 'student-zone'>('student-zone'); 
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState<{type: 'success' | 'error', msg: string} | null>(null);
  
  // New State for "Parent Only Mode"
  const [isParentModeOnly, setIsParentModeOnly] = useState(false);

  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  
  // Settings State
  const [schoolName, setSchoolName] = useState('安心補習班');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [studentList, setStudentList] = useState<Student[]>([]);
  const [teacherList, setTeacherList] = useState<string[]>([]);
  const [adminPassword, setAdminPassword] = useState('8888');
  
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [needsMigration, setNeedsMigration] = useState(false);
  
  // Temp Settings State
  const [tempName, setTempName] = useState('');
  const [tempLogo, setTempLogo] = useState<string | null>(null);
  const [tempStudentList, setTempStudentList] = useState<Student[]>([]);
  const [tempTeacherList, setTempTeacherList] = useState<string[]>([]);
  const [tempPassword, setTempPassword] = useState('');
  
  // Settings - Search Filters
  const [studentSettingsSearch, setStudentSettingsSearch] = useState('');

  // Add New Inputs
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentEnglishName, setNewStudentEnglishName] = useState('');
  const [newStudentClass, setNewStudentClass] = useState(CLASSES[0]);
  const [newStudentSchedule, setNewStudentSchedule] = useState<number[]>([]); 
  const [newTeacherName, setNewTeacherName] = useState('');

  // Editing States
  const [editingStudentIndex, setEditingStudentIndex] = useState<number | null>(null);
  const [editStudentName, setEditStudentName] = useState('');
  const [editStudentEnglishName, setEditStudentEnglishName] = useState('');
  const [editStudentClass, setEditStudentClass] = useState('');
  const [editStudentSchedule, setEditStudentSchedule] = useState<number[]>([]);
  
  const [editingTeacherIndex, setEditingTeacherIndex] = useState<number | null>(null);
  const [editTeacherName, setEditTeacherName] = useState('');

  // Teacher Mode State
  const [attendanceMode, setAttendanceMode] = useState<'student' | 'teacher'>('student');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('TODAY');
  const [selectedPerson, setSelectedPerson] = useState<{name: string, type: 'student' | 'teacher'} | null>(null);
  const [manualNameInput, setManualNameInput] = useState('');

  // Student Zone State
  const [studentLoginInput, setStudentLoginInput] = useState('');
  const [loggedInStudent, setLoggedInStudent] = useState<Student | null>(null);

  // Parent Mode State
  const [searchName, setSearchName] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [showHistory, setShowHistory] = useState(false); // Toggle for history

  // Delete Record State
  const [recordToDelete, setRecordToDelete] = useState<string | null>(null);

  // --- Initialize & URL Check ---
  useEffect(() => {
    // 1. Check for Parent Mode URL parameter
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'parent') {
        setIsParentModeOnly(true);
        setView('parent');
    }

    // 2. Auth Init
    const initAuth = async () => {
      if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
        await signInWithCustomToken(auth, __initial_auth_token);
      } else {
        await signInAnonymously(auth);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, []);

  // --- Fetch PUBLIC Settings ---
  useEffect(() => {
    if (!user) return;
    const unsubscribe = onSnapshot(getPublicSettingsRef(), (docSnapshot) => {
      if (docSnapshot.exists()) {
        const data = docSnapshot.data();
        if (data.schoolName) setSchoolName(data.schoolName);
        if (data.logoUrl) setLogoUrl(data.logoUrl);
      } else {
        getDoc(getLegacySettingsRef()).then(legacySnap => {
            if (legacySnap.exists()) {
                setNeedsMigration(true);
                const data = legacySnap.data();
                if (data.schoolName) setSchoolName(data.schoolName);
                if (data.logoUrl) setLogoUrl(data.logoUrl);
            }
        });
      }
    });
    return () => unsubscribe();
  }, [user]);

  // --- Helpers ---
  const showNotification = (type: 'success' | 'error', msg: string) => {
    setNotification({ type, msg });
    setTimeout(() => setNotification(null), 3000);
  };

  const getTodayString = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const formatTime = (timestamp: any) => {
    if (!timestamp) return '--:--';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return '----/--/--';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('zh-TW', { year: 'numeric', month: '2-digit', day: '2-digit' });
  };

  const toggleDaySelection = (dayIndex: number, currentSelection: number[], setSelection: (val: number[]) => void) => {
    if (currentSelection.includes(dayIndex)) {
      setSelection(currentSelection.filter(d => d !== dayIndex));
    } else {
      setSelection([...currentSelection, dayIndex].sort());
    }
  };

  // Robust URL Helper
  const getBaseUrl = () => {
    return window.location.href.split('?')[0].split('#')[0];
  };

  const copyParentLink = () => {
      const baseUrl = getBaseUrl();
      const parentLink = `${baseUrl}?mode=parent`;
      
      try {
          const textArea = document.createElement("textarea");
          textArea.value = parentLink;
          textArea.style.position = "fixed";
          textArea.style.left = "-9999px";
          textArea.style.top = "0";
          document.body.appendChild(textArea);
          textArea.focus();
          textArea.select();
          const successful = document.execCommand('copy');
          document.body.removeChild(textArea);
          
          if (successful) {
              showNotification('success', '已複製家長專屬連結');
              return;
          }
      } catch (err) {
          console.error('Copy fallback failed', err);
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(parentLink).then(() => {
              showNotification('success', '已複製家長專屬連結');
          }).catch(() => {
              showNotification('error', '無法自動複製，請手動複製');
          });
      } else {
          showNotification('error', '無法自動複製，請手動複製');
      }
  };

  // --- Logic Functions ---
  const handleTeacherClick = () => {
    if (isAuthenticated) {
      setView('teacher');
    } else {
      setShowAuthModal(true);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
        let fetchedData = null;
        const privateSnap = await getDoc(getPrivateSettingsRef());
        
        if (privateSnap.exists()) {
            fetchedData = privateSnap.data();
        } else if (needsMigration) {
            const legacySnap = await getDoc(getLegacySettingsRef());
            if (legacySnap.exists()) {
                fetchedData = legacySnap.data();
            }
        }

        const dbPassword = fetchedData?.adminPassword || '8888';

        if (passwordInput === dbPassword) {
            setIsAuthenticated(true);
            setShowAuthModal(false);
            setView('teacher');
            setPasswordInput('');
            showNotification('success', '老師模式登入成功');
            
            if (fetchedData) {
                setAdminPassword(dbPassword);
                if (fetchedData.studentList && Array.isArray(fetchedData.studentList)) {
                    const loadedList = fetchedData.studentList.map((item: any) => {
                        if (typeof item === 'string') return { name: item, englishName: '', className: '未分類', schedule: [] };
                        return {
                        name: item.name || '',
                        englishName: item.englishName || '',
                        className: item.className || '未分類',
                        schedule: Array.isArray(item.schedule) ? item.schedule : []
                        };
                    });
                    setStudentList(loadedList);
                }
                if (fetchedData.teacherList && Array.isArray(fetchedData.teacherList)) {
                    setTeacherList(fetchedData.teacherList);
                }
            }
        } else {
            showNotification('error', '密碼錯誤');
            setPasswordInput('');
        }
    } catch (error) {
        console.error(error);
        showNotification('error', '登入失敗，請檢查網路');
    } finally {
        setLoading(false);
    }
  };

  const handleOpenSettings = () => {
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }
    setTempName(schoolName);
    setTempLogo(logoUrl);
    setTempStudentList([...studentList]);
    setTempTeacherList([...teacherList]);
    setTempPassword(adminPassword);
    setIsSettingsOpen(true);
    
    setNewStudentName('');
    setNewStudentEnglishName('');
    setNewStudentSchedule([]);
    setStudentSettingsSearch('');
    setEditingStudentIndex(null);
    setEditingTeacherIndex(null);
  };

  // --- Management Logic ---
  const handleAddStudent = () => {
    if (!newStudentName.trim()) return;
    const exists = tempStudentList.some(s => s.name === newStudentName.trim());
    if (exists) {
      showNotification('error', '學生中文姓名已存在');
      return;
    }
    if (newStudentEnglishName.trim()) {
        const engExists = tempStudentList.some(s => s.englishName && s.englishName.toLowerCase() === newStudentEnglishName.trim().toLowerCase());
        if (engExists) {
            showNotification('error', '此英文名字已被使用');
            return;
        }
    }
    setTempStudentList([...tempStudentList, { 
        name: newStudentName.trim(), 
        englishName: newStudentEnglishName.trim(),
        className: newStudentClass,
        schedule: newStudentSchedule
    }]);
    setNewStudentName('');
    setNewStudentEnglishName('');
    setNewStudentSchedule([]);
  };

  const startEditStudent = (index: number, student: Student) => {
    setEditingStudentIndex(index);
    setEditStudentName(student.name);
    setEditStudentEnglishName(student.englishName);
    setEditStudentClass(student.className);
    setEditStudentSchedule(student.schedule || []);
  };

  const saveEditStudent = (index: number) => {
    if (!editStudentName.trim()) return;
    
    let realIndex = index;
    if (studentSettingsSearch) {
        const filtered = tempStudentList.filter(s => 
            s.name.includes(studentSettingsSearch) || 
            (s.englishName && s.englishName.toLowerCase().includes(studentSettingsSearch.toLowerCase()))
        );
        const studentToEdit = filtered[index];
        realIndex = tempStudentList.findIndex(s => s === studentToEdit);
    }

    if (realIndex === -1) return;

    const newList = [...tempStudentList];
    newList[realIndex] = { 
        name: editStudentName.trim(), 
        englishName: editStudentEnglishName.trim(),
        className: editStudentClass,
        schedule: editStudentSchedule
    };
    setTempStudentList(newList);
    setEditingStudentIndex(null);
  };

  const cancelEditStudent = () => {
    setEditingStudentIndex(null);
  };

  const handleRemoveStudent = (index: number) => {
    let realIndex = index;
    if (studentSettingsSearch) {
        const filtered = tempStudentList.filter(s => 
            s.name.includes(studentSettingsSearch) || 
            (s.englishName && s.englishName.toLowerCase().includes(studentSettingsSearch.toLowerCase()))
        );
        const studentToRemove = filtered[index];
        realIndex = tempStudentList.findIndex(s => s === studentToRemove);
    }

    if (realIndex === -1) return;

    const newList = tempStudentList.filter((_, idx) => idx !== realIndex);
    setTempStudentList(newList);
    setEditingStudentIndex(null);
  };

  const handleAddTeacher = () => {
    if (!newTeacherName.trim()) return;
    setTempTeacherList([...tempTeacherList, newTeacherName.trim()]);
    setNewTeacherName('');
  };

  const startEditTeacher = (index: number, name: string) => {
    setEditingTeacherIndex(index);
    setEditTeacherName(name);
  };

  const saveEditTeacher = (index: number) => {
    if (!editTeacherName.trim()) return;
    const newList = [...tempTeacherList];
    newList[index] = editTeacherName.trim();
    setTempTeacherList(newList);
    setEditingTeacherIndex(null);
  };

  const cancelEditTeacher = () => {
    setEditingTeacherIndex(null);
  };

  const handleRemoveTeacher = (indexToRemove: number) => {
    const newList = tempTeacherList.filter((_, idx) => idx !== indexToRemove);
    setTempTeacherList(newList);
    setEditingTeacherIndex(null);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800; 
        const scaleSize = MAX_WIDTH / img.width;
        if (scaleSize < 1) {
            canvas.width = MAX_WIDTH;
            canvas.height = img.height * scaleSize;
        } else {
            canvas.width = img.width;
            canvas.height = img.height;
        }
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setTempLogo(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSettings = async () => {
    if (!user) return;
    if (!tempPassword.trim()) {
       showNotification('error', '密碼不能為空');
       return;
    }
    setLoading(true);
    try {
      await setDoc(getPublicSettingsRef(), {
        schoolName: tempName,
        logoUrl: tempLogo,
        updatedAt: serverTimestamp()
      }, { merge: true });

      await setDoc(getPrivateSettingsRef(), {
        studentList: tempStudentList,
        teacherList: tempTeacherList,
        adminPassword: tempPassword,
        updatedAt: serverTimestamp()
      }, { merge: true });

      setSchoolName(tempName);
      setLogoUrl(tempLogo);
      setStudentList(tempStudentList);
      setTeacherList(tempTeacherList);
      setAdminPassword(tempPassword);
      setNeedsMigration(false);

      setIsSettingsOpen(false);
      showNotification('success', '設定已安全儲存 (資料已分離)');
    } catch (error) {
      console.error(error);
      showNotification('error', '儲存失敗');
    } finally {
      setLoading(false);
    }
  };

  // --- Record Actions ---
  const handleAction = async (type: 'check-in' | 'check-out', specificName?: string, specificRole?: string) => {
    const person = specificName || selectedPerson?.name || manualNameInput.trim();
    const role = specificRole || selectedPerson?.type || attendanceMode;

    if (!user || !person) {
      showNotification('error', '請選擇或輸入姓名');
      return;
    }
    setLoading(true);
    const dateStr = getTodayString();

    let engName = '';
    if (loggedInStudent && loggedInStudent.name === person) {
        engName = loggedInStudent.englishName;
    } else {
        const s = studentList.find(s => s.name === person);
        if (s) engName = s.englishName;
    }

    try {
      const recordsRef = getRecordsCollection();
      const q = query(recordsRef, where('studentName', '==', person));
      const querySnapshot = await getDocs(q);
      const existingRecord = querySnapshot.docs.find(doc => doc.data().dateString === dateStr);

      if (type === 'check-in') {
        if (existingRecord) {
          showNotification('error', `${person} 今天已經簽到過了 (${formatTime(existingRecord.data().checkInTime)})`);
        } else {
          await addDoc(recordsRef, {
            studentName: person,
            englishName: engName, 
            role: role,
            dateString: dateStr,
            checkInTime: serverTimestamp(),
            checkOutTime: null,
            status: 'present',
            createdAt: serverTimestamp()
          });
          showNotification('success', `${person} (${role === 'teacher' ? '老師' : '同學'}) 簽到成功！`);
          
          if (view === 'teacher') {
            setSelectedPerson(null);
            setManualNameInput('');
          } else if (view === 'student-zone') {
            // Auto Return Logic (1.5s delay)
            setTimeout(() => {
                setLoggedInStudent(null);
                setStudentLoginInput('');
            }, 1500);
          }
        }
      } else {
        if (!existingRecord) {
          showNotification('error', `找不到 ${person} 今天的簽到紀錄，無法簽退。`);
        } else if (existingRecord.data().checkOutTime) {
          showNotification('error', `${person} 今天已經簽退過了 (${formatTime(existingRecord.data().checkOutTime)})`);
        } else {
          await updateDoc(doc(recordsRef, existingRecord.id), {
            checkOutTime: serverTimestamp(),
            status: 'completed'
          });
          showNotification('success', `${person} 離班簽退成功！`);
          
          if (view === 'teacher') {
            setSelectedPerson(null);
            setManualNameInput('');
          } else if (view === 'student-zone') {
            // Auto Return Logic (1.5s delay)
            setTimeout(() => {
                setLoggedInStudent(null);
                setStudentLoginInput('');
            }, 1500);
          }
        }
      }
    } catch (error) {
      console.error(error);
      showNotification('error', '處理失敗，請重試。');
    } finally {
      setLoading(false);
    }
  };

  // --- Delete Logic ---
  const confirmDelete = (id: string) => {
    setRecordToDelete(id);
  };

  const executeDelete = async () => {
    if (!recordToDelete || !user) return;
    setLoading(true);
    try {
        await deleteDoc(getRecordDocRef(recordToDelete));
        setSearchResults(prev => prev.filter(r => r.id !== recordToDelete));
        showNotification('success', '紀錄已刪除');
        setRecordToDelete(null);
    } catch (error) {
        console.error(error);
        showNotification('error', '刪除失敗');
    } finally {
        setLoading(false);
    }
  };

  const handleStudentLogin = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!studentLoginInput.trim()) return;
      
      let checkList = studentList;
      if (checkList.length === 0) {
          setLoading(true);
          try {
             const privateSnap = await getDoc(getPrivateSettingsRef());
             if (privateSnap.exists()) {
                 const data = privateSnap.data();
                 if (data.studentList) checkList = data.studentList;
             } else if (needsMigration) {
                 const legSnap = await getDoc(getLegacySettingsRef());
                 if (legSnap.exists()) checkList = legSnap.data().studentList || [];
             }
          } catch(e) {
              console.error(e);
          } finally {
              setLoading(false);
          }
      }

      const found = checkList.find((s: any) => 
          s.englishName && 
          s.englishName.toLowerCase() === studentLoginInput.trim().toLowerCase()
      );

      if (found) {
          setLoggedInStudent({
              name: found.name || '',
              englishName: found.englishName || '',
              className: found.className || '未分類',
              schedule: found.schedule || []
          });
          setStudentLoginInput('');
          showNotification('success', `歡迎, ${found.name} (${found.englishName})`);
      } else {
          showNotification('error', '找不到此英文名字，請確認輸入是否正確');
      }
  };

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user || !searchName.trim()) return;
    setLoading(true);
    setSearchResults([]);
    setHasSearched(true);
    setShowHistory(false); 
    
    try {
      const recordsRef = getRecordsCollection();
      const term = searchName.trim();
      const lowerTerm = term.toLowerCase();

      // Case-Insensitive Search Logic
      // Find matches in the roster first to get canonical names
      const rosterMatches = studentList.filter(s => 
          s.name === term || 
          (s.englishName && s.englishName.toLowerCase() === lowerTerm)
      );

      const queries = [];
      
      // Always search for the raw input
      queries.push(query(recordsRef, where('studentName', '==', term)));
      queries.push(query(recordsRef, where('englishName', '==', term)));

      // If roster matches found, search by their official names too
      rosterMatches.forEach(s => {
          if (s.name !== term) {
              queries.push(query(recordsRef, where('studentName', '==', s.name)));
          }
          if (s.englishName && s.englishName !== term) {
              queries.push(query(recordsRef, where('englishName', '==', s.englishName)));
          }
      });

      const snapshots = await Promise.all(queries.map(q => getDocs(q)));
      
      const uniqueDocsMap = new Map();
      snapshots.forEach(snap => {
          snap.docs.forEach(d => uniqueDocsMap.set(d.id, { id: d.id, ...d.data() }));
      });
      
      const records = Array.from(uniqueDocsMap.values());
      records.sort((a: any, b: any) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
      
      setSearchResults(records);
    } catch (error) {
      console.error(error);
      showNotification('error', '查詢失敗');
    } finally {
      setLoading(false);
    }
  };

  // --- Computed Views for Parent Mode ---
  const getParentViewRecords = () => {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      
      const validRecords = searchResults.filter(r => {
          const rDate = r.createdAt?.toDate ? r.createdAt.toDate() : new Date(r.createdAt || 0);
          return rDate >= thirtyDaysAgo;
      });

      const todayStr = getTodayString();
      const todayRecords = validRecords.filter(r => r.dateString === todayStr);
      const historyRecords = validRecords.filter(r => r.dateString !== todayStr);

      return { todayRecords, historyRecords };
  };

  const currentDay = new Date().getDay();
  const filteredStudents = studentList.filter(s => {
      if (selectedClassFilter === 'TODAY') {
          return s.schedule && s.schedule.includes(currentDay);
      }
      if (selectedClassFilter === 'ALL') return true;
      return s.className === selectedClassFilter;
  });

  const filteredSettingsStudents = tempStudentList.filter(s => 
      s.name.includes(studentSettingsSearch) || 
      (s.englishName && s.englishName.toLowerCase().includes(studentSettingsSearch.toLowerCase()))
  );

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 selection:bg-blue-100 selection:text-blue-900 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-fixed">
      {/* --- Modern Header --- */}
      <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white/90 backdrop-blur-md shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="relative h-12 min-w-[3rem] max-w-[12rem] rounded-lg overflow-hidden flex items-center justify-center">
               {logoUrl ? (
                 <img src={logoUrl} alt="Banner" className="h-full w-full object-contain object-left" />
               ) : (
                 <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-slate-700 to-slate-800 flex items-center justify-center shadow-inner">
                   <School className="w-6 h-6 text-white" />
                 </div>
               )}
            </div>
            <h1 className="text-xl font-bold text-slate-700 truncate max-w-[150px] sm:max-w-xs">
              {schoolName}
            </h1>
          </div>
          
          <div className="flex items-center gap-3">
            {/* Desktop Navigation (Enhanced Visibility) - Hidden in Parent Only Mode */}
            {!isParentModeOnly && (
                <>
                    <div className="hidden sm:flex items-center gap-2">
                    <button
                        onClick={() => {
                        setView('student-zone');
                        setLoggedInStudent(null);
                        setStudentLoginInput('');
                        }}
                        className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all transform active:scale-95 flex items-center gap-2 ${
                        view === 'student-zone' 
                            ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-200 ring-2 ring-emerald-500 ring-offset-2' 
                            : 'bg-white text-slate-600 border-2 border-slate-100 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-600'
                        }`}
                    >
                        <Smile size={18} />
                        同學打卡
                    </button>
                    <button
                        onClick={handleTeacherClick}
                        className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all transform active:scale-95 flex items-center gap-2 ${
                        view === 'teacher' 
                            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 ring-2 ring-indigo-600 ring-offset-2' 
                            : 'bg-white text-slate-600 border-2 border-slate-100 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600'
                        }`}
                    >
                        {isAuthenticated && view === 'teacher' ? <Unlock size={18} /> : <Lock size={18} />}
                        老師專區
                    </button>
                    <button
                        onClick={() => {
                        setView('parent');
                        setSearchName('');
                        setSearchResults([]);
                        setHasSearched(false);
                        }}
                        className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all transform active:scale-95 flex items-center gap-2 ${
                        view === 'parent' 
                            ? 'bg-sky-500 text-white shadow-lg shadow-sky-200 ring-2 ring-sky-500 ring-offset-2' 
                            : 'bg-white text-slate-600 border-2 border-slate-100 hover:border-sky-200 hover:bg-sky-50 hover:text-sky-600'
                        }`}
                    >
                        <Search size={18} />
                        家長查詢
                    </button>
                    </div>
                    
                    {/* Mobile View Toggle */}
                    <div className="sm:hidden flex gap-2">
                        <button onClick={() => setView('student-zone')} className={`p-2 rounded-lg ${view === 'student-zone' ? 'bg-emerald-100 text-emerald-700' : 'text-slate-500'}`}><Smile size={20}/></button>
                        <button onClick={handleTeacherClick} className={`p-2 rounded-lg ${view === 'teacher' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-500'}`}><Lock size={20}/></button>
                        <button onClick={() => setView('parent')} className={`p-2 rounded-lg ${view === 'parent' ? 'bg-sky-100 text-sky-700' : 'text-slate-500'}`}><Search size={20}/></button>
                    </div>
                </>
            )}

            {isAuthenticated && (
              <button 
                onClick={handleOpenSettings} 
                className="ml-2 p-2.5 rounded-full bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-900 transition-colors"
                title="設定"
              >
                <Settings size={20} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* --- Main Content --- */}
      <main className="max-w-6xl mx-auto px-4 py-8">
        
        {/* Notification Toast */}
        {notification && (
          <div className={`fixed top-24 left-1/2 transform -translate-x-1/2 px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 z-[60] animate-in slide-in-from-top-4 duration-300 border ${
            notification.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-100' : 'bg-red-50 text-red-800 border-red-100'
          }`}>
            <div className={`p-2 rounded-full ${notification.type === 'success' ? 'bg-emerald-100' : 'bg-red-100'}`}>
                {notification.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
            </div>
            <span className="font-bold">{notification.msg}</span>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {recordToDelete && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4 animate-in fade-in">
                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center">
                    <div className="w-16 h-16 bg-red-100 rounded-full mx-auto flex items-center justify-center mb-4">
                        <Trash2 size={32} className="text-red-600" />
                    </div>
                    <h3 className="text-xl font-bold text-slate-800 mb-2">確定要刪除此紀錄？</h3>
                    <p className="text-slate-500 mb-6 text-sm">此動作無法復原，請確認是否執行。</p>
                    <div className="flex gap-3">
                        <button 
                            onClick={() => setRecordToDelete(null)}
                            className="flex-1 py-3 text-slate-600 font-bold hover:bg-slate-100 rounded-xl transition-colors"
                        >
                            取消
                        </button>
                        <button 
                            onClick={executeDelete}
                            disabled={loading}
                            className="flex-1 py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 shadow-lg shadow-red-200 transition-all active:scale-95"
                        >
                            {loading ? '刪除中...' : '確認刪除'}
                        </button>
                    </div>
                </div>
            </div>
        )}

        {/* Security Alert */}
        {needsMigration && isAuthenticated && (
            <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-3 text-amber-800 animate-in fade-in">
                <AlertTriangle className="shrink-0" />
                <div className="text-sm">
                    <strong>安全性更新提示：</strong> 請點擊右上角的「設定」並重新「儲存設定」，系統將自動升級資料庫結構，將學生名單與公開資訊分離，提升隱私安全。
                </div>
            </div>
        )}

        {/* Auth Modal */}
        {showAuthModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
             <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden p-8 text-center animate-in zoom-in-95 duration-200">
                <div className="w-20 h-20 bg-slate-100 rounded-full mx-auto flex items-center justify-center mb-6 shadow-inner">
                  <KeyRound className="w-10 h-10 text-slate-700" />
                </div>
                <h3 className="text-2xl font-bold text-slate-800 mb-2">老師專區登入</h3>
                <p className="text-slate-500 mb-8">請輸入後台管理密碼以繼續操作</p>
                <form onSubmit={handleLogin} className="space-y-4">
                  <input type="password" autoFocus value={passwordInput} onChange={(e) => setPasswordInput(e.target.value)} placeholder="輸入密碼" className="w-full text-center text-3xl font-bold p-4 border-2 border-slate-200 rounded-2xl focus:border-blue-900 focus:ring-4 focus:ring-blue-100 outline-none transition-all tracking-widest placeholder:text-slate-300 placeholder:text-lg placeholder:font-normal placeholder:tracking-normal text-slate-700" />
                  <div className="grid grid-cols-2 gap-3">
                    <button type="button" onClick={() => setShowAuthModal(false)} className="py-3.5 text-slate-600 font-bold hover:bg-slate-100 rounded-xl transition-colors">取消</button>
                    <button type="submit" disabled={!passwordInput || loading} className="py-3.5 bg-blue-900 text-white font-bold rounded-xl hover:bg-blue-950 shadow-lg shadow-blue-200 transition-all active:scale-95">
                        {loading ? '驗證中...' : '登入'}
                    </button>
                  </div>
                </form>
             </div>
          </div>
        )}

        {/* Teacher Action Modal */}
        {selectedPerson && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
             <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
               <div className={`p-8 text-center relative overflow-hidden ${selectedPerson.type === 'teacher' ? 'bg-slate-800' : 'bg-gradient-to-br from-slate-700 to-slate-900'}`}>
                 <div className="absolute top-0 left-0 w-full h-full opacity-10 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]"></div>
                 <div className="relative z-10">
                    <div className="w-20 h-20 bg-white/20 backdrop-blur-md rounded-full mx-auto flex items-center justify-center mb-4 shadow-lg border border-white/30">
                        {selectedPerson.type === 'teacher' ? <Briefcase className="w-10 h-10 text-white" /> : <User className="w-10 h-10 text-white" />}
                    </div>
                    <h3 className="text-3xl font-bold text-white mb-1">{selectedPerson.name}</h3>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm border border-white/20 text-white/90 text-sm font-medium">
                        {selectedPerson.type === 'teacher' ? '老師考勤' : '學生出勤'}
                    </div>
                 </div>
               </div>
               
               <div className="p-6 grid gap-4">
                  <button onClick={() => handleAction('check-in')} disabled={loading} className="group w-full py-4 bg-white border-2 border-emerald-100 rounded-2xl hover:border-emerald-500 hover:bg-emerald-50 transition-all active:scale-95 flex items-center px-6 relative overflow-hidden">
                    <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 mr-4 group-hover:scale-110 transition-transform">
                        <UserCheck size={24} />
                    </div>
                    <div className="text-left">
                        <div className="font-bold text-lg text-slate-800">到班簽到</div>
                    </div>
                    <ChevronRight className="ml-auto text-slate-300 group-hover:text-emerald-500" />
                  </button>

                  <button onClick={() => handleAction('check-out')} disabled={loading} className="group w-full py-4 bg-white border-2 border-amber-100 rounded-2xl hover:border-amber-500 hover:bg-amber-50 transition-all active:scale-95 flex items-center px-6 relative overflow-hidden">
                    <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center text-amber-600 mr-4 group-hover:scale-110 transition-transform">
                        <LogOut size={24} />
                    </div>
                    <div className="text-left">
                        <div className="font-bold text-lg text-slate-800">離班簽退</div>
                    </div>
                    <ChevronRight className="ml-auto text-slate-300 group-hover:text-amber-500" />
                  </button>
               </div>
               
               <div className="bg-slate-50 p-4 text-center border-t border-slate-100">
                 <button onClick={() => setSelectedPerson(null)} className="text-slate-400 hover:text-slate-600 font-bold px-4 py-2 text-sm">取消操作</button>
               </div>
             </div>
          </div>
        )}

        {/* Settings Modal - Optimized for many students */}
        {isSettingsOpen && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
              <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-white shrink-0 sticky top-0 z-10">
                <h3 className="font-bold text-xl text-slate-800 flex items-center gap-2">
                  <div className="p-2 bg-slate-100 rounded-lg text-slate-600"><Settings size={20} /></div>
                  系統設定
                </h3>
                <button onClick={() => setIsSettingsOpen(false)} className="p-2 hover:bg-slate-100 rounded-full text-slate-400 transition-colors"><X size={24} /></button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-6 space-y-8 bg-slate-50/50">
                
                {/* 1. Branding */}
                <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                  <h4 className="font-bold text-slate-500 text-xs uppercase tracking-wider mb-4 flex items-center gap-2"><School size={14}/> 橫幅 Logo 設定</h4>
                  <div className="flex flex-col sm:flex-row gap-6">
                    <div className="relative group w-full sm:w-1/3 h-32 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden shrink-0 hover:border-blue-400 transition-colors">
                      {tempLogo ? (
                          <img src={tempLogo} alt="Banner Preview" className="w-full h-full object-contain" />
                      ) : (
                          <div className="flex flex-col items-center gap-2 text-slate-300">
                              <ImageIcon className="w-10 h-10 group-hover:text-blue-400 transition-colors" />
                              <span className="text-xs font-medium">上傳圖片</span>
                          </div>
                      )}
                      <label className="absolute inset-0 cursor-pointer flex items-center justify-center bg-black/0 group-hover:bg-black/10 transition-colors">
                        <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
                      </label>
                    </div>
                    <div className="flex-1 space-y-4">
                          <div className="flex flex-col gap-1">
                            <label className="text-sm font-bold text-slate-700 mb-1">補習班名稱</label>
                            <input type="text" value={tempName} onChange={(e) => setTempName(e.target.value)} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none font-bold text-slate-700" placeholder="例如：快樂學習中心" />
                          </div>
                          
                          {/* Parent Link Copy - Enhanced with Warning */}
                          <div className="bg-blue-50 p-4 rounded-xl border border-blue-100 mt-2">
                             <label className="text-sm font-bold text-blue-900 mb-2 flex items-center gap-1"><LinkIcon size={14} /> 家長專屬連結 (僅供查詢)</label>
                             <div className="flex gap-2">
                                <input 
                                    readOnly
                                    value={getParentLink()}
                                    className="flex-1 px-4 py-2 bg-white border border-blue-200 rounded-xl text-slate-500 text-xs truncate font-mono focus:outline-none"
                                />
                                <button onClick={copyParentLink} className="px-4 py-2 bg-blue-100 text-blue-700 font-bold rounded-xl hover:bg-blue-200 transition-colors flex items-center gap-2 text-xs">
                                    <Copy size={14} /> 複製
                                </button>
                             </div>
                             <div className="mt-3 flex items-start gap-2 text-xs text-blue-600 bg-white/50 p-2 rounded-lg">
                                <Globe size={14} className="mt-0.5 shrink-0" />
                                <p>
                                    <b>重要提示：</b>請務必在<b>「正式發布的網站」</b>(如 Vercel) 上複製此連結。<br/>
                                    如果您是在預覽視窗複製，該連結包含暫時性代碼，家長開啟會顯示 404 錯誤。
                                </p>
                             </div>
                          </div>
                    </div>
                  </div>
                </section>

                <div className="grid lg:grid-cols-2 gap-6 h-full min-h-[500px]">
                    {/* 2. Students List */}
                    <section className="flex flex-col bg-white p-4 rounded-2xl border border-slate-200 shadow-sm h-full">
                        <h4 className="font-bold text-slate-500 text-xs uppercase tracking-wider mb-4 flex justify-between items-center">
                            <span className="flex items-center gap-2"><GraduationCap size={14}/> 學生名單 (私密)</span>
                            <span className="bg-blue-100 text-blue-900 px-2 py-0.5 rounded-full text-[10px]">{tempStudentList.length} 人</span>
                        </h4>
                        
                        {/* Search Bar for Settings */}
                        <div className="mb-4 relative">
                            <input 
                                type="text" 
                                value={studentSettingsSearch} 
                                onChange={(e) => setStudentSettingsSearch(e.target.value)} 
                                placeholder="🔍 搜尋學生姓名..." 
                                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:border-blue-500 outline-none"
                            />
                            <Search className="absolute left-3 top-2.5 text-slate-400 w-4 h-4" />
                        </div>

                        {/* Add Student Form */}
                        <div className="flex flex-col gap-2 mb-4 p-3 bg-slate-50 rounded-xl border border-slate-100">
                            <div className="flex gap-2">
                                <input type="text" value={newStudentName} onChange={(e) => setNewStudentName(e.target.value)} placeholder="中文姓名" className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:border-blue-500 outline-none" />
                                <select value={newStudentClass} onChange={(e) => setNewStudentClass(e.target.value)} className="w-24 px-2 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none font-medium">
                                    {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
                                </select>
                            </div>
                            <input type="text" value={newStudentEnglishName} onChange={(e) => setNewStudentEnglishName(e.target.value)} placeholder="英文名字 (ID)" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:border-blue-500 outline-none" />
                            
                            <div className="flex items-center gap-2 justify-between">
                                <div className="flex gap-1">
                                    {WEEKDAYS.map((day, idx) => (
                                        <button 
                                            key={idx}
                                            onClick={() => toggleDaySelection(idx, newStudentSchedule, setNewStudentSchedule)}
                                            className={`w-8 h-8 rounded-lg text-xs font-bold flex items-center justify-center transition-colors ${newStudentSchedule.includes(idx) ? 'bg-blue-900 text-white' : 'bg-white border border-slate-200 text-slate-400 hover:bg-slate-100'}`}
                                        >
                                            {day}
                                        </button>
                                    ))}
                                </div>
                                <button onClick={handleAddStudent} className="bg-blue-900 text-white p-2 rounded-lg hover:bg-blue-950 shadow-md shadow-blue-200"><Plus size={20} /></button>
                            </div>
                        </div>
                        
                        {/* Scrollable List */}
                        <div className="flex-1 overflow-y-auto pr-1 space-y-2 min-h-[300px]">
                            {filteredSettingsStudents.length === 0 ? (
                                <div className="text-center text-slate-400 py-10 text-sm">沒有找到符合的學生</div>
                            ) : (
                                filteredSettingsStudents.map((s, idx) => (
                                    <div key={idx} className="p-4 rounded-xl border border-slate-100 hover:bg-slate-50 group transition-colors bg-white shadow-sm">
                                        {editingStudentIndex === idx ? (
                                            <div className="flex flex-col gap-3 animate-in fade-in">
                                                <div className="flex gap-2">
                                                    <input 
                                                        autoFocus
                                                        className="flex-1 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg text-sm outline-none font-bold text-blue-900"
                                                        value={editStudentName}
                                                        onChange={(e) => setEditStudentName(e.target.value)}
                                                        placeholder="中文名"
                                                    />
                                                    <select 
                                                        className="w-24 px-2 py-2 bg-white border border-slate-300 rounded-lg text-sm outline-none"
                                                        value={editStudentClass}
                                                        onChange={(e) => setEditStudentClass(e.target.value)}
                                                    >
                                                        {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
                                                    </select>
                                                </div>
                                                <input 
                                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none"
                                                    value={editStudentEnglishName}
                                                    onChange={(e) => setEditStudentEnglishName(e.target.value)}
                                                    placeholder="英文名 (ID)"
                                                />
                                                <div className="flex items-center gap-2 justify-between mt-1">
                                                    <div className="flex gap-1">
                                                        {WEEKDAYS.map((day, dIdx) => (
                                                            <button 
                                                                key={dIdx}
                                                                onClick={() => toggleDaySelection(dIdx, editStudentSchedule, setEditStudentSchedule)}
                                                                className={`w-7 h-7 rounded-md text-[10px] font-bold flex items-center justify-center transition-colors ${editStudentSchedule.includes(dIdx) ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}
                                                            >
                                                                {day}
                                                            </button>
                                                        ))}
                                                    </div>
                                                    <div className="flex gap-2">
                                                        <button onClick={cancelEditStudent} className="p-2 text-slate-400 hover:bg-slate-100 rounded-lg"><X size={18} /></button>
                                                        <button onClick={() => saveEditStudent(idx)} className="p-2 bg-emerald-100 text-emerald-700 hover:bg-emerald-200 rounded-lg"><Check size={18} /></button>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex justify-between items-center">
                                                <div className="flex flex-col gap-1">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`px-2 py-0.5 rounded text-xs font-bold border ${getClassColor(s.className)}`}>{s.className}</span>
                                                        <span className="font-bold text-slate-700 text-lg">{s.name}</span>
                                                    </div>
                                                    {s.englishName && <div className="text-xs text-slate-400 font-mono pl-1">ID: {s.englishName}</div>}
                                                    <div className="flex gap-1 mt-1 pl-1">
                                                        {s.schedule && s.schedule.length > 0 ? (
                                                            s.schedule.sort().map(day => (
                                                                <span key={day} className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-sm">{WEEKDAYS[day]}</span>
                                                            ))
                                                        ) : <span className="text-[10px] text-slate-300">未排課</span>}
                                                    </div>
                                                </div>
                                                <div className="flex gap-2">
                                                    <button onClick={() => startEditStudent(idx, s)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"><Pencil size={18} /></button>
                                                    <button onClick={() => handleRemoveStudent(idx)} className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"><Trash2 size={18} /></button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ))
                            )}
                        </div>
                    </section>

                    {/* 3. Teachers & Security */}
                    <div className="flex flex-col gap-6 h-full">
                        <section className="flex flex-col bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex-1">
                            <h4 className="font-bold text-slate-500 text-xs uppercase tracking-wider mb-4 flex justify-between items-center">
                                <span className="flex items-center gap-2"><Briefcase size={14}/> 老師名單 (私密)</span>
                                <span className="bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full text-[10px]">{tempTeacherList.length} 人</span>
                            </h4>
                            <div className="flex gap-2 mb-4">
                                <input type="text" value={newTeacherName} onChange={(e) => setNewTeacherName(e.target.value)} placeholder="新增姓名" className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:border-blue-500 outline-none" />
                                <button onClick={handleAddTeacher} className="bg-slate-700 text-white p-2 rounded-lg hover:bg-slate-800 shadow-md shadow-slate-200"><Plus size={20} /></button>
                            </div>
                            <div className="flex-1 overflow-y-auto pr-2 space-y-2 max-h-[200px]">
                                {tempTeacherList.map((name, idx) => (
                                    <div key={idx} className="p-3 rounded-xl border border-slate-100 hover:bg-slate-50 group transition-colors flex justify-between items-center">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500"><User size={14}/></div>
                                            <span className="font-medium text-slate-700">{name}</span>
                                        </div>
                                        <button onClick={() => handleRemoveTeacher(idx)} className="text-slate-300 hover:text-rose-500 p-2 rounded hover:bg-rose-50 transition-colors"><Trash2 size={16} /></button>
                                    </div>
                                ))}
                            </div>
                        </section>

                        <section className="bg-amber-50 p-4 rounded-2xl border border-amber-100">
                            <h4 className="font-bold text-slate-500 text-xs uppercase tracking-wider mb-3 flex items-center gap-2"><KeyRound size={14}/> 安全設定</h4>
                            <div className="flex flex-col gap-2">
                                <label className="block text-xs font-bold text-amber-800">後台管理密碼</label>
                                <input type="text" value={tempPassword} onChange={(e) => setTempPassword(e.target.value)} className="w-full px-3 py-2 bg-white border border-amber-200 rounded-lg text-center font-mono font-bold text-amber-800 focus:border-amber-500 outline-none" />
                            </div>
                        </section>
                    </div>
                </div>
              </div>

              <div className="p-5 border-t border-slate-100 bg-white flex justify-end gap-3 shrink-0">
                <button onClick={() => setIsSettingsOpen(false)} className="px-6 py-2.5 text-slate-500 font-bold hover:bg-slate-50 rounded-xl transition-colors">取消</button>
                <button onClick={handleSaveSettings} disabled={loading} className="px-6 py-2.5 bg-blue-900 text-white font-bold rounded-xl hover:bg-blue-950 shadow-lg shadow-blue-200 transition-all active:scale-95 disabled:opacity-70 disabled:scale-100">{loading ? '儲存中...' : '儲存變更'}</button>
              </div>
            </div>
          </div>
        )}

        {/* ... (Rest of the views: Teacher, Parent, Student Zone remain same) ... */}
        {/* Student Zone View */}
        {view === 'student-zone' && (
          <div className="space-y-8 animate-in fade-in duration-500 flex flex-col items-center justify-center min-h-[60vh]">
             {!loggedInStudent ? (
                 <div className="w-full max-w-md bg-white/80 backdrop-blur-lg p-8 rounded-3xl shadow-xl border border-white/50 text-center">
                    <div className="w-20 h-20 bg-blue-50 rounded-full mx-auto flex items-center justify-center mb-6 shadow-sm">
                        <Smile size={32} className="text-blue-600" />
                    </div>
                    <h2 className="text-2xl font-extrabold text-slate-800 mb-2">同學你好！</h2>
                    <p className="text-slate-500 mb-8">請輸入你的英文名字開始打卡</p>
                    <form onSubmit={handleStudentLogin} className="relative group">
                        <input autoFocus type="text" value={studentLoginInput} onChange={(e) => setStudentLoginInput(e.target.value)} placeholder="輸入英文名字 (例如: Alice)" className="w-full px-6 py-4 bg-white border-2 border-slate-200 rounded-2xl text-lg font-bold text-slate-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none transition-all shadow-sm group-hover:shadow-md text-center" />
                        <button type="submit" disabled={!studentLoginInput.trim()} className="w-full mt-4 py-4 bg-blue-600 text-white font-bold rounded-2xl hover:bg-blue-700 disabled:opacity-50 disabled:hover:bg-blue-600 transition-all active:scale-95 shadow-lg shadow-blue-200 flex items-center justify-center gap-2">開始打卡 <ArrowRight size={20} /></button>
                    </form>
                    <p className="mt-6 text-xs text-slate-400">如果不確定英文名字，請詢問櫃檯老師</p>
                 </div>
             ) : (
                 <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                    <div className="p-8 text-center bg-gradient-to-br from-blue-600 to-indigo-600 relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-full opacity-10 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]"></div>
                        <div className="relative z-10">
                            <div className="w-20 h-20 bg-white/20 backdrop-blur-md rounded-full mx-auto flex items-center justify-center mb-4 shadow-lg border border-white/30">
                                <span className="text-3xl">👋</span>
                            </div>
                            <h3 className="text-2xl font-bold text-white mb-1">Hi, {loggedInStudent.englishName}</h3>
                            <p className="text-blue-100 text-sm font-medium">{loggedInStudent.name} • {loggedInStudent.className}</p>
                        </div>
                    </div>
                    <div className="p-6 grid gap-4">
                        <button onClick={() => handleAction('check-in', loggedInStudent.name, 'student')} disabled={loading} className="group w-full py-5 bg-white border-2 border-emerald-100 rounded-2xl hover:border-emerald-500 hover:bg-emerald-50 transition-all active:scale-95 flex items-center px-6 relative overflow-hidden">
                            <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 mr-4 group-hover:scale-110 transition-transform"><UserCheck size={24} /></div>
                            <div className="text-left"><div className="font-bold text-xl text-slate-800">到班</div><div className="text-xs text-slate-400">開始上課</div></div>
                            <ChevronRight className="ml-auto text-slate-300 group-hover:text-emerald-500" />
                        </button>
                        <button onClick={() => handleAction('check-out', loggedInStudent.name, 'student')} disabled={loading} className="group w-full py-5 bg-white border-2 border-amber-100 rounded-2xl hover:border-amber-500 hover:bg-amber-50 transition-all active:scale-95 flex items-center px-6 relative overflow-hidden">
                            <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center text-amber-600 mr-4 group-hover:scale-110 transition-transform"><LogOut size={24} /></div>
                            <div className="text-left"><div className="font-bold text-xl text-slate-800">離班</div><div className="text-xs text-slate-400">下課回家</div></div>
                            <ChevronRight className="ml-auto text-slate-300 group-hover:text-amber-500" />
                        </button>
                    </div>
                    <div className="bg-slate-50 p-4 text-center border-t border-slate-100">
                        <button onClick={() => { setLoggedInStudent(null); setStudentLoginInput(''); }} className="text-slate-400 hover:text-slate-600 font-bold px-4 py-2 text-sm">並非本人？返回</button>
                    </div>
                 </div>
             )}
          </div>
        )}

        {/* Teacher View */}
        {view === 'teacher' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <div className="bg-white p-2 rounded-2xl border border-white/40 shadow-xl shadow-blue-100/50 flex flex-col md:flex-row gap-4 justify-between items-center backdrop-blur-xl">
                <div className="flex bg-slate-100 p-1.5 rounded-xl shrink-0 w-full md:w-auto">
                    <button onClick={() => setAttendanceMode('student')} className={`flex-1 md:flex-none px-6 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all ${attendanceMode === 'student' ? 'bg-white text-blue-900 shadow-sm ring-1 ring-black/5' : 'text-slate-500 hover:text-slate-700'}`}><Users size={16} /> 學生點名</button>
                    <button onClick={() => setAttendanceMode('teacher')} className={`flex-1 md:flex-none px-6 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all ${attendanceMode === 'teacher' ? 'bg-slate-700 text-white shadow-sm ring-1 ring-black/5' : 'text-slate-500 hover:text-slate-700'}`}><Briefcase size={16} /> 老師簽到</button>
                </div>
                {attendanceMode === 'student' && (
                    <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0 px-2 md:px-0 scrollbar-hide mask-gradient-right">
                        <div className="flex items-center gap-2 p-1 bg-slate-50 rounded-xl border border-slate-100">
                            <button onClick={() => setSelectedClassFilter('TODAY')} className={`px-4 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-all flex items-center gap-1 ${selectedClassFilter === 'TODAY' ? 'bg-blue-900 text-white shadow-md shadow-blue-200' : 'text-slate-500 hover:bg-slate-200/50'}`}><Calendar size={14} />今日課表</button>
                            <div className="w-px h-4 bg-slate-200 mx-1"></div>
                            <button onClick={() => setSelectedClassFilter('ALL')} className={`px-4 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-all ${selectedClassFilter === 'ALL' ? 'bg-blue-900 text-white shadow-md shadow-blue-200' : 'text-slate-500 hover:bg-slate-200/50'}`}>全部</button>
                            {CLASSES.map(cls => (
                                <button key={cls} onClick={() => setSelectedClassFilter(cls)} className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-all border ${selectedClassFilter === cls ? getClassColor(cls) + ' ring-2 ring-offset-1 ring-offset-white opacity-100' : 'border-transparent text-slate-400 hover:text-slate-600 bg-transparent'}`}>{cls}</button>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            <div className={`p-8 rounded-3xl shadow-xl border relative overflow-hidden min-h-[400px] transition-colors duration-500 ${attendanceMode === 'teacher' ? 'bg-slate-800 border-slate-700' : 'bg-white/80 backdrop-blur-lg border-white/50'}`}>
              {attendanceMode === 'teacher' && <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-20 pointer-events-none"></div>}
              <div className="mb-8 text-center relative z-10">
                <h2 className={`text-3xl font-extrabold mb-2 tracking-tight ${attendanceMode === 'teacher' ? 'text-white' : 'text-slate-800'}`}>{attendanceMode === 'teacher' ? '老師簽到 / 簽退' : '學生點名表'}</h2>
                <p className={`text-sm font-medium ${attendanceMode === 'teacher' ? 'text-slate-400' : 'text-slate-500'}`}>{attendanceMode === 'teacher' ? '請點選您的姓名進行打卡' : (<span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100">目前顯示: <span className="text-blue-900 font-bold">{selectedClassFilter === 'ALL' ? '全部班級' : selectedClassFilter === 'TODAY' ? '今日預定到班' : selectedClassFilter + ' 班'}</span></span>)}</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 mb-10 relative z-10">
                  {attendanceMode === 'student' ? (
                      filteredStudents.length > 0 ? (
                        filteredStudents.map((s) => (
                            <button key={s.name} onClick={() => setSelectedPerson({name: s.name, type: 'student'})} className="group relative p-4 rounded-2xl bg-white border border-slate-100 shadow-sm hover:shadow-lg hover:shadow-blue-200/50 hover:border-blue-200 transition-all active:scale-95 text-left flex flex-col gap-2 h-28 justify-between">
                                <span className={`self-start px-2 py-0.5 rounded text-[10px] font-bold border ${getClassColor(s.className)}`}>{s.className}</span>
                                <span className="font-bold text-slate-700 text-lg group-hover:text-blue-900 transition-colors self-center">{s.name}</span>
                                <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden mt-auto"><div className="h-full bg-blue-900 w-0 group-hover:w-full transition-all duration-300"></div></div>
                            </button>
                        ))
                      ) : <div className="col-span-full py-20 flex flex-col items-center text-slate-400"><Users size={48} className="mb-4 opacity-20"/><p>{selectedClassFilter === 'TODAY' ? '今日無預定課程學生 (請至設定調整上課日)' : '此分類目前沒有學生'}</p></div>
                  ) : (
                      teacherList.length > 0 ? (
                        teacherList.map((name) => (
                            <button key={name} onClick={() => setSelectedPerson({name: name, type: 'teacher'})} className="group p-5 rounded-2xl bg-slate-700 border border-slate-600 hover:border-blue-400/50 hover:bg-slate-600 hover:shadow-lg hover:shadow-blue-900/20 transition-all active:scale-95 text-center flex flex-col items-center justify-center gap-3 h-32">
                                <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 group-hover:text-blue-400 group-hover:bg-slate-900 transition-colors"><Briefcase size={18} /></div>
                                <span className="font-bold text-slate-200 text-lg group-hover:text-white">{name}</span>
                            </button>
                        ))
                      ) : <div className="col-span-full py-20 text-center text-slate-500">尚未設定老師名單</div>
                  )}
              </div>

              <div className={`border-t pt-8 flex justify-center relative z-10 ${attendanceMode === 'teacher' ? 'border-slate-700' : 'border-slate-100'}`}>
                <div className="w-full max-w-md">
                    <div className="flex items-center gap-3 bg-white/50 backdrop-blur rounded-xl p-1.5 pl-4 border border-slate-200/50 shadow-sm focus-within:ring-2 focus-within:ring-blue-100 transition-all">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider shrink-0">手動輸入</span>
                        <div className="h-4 w-px bg-slate-300"></div>
                        <input type="text" value={manualNameInput} onChange={(e) => setManualNameInput(e.target.value)} placeholder="找不到名字？請輸入..." className="flex-1 bg-transparent border-none outline-none text-sm font-medium min-w-0" />
                        <button onClick={() => setSelectedPerson({name: manualNameInput, type: attendanceMode})} disabled={!manualNameInput.trim()} className="px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700 disabled:opacity-50 text-sm font-bold transition-colors">確認</button>
                    </div>
                </div>
              </div>
            </div>
            <div className="text-center text-slate-400 text-xs font-medium"><p>{getTodayString()} • {schoolName} 出勤系統</p></div>
          </div>
        )}

        {/* Parent View */}
        {view === 'parent' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <div className="bg-white/80 backdrop-blur-lg p-8 rounded-3xl shadow-xl border border-white/50 max-w-2xl mx-auto text-center">
              <div className="inline-flex p-4 rounded-full bg-blue-50 text-blue-900 mb-6 shadow-sm"><Shield size={32} /></div>
              <h2 className="text-2xl font-extrabold text-slate-800 mb-2">出勤紀錄查詢</h2>
              <p className="text-slate-500 mb-8 max-w-sm mx-auto">為保護學生隱私，請輸入貴子弟的<span className="font-bold text-blue-900">完整姓名</span>或<span className="font-bold text-blue-900">英文名字</span>以查詢詳細紀錄。</p>
              <form onSubmit={handleSearch} className="max-w-md mx-auto relative group">
                <input type="text" value={searchName} onChange={(e) => setSearchName(e.target.value)} placeholder="請輸入姓名 (中文或英文)" className="w-full pl-12 pr-4 py-4 bg-white border-2 border-slate-100 rounded-2xl text-lg font-bold text-slate-800 focus:border-blue-900 focus:ring-4 focus:ring-blue-100 outline-none transition-all shadow-sm group-hover:shadow-md" />
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-900 transition-colors w-6 h-6" />
                <button type="submit" disabled={loading || !searchName.trim()} className="absolute right-2 top-2 bottom-2 px-6 bg-blue-900 text-white font-bold rounded-xl hover:bg-blue-950 disabled:opacity-50 disabled:hover:bg-blue-900 transition-all active:scale-95 flex items-center justify-center">
                    {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : '查詢'}
                </button>
              </form>
            </div>

            {hasSearched && (
              <div className="max-w-2xl mx-auto bg-white rounded-3xl shadow-xl border border-slate-100 overflow-hidden animate-in slide-in-from-bottom-4">
                <div className="p-5 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
                  <h3 className="font-bold text-lg text-slate-700 flex items-center gap-2"><span className="text-blue-900">{searchName}</span> 的紀錄</h3>
                  <span className="text-xs font-bold px-3 py-1 bg-blue-100 text-blue-900 rounded-full">{getParentViewRecords().todayRecords.length + (showHistory ? getParentViewRecords().historyRecords.length : 0)} 筆</span>
                </div>
                
                {/* 1. Today's Records (Always Visible) */}
                <div className="divide-y divide-slate-100">
                    {getParentViewRecords().todayRecords.length === 0 && !showHistory ? (
                        <div className="p-10 text-center text-slate-400"><CalendarDays className="w-12 h-12 mx-auto mb-2 opacity-30"/><p>今日尚無到離班紀錄</p></div>
                    ) : (
                        getParentViewRecords().todayRecords.map((record) => (
                            <div key={record.id} className="p-5 hover:bg-blue-50/30 transition-colors flex items-center justify-between group bg-blue-50/10">
                                <div className="flex items-center gap-4">
                                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm ${record.status === 'completed' ? 'bg-emerald-100 text-emerald-600' : 'bg-blue-100 text-blue-900'}`}><Clock size={20} className={record.status !== 'completed' ? 'animate-pulse' : ''} /></div>
                                    <div>
                                        <p className="font-bold text-slate-800 text-lg">{formatDate(record.dateString)} (今日)</p>
                                        <div className="flex gap-2 text-xs font-medium text-slate-400"><span>{record.role === 'teacher' ? '老師' : '學生'}</span><span>•</span><span className="font-mono">ID: {record.id.slice(0, 4)}</span></div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-4">
                                    <div className="text-right space-y-1">
                                        <div className="flex items-center justify-end gap-2 text-sm"><span className="text-slate-400 text-xs uppercase tracking-wider font-bold">到班</span><span className="font-mono font-bold text-slate-700 text-lg">{formatTime(record.checkInTime)}</span></div>
                                        <div className="flex items-center justify-end gap-2 text-sm"><span className="text-slate-400 text-xs uppercase tracking-wider font-bold">離班</span><span className={`font-mono font-bold text-lg ${record.checkOutTime ? 'text-slate-700' : 'text-slate-300'}`}>{record.checkOutTime ? formatTime(record.checkOutTime) : '--:--'}</span></div>
                                    </div>
                                    {isAuthenticated && (
                                        <button onClick={(e) => { e.stopPropagation(); confirmDelete(record.id); }} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors ml-2" title="刪除紀錄"><Trash2 size={18} /></button>
                                    )}
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* 2. History Toggle - Always visible now */}
                <div className="border-t border-slate-100">
                    <button 
                        onClick={() => setShowHistory(!showHistory)}
                        className="w-full py-4 text-sm font-bold text-slate-500 hover:text-blue-900 hover:bg-slate-50 flex items-center justify-center gap-2 transition-colors"
                    >
                        {showHistory ? (
                            <><ChevronUp size={16} /> 隱藏歷史紀錄</>
                        ) : (
                            <><History size={16} /> 查看近 30 天歷史紀錄 ({getParentViewRecords().historyRecords.length}) <ChevronDown size={16} /></>
                        )}
                    </button>
                </div>

                {/* 3. History Records (Conditional) */}
                {showHistory && (
                    <div className="divide-y divide-slate-100 border-t border-slate-100 bg-slate-50/50 animate-in slide-in-from-top-2">
                        {getParentViewRecords().historyRecords.length === 0 ? (
                             <div className="p-8 text-center text-slate-400 text-sm">
                                近 30 天無其他歷史紀錄
                             </div>
                        ) : (
                            getParentViewRecords().historyRecords.map((record) => (
                                <div key={record.id} className="p-5 hover:bg-white transition-colors flex items-center justify-between group">
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 shadow-sm"><Calendar size={20} /></div>
                                        <div>
                                            <p className="font-bold text-slate-600 text-lg">{formatDate(record.dateString)}</p>
                                            <div className="flex gap-2 text-xs font-medium text-slate-400"><span>{record.role === 'teacher' ? '老師' : '學生'}</span><span>•</span><span className="font-mono">ID: {record.id.slice(0, 4)}</span></div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <div className="text-right space-y-1">
                                            <div className="flex items-center justify-end gap-2 text-sm"><span className="text-slate-400 text-xs uppercase tracking-wider font-bold">到班</span><span className="font-mono font-bold text-slate-700 text-lg">{formatTime(record.checkInTime)}</span></div>
                                            <div className="flex items-center justify-end gap-2 text-sm"><span className="text-slate-400 text-xs uppercase tracking-wider font-bold">離班</span><span className={`font-mono font-bold text-lg ${record.checkOutTime ? 'text-slate-700' : 'text-slate-300'}`}>{record.checkOutTime ? formatTime(record.checkOutTime) : '--:--'}</span></div>
                                        </div>
                                        {isAuthenticated && (
                                            <button onClick={(e) => { e.stopPropagation(); confirmDelete(record.id); }} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors ml-2" title="刪除紀錄"><Trash2 size={18} /></button>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
  );
}
