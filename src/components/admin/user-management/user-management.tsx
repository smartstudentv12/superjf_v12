































"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/language-context';
import { 
  Plus, 
  Users, 
  UserPlus, 
  GraduationCap,
  Mail,
  Key,
  Edit2,
  Trash2,
  Save,
  X,
  Eye,
  EyeOff,
  Shield,
  Crown,
  CheckCircle,
  AlertTriangle
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { UserFormDialog } from './UserFormDialog';
import { Switch } from '@/components/ui/switch';
import { 
  EducationCodeGenerator, 
  LocalStorageManager, 
  FormValidation,
  UsernameGenerator,
  EducationAutomation
} from '@/lib/education-utils';
import { validateRut } from '@/lib/rut';
import { Student, Teacher, UserFormData } from '@/types/education';
import { getAllAvailableSubjects, getSubjectsForLevel, SubjectColor } from '@/lib/subjects-colors';

export default function UserManagement() {
  const { toast } = useToast();
  const { translate } = useLanguage();
  const [students, setStudents] = useState<Student[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [administrators, setAdministrators] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  // Año académico activo y años disponibles
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [calendarYears, setCalendarYears] = useState<number[]>([]);
  
  // Helper ESTRICTO: pertenece solo si academicYear === año seleccionado
  const isInYear = (obj: any, y: number) => {
    if (!obj) return false;
    if (typeof obj.academicYear === 'number') return obj.academicYear === y;
    if (typeof (obj as any).academicYear === 'string') {
      const n = parseInt((obj as any).academicYear, 10);
      return !Number.isNaN(n) && n === y;
    }
    return false;
  };
  
  // Form states
  const [showUserDialog, setShowUserDialog] = useState(false);
  const [userType, setUserType] = useState<'student' | 'teacher' | 'admin'>('student');
  const [editingUser, setEditingUser] = useState<Student | Teacher | any | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [autoGenerateCredentials, setAutoGenerateCredentials] = useState(true);

  // Form data
  const [userForm, setUserForm] = useState<UserFormData>({
    username: '',
    name: '',
    email: '',
  rut: '',
    password: '',
    confirmPassword: '',
    role: 'student',
    courseId: '',
    sectionId: ''
  });

  // Selected subjects for teachers
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);

  // Form validation errors
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  // Load data on component mount
  useEffect(() => {
    loadData();
  }, []);

  // Cargar/persistir año y recolectar años de calendario
  useEffect(() => {
    try {
      const last = localStorage.getItem('admin-last-bulk-year');
      const y = last ? parseInt(last, 10) : NaN;
      if (!Number.isNaN(y)) setYear(y);
    } catch {}
    const loadCalendarYears = () => {
      try {
        const years: number[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('admin-calendar-')) {
            const y = parseInt(k.replace('admin-calendar-', ''), 10);
            if (!Number.isNaN(y) && !years.includes(y)) years.push(y);
          }
        }
        if (!years.includes(new Date().getFullYear())) years.push(new Date().getFullYear());
        years.sort((a, b) => b - a);
        setCalendarYears(years);
      } catch {}
    };
    loadCalendarYears();
    const onStorage = (e: StorageEvent) => {
      if (e.key && e.key.startsWith('admin-calendar-')) loadCalendarYears();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    try { localStorage.setItem('admin-last-bulk-year', String(year)); } catch {}
  }, [year]);

  // Ajustar año activo al cambiar admin-last-bulk-year desde otras pestañas
  useEffect(() => {
    const handler = (e: StorageEvent | CustomEvent) => {
      try {
        const last = localStorage.getItem('admin-last-bulk-year');
        const y = last ? parseInt(last, 10) : NaN;
        if (!Number.isNaN(y)) setYear(y);
      } catch {}
    };
    window.addEventListener('storage', handler as any);
    window.addEventListener('usersUpdated', handler as any);
    return () => {
      window.removeEventListener('storage', handler as any);
      window.removeEventListener('usersUpdated', handler as any);
    };
  }, []);

  // Listen for changes in teacher assignments to refresh data automatically
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'smart-student-teacher-assignments') {
        // Recargar datos cuando cambien las asignaciones
        loadData();
      }
    };

    // Agregar listener para cambios en localStorage
    window.addEventListener('storage', handleStorageChange);

    // También detectar cambios en el mismo tab usando un custom event
    const handleCustomStorageChange = () => {
      loadData();
    };

  window.addEventListener('teacherAssignmentsChanged', handleCustomStorageChange);
  window.addEventListener('studentAssignmentsChanged', handleCustomStorageChange);
  window.addEventListener('usersUpdated', handleCustomStorageChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('teacherAssignmentsChanged', handleCustomStorageChange);
  window.removeEventListener('studentAssignmentsChanged', handleCustomStorageChange);
  window.removeEventListener('usersUpdated', handleCustomStorageChange);
    };
  }, []);

  const loadData = () => {
    try {
  const studentsData = LocalStorageManager.getStudents();
  const teachersStore = LocalStorageManager.getTeachers();
      const coursesData = LocalStorageManager.getCourses();
      const sectionsData = LocalStorageManager.getSections();
  const usersAll = LocalStorageManager.getUsers();
      
      // Load administrators from dedicated storage and main users array
      const adminsFromStorage = JSON.parse(localStorage.getItem('smart-student-administrators') || '[]');
  const allUsers = LocalStorageManager.getUsers();
      const adminsFromUsers = allUsers.filter((user: any) => user.role === 'admin');
      
      // Combine and deduplicate administrators
      const allAdmins = [...adminsFromStorage];
      adminsFromUsers.forEach((admin: any) => {
        if (!allAdmins.find(a => a.id === admin.id)) {
          allAdmins.push(admin);
        }
      });

      // Migrate administrators without uniqueCode
      const migratedAdmins = allAdmins.map(admin => {
        if (!admin.uniqueCode) {
          return {
            ...admin,
            uniqueCode: EducationCodeGenerator.generateAdminCode()
          };
        }
        return admin;
      });

      // Save migrated administrators back to storage
      if (migratedAdmins.some(admin => !allAdmins.find(a => a.id === admin.id && a.uniqueCode === admin.uniqueCode))) {
        localStorage.setItem('smart-student-administrators', JSON.stringify(migratedAdmins));
      }

  setStudents(studentsData);
      // Unificar profesores: store + usuarios (role=teacher) con año explícito
      const teachersFromUsers = (usersAll || [])
        .filter((u: any) => String(u.role || '').toLowerCase() === 'teacher')
        .map((u: any) => {
          const y = typeof u?.academicYear === 'number'
            ? u.academicYear
            : (typeof u?.academicYear === 'string' ? parseInt(u.academicYear, 10) : undefined);
          return {
            id: u.id,
            uniqueCode: (u as any).uniqueCode || 'TCH-' + Math.random().toString(36).slice(2,7).toUpperCase(),
            username: u.username,
            name: u.displayName || u.name || u.username,
            email: u.email || '',
            rut: (u as any).rut,
            role: 'teacher',
            isActive: u.isActive !== false,
            academicYear: y,
            assignedSections: Array.isArray((u as any).assignedSections) ? (u as any).assignedSections : [],
            selectedSubjects: Array.isArray((u as any).selectedSubjects) ? (u as any).selectedSubjects : []
          } as any;
        });
      const teachersUnionAll = [...(teachersStore || []), ...teachersFromUsers];
      // Deduplicar por username+year, preferir el más actualizado
      const dedup = new Map<string, any>();
      for (const t of teachersUnionAll) {
        const y = typeof t?.academicYear === 'number' ? t.academicYear : (typeof (t as any)?.academicYear === 'string' ? parseInt((t as any).academicYear, 10) : undefined);
        const key = `${String(t?.username || t?.id || '').toLowerCase()}|${y ?? ''}`;
        const prev = dedup.get(key);
        const prevTime = prev?.updatedAt ? new Date(prev.updatedAt).getTime() : 0;
        const curTime = (t as any)?.updatedAt ? new Date((t as any).updatedAt).getTime() : 1;
        if (!prev || curTime >= prevTime) dedup.set(key, t);
      }
      const teachersMerged = Array.from(dedup.values());
      setTeachers(teachersMerged);
  setAdministrators(migratedAdmins);
      setCourses(coursesData);
      setSections(sectionsData);

      // Asegurar que las asignaciones de estudiantes existan y estén sincronizadas
      try {
        ensureStudentAssignmentsConsistency(studentsData);
      } catch (e) {
        console.warn('[UserManagement] No se pudo asegurar la consistencia de asignaciones:', e);
      }
    } catch (error) {
      console.error('Error loading data:', error);
      toast({
        title: translate('userManagementError') || 'Error',
        description: translate('userManagementCouldNotLoadData') || 'Could not load data',
        variant: 'destructive'
      });
    }
  };

  // Garantiza que exista un registro en smart-student-student-assignments por cada estudiante con courseId+sectionId
  const ensureStudentAssignmentsConsistency = (studentsList: Student[]) => {
  const existing: any[] = LocalStorageManager.getStudentAssignments();
    const keySet = new Set(existing.map(a => `${a.studentId}:${a.sectionId}`));
    const toAdd: any[] = [];

    for (const s of studentsList) {
      if (!s?.id || !s.courseId || !s.sectionId) continue;
      const key = `${s.id}:${s.sectionId}`;
      if (!keySet.has(key)) {
        toAdd.push({
          id: `sa-${s.id}-${s.sectionId}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          studentId: s.id,
          courseId: s.courseId,
          sectionId: s.sectionId,
          academicYear: (typeof (s as any).academicYear === 'number') ? (s as any).academicYear : (s?.createdAt ? new Date(s.createdAt).getFullYear() : undefined),
          isActive: true,
          assignedAt: new Date().toISOString(),
          source: 'user-management-auto'
        });
        keySet.add(key);
      }
    }

    if (toAdd.length > 0) {
      const next = [...existing, ...toAdd];
      // Guardado seguro y compacto
      try {
        const dedup = (() => {
          const map = new Map<string, any>();
          for (const a of next) {
            if (!a || !a.studentId || !a.sectionId) continue;
            const y = typeof a?.academicYear === 'number' ? a.academicYear : (a?.assignedAt ? new Date(a.assignedAt).getFullYear() : undefined);
            const key = `${a.studentId}|${a.sectionId}|${y ?? ''}`;
            const prev = map.get(key);
            if (!prev) { map.set(key, a); continue; }
            const prevTime = new Date(prev.assignedAt || prev.createdAt || 0).getTime();
            const curTime = new Date(a.assignedAt || a.createdAt || 0).getTime();
            if (curTime >= prevTime) map.set(key, a);
          }
          return Array.from(map.values());
        })();
        const compact = dedup.map(a => ({
          id: a.id,
          studentId: a.studentId,
          courseId: a.courseId,
          sectionId: a.sectionId,
          academicYear: a.academicYear,
          isActive: a.isActive !== false,
          assignedAt: a.assignedAt || new Date().toISOString(),
          source: a.source || 'auto'
        }));
        try {
          LocalStorageManager.setStudentAssignments(compact);
        } catch (e) {
          console.error('[ensureStudentAssignmentsConsistency] Error al guardar asignaciones:', e);
        }
      } catch (err: any) {
        console.error('[ensureStudentAssignmentsConsistency] Error guardando asignaciones compactadas:', err);
      }
      // Recalcular contadores de secciones si la automatización está disponible
      try {
        const result = EducationAutomation.recalculateSectionCounts?.(translate);
        if (result?.success) {
          const updatedSections = LocalStorageManager.getSections();
          setSections(updatedSections);
        }
      } catch {}

      // Notificar a otros módulos para refrescar
      window.dispatchEvent(new CustomEvent('studentAssignmentsChanged', {
        detail: { action: 'auto-ensure', added: toAdd.length, timestamp: new Date().toISOString() }
      }));
    }
  };

  // Auto-generate credentials when name changes
  useEffect(() => {
    if (autoGenerateCredentials && userForm.name.trim()) {
      const username = UsernameGenerator.generateFromName(userForm.name, userForm.role);
      const password = UsernameGenerator.generateRandomPassword();
      
      setUserForm(prev => ({
        ...prev,
        username,
        password,
        confirmPassword: password
      }));
    }
  }, [userForm.name, userForm.role, autoGenerateCredentials]);

  // Get sections for selected course
  const getAvailableSections = () => {
    if (!userForm.courseId) return [];
    return sections.filter(s => s.courseId === userForm.courseId);
  };

  // Get all available subjects for teachers (from all courses)
  const getAvailableSubjects = () => {
    return getAllAvailableSubjects();
  };  // Handle subject selection for teachers
  const handleSubjectToggle = (subjectName: string) => {
    setSelectedSubjects(prev => {
      if (prev.includes(subjectName)) {
        return prev.filter(s => s !== subjectName);
      } else {
        return [...prev, subjectName];
      }
    });
  };

  // Validate form
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    // Name validation
    if (!userForm.name.trim()) {
      errors.name = translate('userManagementNameRequired') || 'El nombre es requerido';
    } else if (!FormValidation.validateName(userForm.name)) {
      errors.name = translate('userManagementNameInvalid') || 'El nombre debe tener al menos 2 caracteres y solo letras';
    }

    // Username validation
    if (!userForm.username.trim()) {
      errors.username = translate('userManagementUsernameRequired') || 'El nombre de usuario es requerido';
    } else if (!FormValidation.validateUsername(userForm.username)) {
      errors.username = translate('userManagementUsernameInvalid') || 'El usuario debe tener 3-20 caracteres alfanuméricos';
    } else {
      // Check if username exists
      const allUsers = [...students, ...teachers, ...administrators];
      const existingUser = allUsers.find(u => 
        u.username === userForm.username && (!editingUser || u.id !== editingUser.id)
      );
      if (existingUser) {
        errors.username = translate('userManagementUsernameExists') || 'Este nombre de usuario ya existe';
      }
    }

    // Email validation (optional)
    if (userForm.email.trim()) {
      // Only validate format if email is provided
      if (!FormValidation.validateEmail(userForm.email)) {
        errors.email = translate('userManagementEmailInvalid') || 'El formato del email no es válido';
      } else {
        // Check if email exists
        const allUsers = [...students, ...teachers, ...administrators];
        const existingUser = allUsers.find(u => 
          u.email === userForm.email && (!editingUser || u.id !== editingUser.id)
        );
        if (existingUser) {
          errors.email = translate('userManagementEmailExists') || 'Este email ya está registrado';
        }
      }
    }

    // RUT validation (required for all users)
    const cleanRut = userForm.rut.trim();
    if (!cleanRut) {
      errors.rut = translate('userManagementRutRequired') || 'El RUT es requerido';
    } else if (!validateRut(cleanRut)) {
      errors.rut = translate('userManagementRutInvalid') || 'RUT inválido';
    }

    // Password validation (only for new users)
    if (!editingUser) {
      if (!userForm.password) {
        errors.password = translate('userManagementPasswordRequired') || 'La contraseña es requerida';
      } else {
        const passwordValidation = FormValidation.validatePassword(userForm.password);
        if (!passwordValidation.isValid) {
          errors.password = passwordValidation.errors[0];
        }
      }

      if (userForm.password !== userForm.confirmPassword) {
        errors.confirmPassword = translate('userManagementPasswordsNoMatch') || 'Las contraseñas no coinciden';
      }
    }

    // Student-specific validations
    if (userForm.role === 'student') {
      if (!userForm.courseId) {
        errors.courseId = translate('userManagementCourseRequiredForStudents') || 'El curso es requerido para estudiantes';
      }
      if (!userForm.sectionId) {
        errors.sectionId = translate('userManagementSectionRequiredForStudents') || 'La sección es requerida para estudiantes';
      }
    }

    // Teacher-specific validations
    if (userForm.role === 'teacher') {
      if (selectedSubjects.length === 0) {
        errors.subjects = translate('userManagementSelectSubjectForTeacher') || 'Selecciona al menos una asignatura para el profesor';
      }
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle user creation/update
  const handleSaveUser = async () => {
    if (!validateForm()) {
      toast({
        title: translate('userManagementValidationError') || 'Validation error',
        description: translate('userManagementFixFormErrors') || 'Please fix the errors in the form',
        variant: 'destructive'
      });
      return;
    }

    setIsLoading(true);
    try {
      if (editingUser) {
        await handleUpdateUser();
      } else {
        await handleCreateUser();
      }
    } catch (error) {
      toast({
        title: translate('userManagementError') || 'Error',
        description: translate('userManagementCouldNotSaveUser') || 'Could not save user',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateUser = async () => {
    const baseUser = {
      id: crypto.randomUUID(),
      username: userForm.username.trim(),
      name: userForm.name.trim(),
      email: userForm.email.trim(),
  rut: userForm.rut.trim(),
      role: userForm.role,
      isActive: true,
  academicYear: year,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    if (userForm.role === 'student') {
      const newStudent: Student = {
        ...baseUser,
        uniqueCode: EducationCodeGenerator.generateStudentCode(),
        role: 'student',
        courseId: userForm.courseId,
        sectionId: userForm.sectionId
      };

      const updatedStudents = [...students, newStudent];
      setStudents(updatedStudents);
      LocalStorageManager.setStudents(updatedStudents);

      // Disparar evento para notificar cambios en estudiantes
      window.dispatchEvent(new CustomEvent('studentAssignmentsChanged'));

      // Update section student count
      const updatedSections = sections.map(s => 
        s.id === userForm.sectionId 
          ? { ...s, studentCount: s.studentCount + 1 }
          : s
      );
      setSections(updatedSections);
      LocalStorageManager.setSections(updatedSections);

    } else if (userForm.role === 'teacher') {
      const newTeacher: Teacher = {
        ...baseUser,
        uniqueCode: EducationCodeGenerator.generateTeacherCode(),
        role: 'teacher',
        assignedSections: [],
        selectedSubjects: [...selectedSubjects]
      };

  const updatedTeachers = [...teachers, newTeacher];
  setTeachers(updatedTeachers);
  LocalStorageManager.setTeachers(updatedTeachers);
  // Notificar a Asignaciones que hay profesores nuevos para el año activo
  try { window.dispatchEvent(new CustomEvent('usersUpdated', { detail: { action: 'teachers-changed', year } })); } catch {}
    } else if (userForm.role === 'admin') {
      const newAdmin = {
        ...baseUser,
        uniqueCode: EducationCodeGenerator.generateAdminCode(),
        role: 'admin',
        displayName: userForm.name.trim(),
        activeCourses: [], // Admin has access to all courses
        password: userForm.password
      };

      const updatedAdministrators = [...administrators, newAdmin];
      setAdministrators(updatedAdministrators);
      localStorage.setItem('smart-student-administrators', JSON.stringify(updatedAdministrators));
    }

    // Also save to main users array (for backward compatibility)
  const allUsers = LocalStorageManager.getUsers();
    const newUserForMain = {
      ...baseUser,
      password: userForm.password // In a real app, this should be hashed
    };
    const updatedAllUsers = [...allUsers, newUserForMain];
  LocalStorageManager.setUsers(updatedAllUsers);

    // 🔄 Disparar evento de sincronización para estudiantes específicos
    window.dispatchEvent(new CustomEvent('usersUpdated', {
      detail: { 
        action: 'create', 
        userType: userForm.role,
        timestamp: new Date().toISOString() 
      }
    }));

    // Si es un estudiante, disparar evento específico
    if (userForm.role === 'student') {
      window.dispatchEvent(new CustomEvent('studentAssignmentsUpdated', {
        detail: { 
          action: 'create', 
          source: 'user-management',
          timestamp: new Date().toISOString() 
        }
      }));
    }

    resetForm();
    setShowUserDialog(false);

    toast({
      title: translate('userManagementSuccess') || 'Success',
      description: `${
        userForm.role === 'student' ? translate('userManagementStudent') || 'Student' : 
        userForm.role === 'teacher' ? translate('userManagementTeacher') || 'Teacher' : 
        translate('userManagementAdministrator') || 'Administrator'
      } ${translate('userManagementCreatedSuccessfully') || 'created successfully'}`,
      variant: 'default'
    });
  };

  const handleUpdateUser = async () => {
    if (!editingUser) return;

    const updatedUserData = {
      ...editingUser,
      username: userForm.username.trim(),
      name: userForm.name.trim(),
      email: userForm.email.trim(),
  rut: userForm.rut.trim(),
      updatedAt: new Date()
    };

    // Update password if provided
    if (userForm.password) {
      // In a real app, password should be hashed
    }

    if (editingUser.role === 'student') {
      const studentData = updatedUserData as Student;
      
      // Update course/section if changed
      if (userForm.courseId !== studentData.courseId || userForm.sectionId !== studentData.sectionId) {
        // Update student's course and section
        studentData.courseId = userForm.courseId;
        studentData.sectionId = userForm.sectionId;

        // Update student data
        const updatedStudents = students.map(s => 
          s.id === editingUser.id ? studentData : s
        );
        setStudents(updatedStudents);
        LocalStorageManager.setStudents(updatedStudents);

        // Recalculate section counts automatically
        const recalculateResult = EducationAutomation.recalculateSectionCounts(translate);
        if (recalculateResult.success) {
          // Reload sections with updated counts
          const updatedSections = LocalStorageManager.getSections();
          setSections(updatedSections);
        }

        // Disparar evento para notificar cambios en estudiantes
        window.dispatchEvent(new CustomEvent('studentAssignmentsChanged'));
      } else {
        // If no section change, just update the student
        const updatedStudents = students.map(s => 
          s.id === editingUser.id ? studentData : s
        );
        setStudents(updatedStudents);
        LocalStorageManager.setStudents(updatedStudents);

        // Disparar evento para notificar cambios en estudiantes
        window.dispatchEvent(new CustomEvent('studentAssignmentsChanged'));
      }
    } else if (editingUser.role === 'teacher') {
      // Update teacher data
      const teacherData = updatedUserData as Teacher;
      teacherData.preferredCourseId = userForm.courseId;
      teacherData.selectedSubjects = [...selectedSubjects];
      
      const updatedTeachers = teachers.map(t => 
        t.id === editingUser.id ? teacherData : t
      );
  setTeachers(updatedTeachers);
  LocalStorageManager.setTeachers(updatedTeachers);
  // Notificar a Asignaciones que hay actualización de profesores
  try { window.dispatchEvent(new CustomEvent('usersUpdated', { detail: { action: 'teachers-changed', year } })); } catch {}
    } else if (editingUser.role === 'admin') {
      // Update administrator data
      const adminData = {
        ...updatedUserData,
        displayName: userForm.name.trim()
      };
      
      const updatedAdministrators = administrators.map(a => 
        a.id === editingUser.id ? adminData : a
      );
      setAdministrators(updatedAdministrators);
    }

    // Update main users array
  const allUsers = LocalStorageManager.getUsers();
    const updatedAllUsers = allUsers.map((u: any) => 
      u.username === editingUser.username 
        ? { ...u, ...updatedUserData }
        : u
    );
  LocalStorageManager.setUsers(updatedAllUsers);

    // 🔄 Disparar evento de sincronización para estudiantes específicos
    window.dispatchEvent(new CustomEvent('usersUpdated', {
      detail: { 
        action: 'update', 
        userType: editingUser.role,
        timestamp: new Date().toISOString() 
      }
    }));

    // Si es un estudiante, disparar evento específico
    if (editingUser.role === 'student') {
      window.dispatchEvent(new CustomEvent('studentAssignmentsUpdated', {
        detail: { 
          action: 'update', 
          source: 'user-management',
          timestamp: new Date().toISOString() 
        }
      }));
    }

    resetForm();
    setShowUserDialog(false);

    toast({
      title: translate('userManagementSuccess') || 'Success',
      description: translate('userManagementUserUpdatedSuccessfully') || 'User updated successfully',
      variant: 'default'
    });
  };

  const handleDeleteUser = (user: Student | Teacher | any) => {
    try {
      if (user.role === 'student') {
        const student = user as Student;
        
        // Decrease section student count
        if (student.sectionId) {
          const updatedSections = sections.map(s => 
            s.id === student.sectionId 
              ? { ...s, studentCount: Math.max(0, s.studentCount - 1) }
              : s
          );
          setSections(updatedSections);
          LocalStorageManager.setSections(updatedSections);
        }

        const updatedStudents = students.filter(s => s.id !== user.id);
        setStudents(updatedStudents);
        LocalStorageManager.setStudents(updatedStudents);

        // Disparar evento para notificar cambios en estudiantes
        window.dispatchEvent(new CustomEvent('studentAssignmentsChanged'));
      } else if (user.role === 'teacher') {
        const updatedTeachers = teachers.filter(t => t.id !== user.id);
        setTeachers(updatedTeachers);
        LocalStorageManager.setTeachers(updatedTeachers);
      } else if (user.role === 'admin') {
        const updatedAdministrators = administrators.filter(a => a.id !== user.id);
        setAdministrators(updatedAdministrators);
      }

      // Remove from main users array
  const allUsers = LocalStorageManager.getUsers();
      const updatedAllUsers = allUsers.filter((u: any) => u.username !== user.username);
  LocalStorageManager.setUsers(updatedAllUsers);

      // 🔄 Disparar evento de sincronización para estudiantes específicos
      window.dispatchEvent(new CustomEvent('usersUpdated', {
        detail: { 
          action: 'delete', 
          userType: user.role,
          timestamp: new Date().toISOString() 
        }
      }));

      // Si es un estudiante, disparar evento específico
      if (user.role === 'student') {
        window.dispatchEvent(new CustomEvent('studentAssignmentsUpdated', {
          detail: { 
            action: 'delete', 
            source: 'user-management',
            timestamp: new Date().toISOString() 
          }
        }));
      }

      toast({
        title: translate('userManagementSuccess') || 'Success',
        description: translate('userManagementUserDeletedSuccessfully') || 'User deleted successfully',
        variant: 'default'
      });
    } catch (error) {
      toast({
        title: translate('userManagementError') || 'Error',
        description: translate('userManagementCouldNotDeleteUser') || 'Could not delete user',
        variant: 'destructive'
      });
    }
  };

  const resetForm = () => {
    setUserForm({
      username: '',
      name: '',
  rut: '',
      email: '',
      password: '',
      confirmPassword: '',
      role: 'student',
      courseId: '',
      sectionId: ''
    });
    setSelectedSubjects([]);
    setValidationErrors({});
    setEditingUser(null);
    setAutoGenerateCredentials(true);
  };

  const openEditDialog = (user: Student | Teacher | any) => {
    setEditingUser(user);
    setUserForm({
      username: user.username,
      name: user.name || user.displayName,
  rut: (user as any).rut || '',
      email: user.email,
      password: '', // Always empty when editing
      confirmPassword: '', // Always empty when editing
      role: user.role,
      courseId: user.role === 'student' ? (user as Student).courseId || '' : '',
      sectionId: user.role === 'student' ? (user as Student).sectionId || '' : ''
    });
    
    // Load selected subjects for teachers
    if (user.role === 'teacher') {
      setSelectedSubjects((user as Teacher).selectedSubjects || []);
    } else {
      setSelectedSubjects([]);
    }
    
    setAutoGenerateCredentials(false); // Never auto-generate when editing
    setShowUserDialog(true);
  };

  const getCourseAndSectionName = (student: Student) => {
    const course = courses.find(c => c.id === student.courseId);
    const section = sections.find(s => s.id === student.sectionId);
    return {
  courseName: course?.name || (translate('userManagementNoCourseAssigned') || 'Sin curso asignado'),
  sectionName: section?.name || (translate('userManagementNoSectionAssigned') || 'Sin sección asignada')
    };
  };

  const getTeacherCourseInfo = (teacher: Teacher) => {
    // Obtener asignaciones de la pestaña Asignaciones
    const teacherAssignments = JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]');
    const teacherAssignmentsList = teacherAssignments.filter((assignment: any) => assignment.teacherId === teacher.id);
    
    if (teacherAssignmentsList.length > 0) {
      // Obtener información de las secciones asignadas agrupadas por sección
      const sectionAssignments = teacherAssignmentsList.reduce((acc: any, assignment: any) => {
        const section = sections.find(s => s.id === assignment.sectionId);
        const course = section ? courses.find(c => c.id === section.courseId) : null;
        
        if (section && course) {
          const sectionKey = `${course.name} - ${section.name}`;
          if (!acc[sectionKey]) {
            acc[sectionKey] = {
              courseName: course.name,
              sectionName: section.name,
              subjects: []
            };
          }
          acc[sectionKey].subjects.push(assignment.subjectName);
        }
        return acc;
      }, {});
      
      const assignedSectionNames = Object.keys(sectionAssignments);
      
      return {
        courseName: assignedSectionNames.length > 0 
          ? assignedSectionNames.join(', ')
          : (translate('userManagementNoSectionAssigned') || 'Sin sección asignada'),
        courseLevel: null,
        subjects: teacher.selectedSubjects || [],
        assignments: sectionAssignments,
        hasAssignments: assignedSectionNames.length > 0
      };
    }
    
    // Fallback a la implementación anterior si no hay asignaciones
    const course = courses.find(c => c.id === teacher.preferredCourseId);
    return {
      courseName: course?.name || (translate('userManagementNoCourseAssigned') || 'Sin curso asignado'),
      courseLevel: course?.level || null,
      subjects: teacher.selectedSubjects || [],
      assignments: {},
      hasAssignments: false
    };
  };

  // Function to get role badge colors (matching configuration)
  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      case 'teacher': return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'student': return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    }
  };

  // Function to get role icons
  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'admin': return <Crown className="w-3 h-3 mr-1" />;
      case 'teacher': return <Shield className="w-3 h-3 mr-1" />;
      case 'student': return <GraduationCap className="w-3 h-3 mr-1" />;
      default: return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center">
            <Users className="w-6 h-6 mr-2 text-blue-500" />
            {translate('userManagementMainTitle') || 'Gestión de Usuarios'}
          </h2>
          <p className="text-muted-foreground">
            {translate('userManagementCreateAndManage') || 'Crea y administra estudiantes y profesores'}
          </p>
        </div>
        
        <div className="flex flex-wrap gap-2 items-center">
          {/* Selector de Año Académico a la derecha */}
          <div className="flex items-center gap-2 mr-2">
            <Label className="text-sm" htmlFor="year-select-um">{translate('calendarYear') || 'Año'}</Label>
            <Select
              value={String(year)}
              onValueChange={(v) => {
                const y = parseInt(v, 10);
                setYear(!Number.isNaN(y) ? y : new Date().getFullYear());
              }}
            >
              <SelectTrigger id="year-select-um" className="w-[110px]">
                <SelectValue placeholder={String(year)} />
              </SelectTrigger>
              <SelectContent>
                {calendarYears.map((y) => (
                  <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button 
            onClick={() => { resetForm(); setUserForm(prev => ({ ...prev, role: 'student' })); setShowUserDialog(true); }}
            className="bg-blue-500 hover:bg-blue-600 dark:bg-white dark:text-black dark:hover:bg-white/90"
          >
            <UserPlus className="w-4 h-4 mr-2" />
            {translate('userManagementNewUser') || 'Nuevo Usuario'}
          </Button>
          <UserFormDialog
            open={showUserDialog}
            onOpenChange={setShowUserDialog}
            form={{
              name: userForm.name,
              rut: userForm.rut,
              email: userForm.email,
              username: userForm.username,
              password: userForm.password,
              confirmPassword: userForm.confirmPassword,
              role: userForm.role,
              autoGenerate: autoGenerateCredentials,
              courseId: userForm.courseId,
              sectionId: userForm.sectionId,
              selectedSubjects: selectedSubjects,
            }}
            setForm={(updater) => {
              setUserForm(prev => {
                const withSel: any = { ...prev, selectedSubjects };
                const next: any = updater(withSel);
                if (JSON.stringify(next.selectedSubjects || []) !== JSON.stringify(selectedSubjects)) {
                  setSelectedSubjects(next.selectedSubjects || []);
                }
                const { selectedSubjects: _omit, section, ...rest } = next;
                return { ...prev, ...rest };
              });
            }}
            validationErrors={validationErrors}
            onSubmit={handleSaveUser}
            isEditing={!!editingUser}
            availableCourses={courses}
            availableSections={sections}
            availableSubjects={getAllAvailableSubjects()}
            showAutoGenerate={!editingUser}
            autoGenerateChecked={autoGenerateCredentials}
            onToggleAutoGenerate={(checked) => setAutoGenerateCredentials(checked)}
          />
        </div>
      </div>

      {/* Statistics Cards */}
      {(() => {
        // Listas filtradas por año
        const filteredStudents = students.filter(s => isInYear(s as any, year));
        const filteredTeachers = teachers.filter(t => isInYear(t as any, year));
        const filteredAdmins = administrators.filter(a => isInYear(a as any, year));
        return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center">
              <GraduationCap className="w-4 h-4 mr-2" />
              {translate('userManagementStudents') || 'Estudiantes'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{filteredStudents.length}</div>
            <div className="text-xs text-muted-foreground mt-1">
              {filteredStudents.filter(s => s.isActive).length} {translate('userManagementActive') || 'activos'}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center">
              <Users className="w-4 h-4 mr-2" />
              {translate('userManagementTeachers') || 'Profesores'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{filteredTeachers.length}</div>
            <div className="text-xs text-muted-foreground mt-1">
              {filteredTeachers.filter(t => t.isActive).length} {translate('userManagementActive') || 'activos'}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center">
              <Shield className="w-4 h-4 mr-2" />
              {translate('userManagementAdministrators') || 'Administradores'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{filteredAdmins.length}</div>
            <div className="text-xs text-muted-foreground mt-1">
              {filteredAdmins.filter(a => a.isActive !== false).length} {translate('userManagementActive') || 'activos'}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              {translate('userManagementTotalUsers') || 'Total Usuarios'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{filteredStudents.length + filteredTeachers.length + filteredAdmins.length}</div>
            <div className="text-xs text-muted-foreground mt-1">
              {translate('userManagementInTheSystem') || 'En el sistema'}
            </div>
          </CardContent>
        </Card>
      </div>
        );
      })()}

      {/* Students Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <GraduationCap className="w-5 h-5 mr-2" />
            {translate('userManagementStudents') || 'Estudiantes'} ({students.filter(s => isInYear(s as any, year)).length})
          </CardTitle>
        </CardHeader>
        <CardContent>
      {students.filter(s => isInYear(s as any, year)).length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <GraduationCap className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>{translate('userManagementNoStudentsRegistered') || 'No hay estudiantes registrados'}</p>
            </div>
          ) : (
            <div className="space-y-2">
        {students.filter(s => isInYear(s as any, year)).map(student => {
                const { courseName, sectionName } = getCourseAndSectionName(student);
                
                return (
                  <div
                    key={student.id}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <div>
                          <h4 className="font-medium">{student.name}</h4>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <span>@{student.username}</span>
                            <span>•</span>
                            <span>{student.email}</span>
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge variant="outline" className="text-xs">
                              {student.uniqueCode}
                            </Badge>
                            <Badge className={`text-xs ${getRoleColor('student')}`}>
                              {getRoleIcon('student')}
                              {translate('userManagementStudent') || 'Estudiante'}
                            </Badge>
                            <Badge variant="secondary" className="text-xs">
                              {courseName} - {sectionName}
                            </Badge>
                            {!student.isActive && (
                              <Badge variant="destructive" className="text-xs">
                                {translate('statusInactive') || 'Inactivo'}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openEditDialog(student)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50 transition-colors"
                      >
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteUser(student)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Teachers Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Users className="w-5 h-5 mr-2" />
            {translate('userManagementTeachers') || 'Profesores'} ({teachers.filter(t => isInYear(t as any, year)).length})
          </CardTitle>
        </CardHeader>
        <CardContent>
      {teachers.filter(t => isInYear(t as any, year)).length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>{translate('userManagementNoTeachersRegistered') || 'No hay profesores registrados'}</p>
            </div>
          ) : (
            <div className="space-y-2">
        {teachers.filter(t => isInYear(t as any, year)).map(teacher => {
                const teacherInfo = getTeacherCourseInfo(teacher);
                return (
                <div
                  key={teacher.id}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <div>
                        <h4 className="font-medium">{teacher.name}</h4>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <span>@{teacher.username}</span>
                          <span>•</span>
                          <span>{teacher.email}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-xs">
                            {teacher.uniqueCode}
                          </Badge>
                          <Badge className={`text-xs ${getRoleColor('teacher')}`}>
                            {getRoleIcon('teacher')}
                            {translate('userManagementTeacher') || 'Profesor'}
                          </Badge>
              {teacherInfo.hasAssignments ? (
                            <Badge variant="default" className="text-xs bg-green-500 hover:bg-green-600">
                <CheckCircle className="w-3 h-3 mr-1" />
                {translate('statusAssigned') || 'Asignado'}
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-xs bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200">
                <AlertTriangle className="w-3 h-3 mr-1" />
                {translate('statusUnassigned') || 'No asignado'}
                            </Badge>
                          )}
                          {!teacher.isActive && (
                            <Badge variant="destructive" className="text-xs">
                              {translate('statusInactive') || 'Inactivo'}
                            </Badge>
                          )}
                        </div>
                        
                        {/* Mostrar asignaciones específicas si las hay */}
                        {teacherInfo.hasAssignments && (
                          <div className="mt-2 space-y-2">
                            {Object.entries(teacherInfo.assignments).map(([sectionKey, info]: [string, any]) => (
                              <div key={sectionKey} className="flex flex-wrap items-center gap-2">
                                {/* Badge del curso y sección */}
                                <Badge variant="outline" className="text-xs font-semibold bg-blue-50 text-blue-700 border-blue-200">
                                  {info.courseName} - {info.sectionName}
                                </Badge>
                                
                                {/* Badges de las asignaturas */}
                                <div className="flex flex-wrap gap-1">
                                  {info.subjects.map((subjectName: string) => {
                                    const subjectColor = getAllAvailableSubjects()
                                      .find(s => s.name === subjectName);
                                    return (
                                      <Badge
                                        key={`${sectionKey}-${subjectName}`}
                                        className="text-xs font-bold border-0 px-2 py-1"
                                        style={{
                                          backgroundColor: subjectColor?.bgColor || '#e5e7eb',
                                          color: subjectColor?.textColor || '#374151'
                                        }}
                                        title={subjectName}
                                      >
                                        {subjectColor?.abbreviation || subjectName.substring(0, 3).toUpperCase()}
                                      </Badge>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                        
                        {/* Subject badges */}
            {teacherInfo.subjects.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
              <span className="text-xs text-muted-foreground mr-1">{translate('userManagementTrainedIn') || 'Capacitado en:'}</span>
                            {teacherInfo.subjects.map(subjectName => {
                              const subjectColor = getAllAvailableSubjects()
                                .find(s => s.name === subjectName);
                              return (
                                <Badge
                                  key={subjectName}
                                  className="text-xs font-bold border-0 px-2 py-1"
                                  style={{
                                    backgroundColor: subjectColor?.bgColor || '#e5e7eb',
                                    color: subjectColor?.textColor || '#374151'
                                  }}
                                  title={subjectName}
                                >
                                  {subjectColor?.abbreviation || subjectName.substring(0, 3).toUpperCase()}
                                </Badge>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openEditDialog(teacher)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 transition-colors"
                    >
                      <Edit2 className="w-4 h-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteUser(teacher)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Administrators Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Shield className="w-5 h-5 mr-2" />
            {translate('userManagementAdministrators') || 'Administradores'} ({administrators.filter(a => isInYear(a as any, year)).length})
          </CardTitle>
        </CardHeader>
        <CardContent>
      {administrators.filter(a => isInYear(a as any, year)).length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Shield className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>{translate('userManagementNoAdministratorsRegistered') || 'No hay administradores registrados'}</p>
            </div>
          ) : (
            <div className="space-y-2">
        {administrators.filter(a => isInYear(a as any, year)).map(admin => (
                <div
                  key={admin.id}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <div>
                        <h4 className="font-medium">{admin.name || admin.displayName}</h4>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <span>@{admin.username}</span>
                          <span>•</span>
                          <span>{admin.email}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          {admin.uniqueCode && (
                            <Badge variant="outline" className="text-xs">
                              {admin.uniqueCode}
                            </Badge>
                          )}
                          <Badge className={`text-xs ${getRoleColor('admin')}`}>
                            {getRoleIcon('admin')}
                            {translate('userManagementAdministrator') || 'Administrador'}
                          </Badge>
                          {admin.isActive === false && (
                            <Badge variant="destructive" className="text-xs">
                              Inactivo
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openEditDialog(admin)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 transition-colors"
                    >
                      <Edit2 className="w-4 h-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteUser(admin)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
