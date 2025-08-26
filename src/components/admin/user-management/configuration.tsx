"use client";

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/language-context';
import {
  Settings as SettingsIcon,
  Users,
  Shield,
  Database,
  Key,
  RefreshCw,
  Download,
  Upload,
  AlertTriangle,
  CheckCircle,
  UserPlus,
  GraduationCap,
  Crown,
  Mail,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { LocalStorageManager, UsernameGenerator, EducationCodeGenerator, EducationAutomation } from '@/lib/education-utils';
import { getGradingConfig } from '@/lib/grading';
import { getAllAvailableSubjects, SubjectColor } from '@/lib/subjects-colors';
import { SystemConfig } from '@/types/education';
import { validateRut, cleanRut } from '@/lib/rut';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { UserFormDialog } from './UserFormDialog';

export default function Configuration() {
  const { toast } = useToast();
  const { translate } = useLanguage();
  const t = (key: string, fallback?: string) => {
    const v = translate(key);
    return v === key ? (fallback ?? key) : v;
  };
  const [config, setConfig] = useState<SystemConfig>({
    allowMultipleTeachersPerSubject: false,
  maxStudentsPerSection: 45,
    autoGenerateUsernames: true,
  defaultPasswordLength: 8,
  grading: undefined
  });
  const [isLoading, setIsLoading] = useState(false);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [showCreateUserDialog, setShowCreateUserDialog] = useState(false);
  // Nuevo: confirmación de importación dentro del proyecto (no Chrome)
  const [showImportConfirmDialog, setShowImportConfirmDialog] = useState(false);
  const [pendingImportData, setPendingImportData] = useState<any | null>(null);
  const [pendingImportInput, setPendingImportInput] = useState<HTMLInputElement | null>(null);
  const [refreshUsers, setRefreshUsers] = useState(0); // State to trigger user list refresh
  // Estado para carga masiva por Excel
  const [isExcelProcessing, setIsExcelProcessing] = useState(false);
  // Resumen visible del último resultado de importación por Excel
  const [excelImportSummary, setExcelImportSummary] = useState<{
    admins: number;
    teachers: number;
    students: number;
    errors: number;
    errorMessages?: string[];
  academicYear?: number;
    timestamp: string;
  } | null>(null);
  // Control de ventana emergente para el resumen de carga Excel
  const [showExcelSummaryDialog, setShowExcelSummaryDialog] = useState(false);
  // Año académico activo para filtrar información mostrada en esta pestaña
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [calendarYears, setCalendarYears] = useState<number[]>([]);
  // Forzar re-render de estadísticas al cambiar datos
  const [statsRefreshKey, setStatsRefreshKey] = useState(0);

  // Form state for creating new user
  const [createUserFormData, setCreateUserFormData] = useState({
    name: '',
    email: '',
    role: 'student' as 'student' | 'teacher' | 'admin',
  rut: '',
    username: '',
    password: '',
    confirmPassword: '',
    autoGenerate: true,
    courseId: '',
    section: '',
    subject: '',
    selectedSubjects: [] as string[]
  });

  // Data states for form dropdowns
  const [availableCourses, setAvailableCourses] = useState<any[]>([]);
  const [availableSections, setAvailableSections] = useState<any[]>([]);
  const [availableSubjects, setAvailableSubjects] = useState<any[]>([]);

  // Load configuration on component mount
  useEffect(() => {
    loadConfiguration();
  }, []);

  // Cargar/persistir año y recolectar años disponibles (admin-calendar-*)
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
      if (!e.key) return;
      if (e.key.startsWith('admin-calendar-')) loadCalendarYears();
      if (e.key === 'admin-last-bulk-year') {
        const y = e.newValue ? parseInt(String(e.newValue), 10) : NaN;
        if (!Number.isNaN(y)) setYear(y);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Refrescar tarjetas al recibir eventos de cambios (importaciones, asignaciones, etc.) y sincronizar año
  useEffect(() => {
    const handler = () => {
      try {
        const last = localStorage.getItem('admin-last-bulk-year');
        const y = last ? parseInt(last, 10) : NaN;
        if (!Number.isNaN(y)) setYear(y);
      } catch {}
      setStatsRefreshKey((k) => k + 1);
    };
    window.addEventListener('usersUpdated', handler);
    window.addEventListener('studentAssignmentsChanged', handler);
    window.addEventListener('teacherAssignmentsChanged', handler);
    window.addEventListener('coursesChanged', handler);
    window.addEventListener('sectionsChanged', handler);
    return () => {
      window.removeEventListener('usersUpdated', handler);
      window.removeEventListener('studentAssignmentsChanged', handler);
      window.removeEventListener('teacherAssignmentsChanged', handler);
      window.removeEventListener('coursesChanged', handler);
      window.removeEventListener('sectionsChanged', handler);
    };
  }, []);

  useEffect(() => {
    try { localStorage.setItem('admin-last-bulk-year', String(year)); } catch {}
  // Mantener sincronizado el selector de carga masiva con el filtro de año
  try { setBulkYear(year); } catch {}
  }, [year]);

  // ✅ NUEVO: Cargar scripts de corrección dinámica automáticamente
  useEffect(() => {
    const cargarScriptsCorrecion = async () => {
      console.log('🚀 [CONFIGURACIÓN ADMIN] Cargando sistema de corrección dinámica...');
      
      try {
        // Verificar si ya están cargados los scripts
        if (typeof window.regenerarAsignacionesDinamicas !== 'function' ||
            typeof window.exportarBBDDConAsignaciones !== 'function' ||
            typeof window.validarAsignacionesManualmente !== 'function') {
          
          console.log('📥 [CARGA AUTOMÁTICA] Cargando scripts de corrección...');
          
          // Cargar script principal de solución completa
          const scriptSolucion = document.createElement('script');
          scriptSolucion.src = '/solucion-completa-ejecutar.js';
          scriptSolucion.onerror = () => {
            console.warn('⚠️ [CARGA] No se pudo cargar desde archivo, ejecutando funciones básicas...');
            crearFuncionesBasicasCorrecion();
          };
          document.head.appendChild(scriptSolucion);
          
          // Esperar a que se cargue
          await new Promise(resolve => setTimeout(resolve, 2000));
          
          if (typeof window.regenerarAsignacionesDinamicas === 'function') {
            console.log('✅ [CARGA EXITOSA] Sistema de corrección dinámica cargado');
          } else {
            console.log('⚠️ [FALLBACK] Creando funciones básicas de corrección...');
            crearFuncionesBasicasCorrecion();
          }
        } else {
          console.log('✅ [YA CARGADO] Sistema de corrección ya disponible');
        }
      } catch (error) {
        console.error('❌ [ERROR CARGA] Error cargando scripts:', error);
        crearFuncionesBasicasCorrecion();
      }
    };
    
    // Cargar scripts después de un pequeño delay para asegurar que el DOM esté listo
    setTimeout(cargarScriptsCorrecion, 1000);
  }, []);

  // Exportar datos del año actual (usuarios, profesores, admins, cursos, secciones, asignaciones)
  const handleExportYearData = () => {
    try {
      const activeYear = year;
  const users = LocalStorageManager.getUsers();
  const students = LocalStorageManager.getStudents();
      const teachers = JSON.parse(localStorage.getItem('smart-student-teachers') || '[]');
      const admins = JSON.parse(localStorage.getItem('smart-student-administrators') || '[]');
      const courses = LocalStorageManager.getCourses();
      const sections = LocalStorageManager.getSections();
  const studentAssignments = LocalStorageManager.getStudentAssignments();
      const teacherAssignments = JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]');

      const filterByYear = (arr: any[]) => (arr || []).filter((x: any) =>
        typeof x?.academicYear === 'number' ? x.academicYear === activeYear : (x?.createdAt ? new Date(x.createdAt).getFullYear() === activeYear : true)
      );

      const payload = {
        meta: { exportedAt: new Date().toISOString(), academicYear: activeYear },
        users: filterByYear(users),
        students: filterByYear(students),
        teachers: filterByYear(teachers),
        administrators: filterByYear(admins),
        courses: filterByYear(courses),
        sections: filterByYear(sections),
        studentAssignments: filterByYear(studentAssignments),
        teacherAssignments: filterByYear(teacherAssignments)
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `smartstudent-datos-${activeYear}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      toast({ title: t('exportSuccess', 'Exportación lista'), description: `Descargando datos del año ${activeYear}` });
    } catch (e) {
      toast({ title: t('error', 'Error'), description: t('exportFailed', 'No se pudo exportar la información'), variant: 'destructive' });
    }
  };

  // ✅ NUEVA FUNCIÓN: Crear funciones básicas de corrección si no se pueden cargar los scripts
  const crearFuncionesBasicasCorrecion = () => {
    console.log('🔧 [FUNCIONES BÁSICAS] Creando funciones de corrección básicas...');
    
    // Función básica de regeneración
    if (typeof window.regenerarAsignacionesDinamicas !== 'function') {
      window.regenerarAsignacionesDinamicas = function() {
        try {
          const usuarios = LocalStorageManager.getUsers();
          const cursos = JSON.parse(localStorage.getItem('smart-student-courses') || '[]');
          const secciones = JSON.parse(localStorage.getItem('smart-student-sections') || '[]');
          
          const estudiantes = usuarios.filter((u: any) => u.role === 'student' || u.role === 'estudiante');
          const asignaciones: any[] = [];
          
          estudiantes.forEach((estudiante: any) => {
            if (estudiante.courseId && estudiante.sectionId) {
              asignaciones.push({
                id: `${estudiante.id}-${estudiante.sectionId}-${Date.now()}-${Math.random()}`,
                studentId: estudiante.id,
                courseId: estudiante.courseId,
                sectionId: estudiante.sectionId,
                assignedAt: new Date().toISOString(),
                isActive: true
              });
            }
          });
          
          safeSetStudentAssignments(asignaciones);
          
          return {
            exito: true,
            asignacionesCreadas: asignaciones.length,
            mensaje: 'Corrección básica aplicada'
          };
        } catch (error) {
          return {
            exito: false,
            asignacionesCreadas: 0,
            mensaje: 'Error en corrección básica'
          };
        }
      };
    }
    
    // Función básica de validación
    if (typeof window.validarAsignacionesManualmente !== 'function') {
      window.validarAsignacionesManualmente = function() {
        try {
          const usuarios = LocalStorageManager.getUsers();
          const asignaciones = LocalStorageManager.getStudentAssignments();
          
          const estudiantes = usuarios.filter((u: any) => u.role === 'student' || u.role === 'estudiante');
          const problemas = [];
          
          const estudiantesSinAsignacion = estudiantes.filter((e: any) => 
            !asignaciones.some((a: any) => a.studentId === e.id)
          );
          
          if (estudiantesSinAsignacion.length > 0) {
            problemas.push({
              tipo: 'Estudiantes sin asignación',
              cantidad: estudiantesSinAsignacion.length
            });
          }
          
          return {
            esValido: problemas.length === 0,
            problemas,
            estadisticas: {
              usuarios: usuarios.length,
              estudiantes: estudiantes.length,
              asignaciones: asignaciones.length
            }
          };
        } catch (error) {
          return {
            esValido: false,
            problemas: [{ tipo: 'Error de validación', cantidad: 1 }],
            estadisticas: {}
          };
        }
      };
    }
    
    console.log('✅ [FUNCIONES BÁSICAS] Funciones básicas de corrección creadas');
  };

  // Utilidad: guardado seguro en localStorage con control de cuota y compactación
  const safeSetStudentAssignments = (assignments: any[]) => {
    try {
      return LocalStorageManager.setStudentAssignments(assignments);
    } catch (e) {
      console.error('safeSetStudentAssignments error:', e);
      return false;
    }
  };

  const loadConfiguration = () => {
    try {
      const storedConfig = LocalStorageManager.getConfig();
      if (Object.keys(storedConfig).length > 0) {
        setConfig({ ...config, ...storedConfig });
      }
      // Asegurar que grading tenga defaults visibles en UI
      try {
        const g = getGradingConfig();
        setConfig(prev => ({ ...prev, grading: { ...g } } as any));
      } catch {}
      
      // Load available options for form dropdowns
      const courses = LocalStorageManager.getCourses();
      const sections = LocalStorageManager.getSections();
      const subjects = LocalStorageManager.getSubjects();
      
      // Get subjects with colors from the subjects-colors library
      const subjectsWithColors = getAllAvailableSubjects();
      
      setAvailableCourses(courses);
      setAvailableSections(sections);
      setAvailableSubjects(subjectsWithColors);
    } catch (error) {
      console.error('Error loading configuration:', error);
    }
  };

  const saveConfiguration = async () => {
    setIsLoading(true);
    try {
      LocalStorageManager.setConfig(config);
      
      // Update section max capacity in all existing sections
  const sections = LocalStorageManager.getSections();
  const updatedSections = sections.map((section: any) => ({
        ...section,
        maxStudents: config.maxStudentsPerSection
      }));
      LocalStorageManager.setSections(updatedSections);

      // Notificar guardado exitoso
      toast({
        title: translate('configSavedTitle') || 'Configuration Saved',
        description: translate('configSavedDescription') || 'Changes have been applied successfully and section capacities have been updated',
        variant: 'default',
      });
    } catch (error) {
      toast({
        title: translate('error') || 'Error',
        description: translate('configSaveErrorDescription') || 'No se pudo guardar la configuración',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const getSystemStatistics = () => {
    try {
  const students = LocalStorageManager.getStudents();
      const teachers = LocalStorageManager.getTeachers();
      const courses = LocalStorageManager.getCourses();
      const sections = LocalStorageManager.getSections();
      const subjects = LocalStorageManager.getSubjects();
      const assignments = LocalStorageManager.getAssignments();
      
      // Obtener datos adicionales
      const administrators = JSON.parse(localStorage.getItem('smart-student-administrators') || '[]');
      const teacherAssignments = JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]');
      
      const isInYear = (obj: any) => {
        if (typeof obj?.academicYear === 'number') return obj.academicYear === year;
        if (obj?.createdAt) {
          const d = new Date(obj.createdAt);
          if (!isNaN(d.getTime())) return d.getFullYear() === year;
        }
        // Estricto: si no hay metadatos de año, no contar
        return false;
      };
  const fStudents = students.filter(isInYear);
  const fTeachers = teachers.filter(isInYear);
  const fAdmins = administrators.filter(isInYear);
  const fAssignments = (assignments || []).filter((a: any) => a.isActive && isInYear(a));
  const fTeacherAssignments = (teacherAssignments || []).filter(isInYear);
  // Filtrar estructura académica por el año seleccionado
  const fCourses = courses.filter(isInYear);
  const fSections = sections.filter(isInYear);
  const fSubjects = subjects.filter(isInYear);

      return {
        totalUsers: fStudents.length + fTeachers.length + fAdmins.length,
        students: fStudents.length,
        teachers: fTeachers.length,
        administrators: fAdmins.length,
        courses: fCourses.length,
        sections: fSections.length,
        subjects: fSubjects.length,
        assignments: fAssignments.length,
        teacherAssignments: fTeacherAssignments.length,
        assignedStudents: fStudents.filter((s: any) => s.courseId && s.sectionId).length,
        assignedTeachers: fTeachers.filter((t: any) => t.assignedSections && t.assignedSections.length > 0).length
      };
    } catch (error) {
      return {
        totalUsers: 0, students: 0, teachers: 0, administrators: 0, courses: 0, 
        sections: 0, subjects: 0, assignments: 0, teacherAssignments: 0,
        assignedStudents: 0, assignedTeachers: 0
      };
    }
  };

  // ✅ Helper: obtener todas las configuraciones del Calendario Admin desde localStorage
  const getAllAdminCalendarConfigs = () => {
    const configs: Record<string, any> = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('admin-calendar-')) {
          const year = key.replace('admin-calendar-', '');
          const raw = localStorage.getItem(key);
          if (!raw) continue;
          try {
            configs[year] = JSON.parse(raw);
          } catch {
            // Si no es JSON válido, guardar como string crudo
            configs[year] = raw;
          }
        }
      }
    } catch (e) {
      console.warn('No se pudieron leer configuraciones del calendario admin:', e);
    }
    return configs;
  };

  // ✅ Helper: recolectar todas las pruebas creadas por profesores (por usuario) desde localStorage
  const collectAllTestsByUser = () => {
    const prefix = 'smart-student-tests';
    const out: Record<string, any[]> = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        if (key === prefix || key.startsWith(prefix + '_')) {
          try {
            const arr = JSON.parse(localStorage.getItem(key) || '[]');
            if (Array.isArray(arr)) out[key] = arr;
          } catch {
            // ignorar
          }
        }
      }
    } catch (e) {
      console.warn('[EXPORT] No se pudieron recolectar pruebas por usuario:', e);
    }
    return out;
  };

  // ✅ Helper: recolectar historial de revisión de pruebas por testId
  const collectAllTestReviews = () => {
    const prefix = 'smart-student-test-reviews_';
    const out: Record<string, any[]> = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        if (key.startsWith(prefix)) {
          try {
            const arr = JSON.parse(localStorage.getItem(key) || '[]');
            if (Array.isArray(arr)) out[key] = arr;
          } catch {
            // ignorar
          }
        }
      }
    } catch (e) {
      console.warn('[EXPORT] No se pudieron recolectar historiales de revisión:', e);
    }
    return out;
  };

  // ✅ Helper: recolectar presentaciones (slides) compartidas por profesor por usuario
  // Estructura: { 'smart-student-slides-<username>': SlideItem[] (solo shared:true y con courseId/sectionId) }
  const collectAllSharedSlidesByUser = () => {
    const prefix = 'smart-student-slides-';
    const out: Record<string, any[]> = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        if (key.startsWith(prefix)) {
          try {
            const arr = JSON.parse(localStorage.getItem(key) || '[]');
            if (Array.isArray(arr)) {
              const shared = arr.filter((it: any) => it && it.shared === true && it.courseId && it.sectionId);
              if (shared.length > 0) out[key] = shared;
            }
          } catch {
            // ignorar
          }
        }
      }
    } catch (e) {
      console.warn('[EXPORT] No se pudieron recolectar presentaciones compartidas:', e);
    }
    return out;
  };

  // ✅ Helper: filtrar comunicaciones creadas por profesores y dirigidas a estudiantes/curso-sección
  const collectTeacherCommunications = () => {
    try {
      const all = JSON.parse(localStorage.getItem('smart-student-communications') || '[]');
      if (!Array.isArray(all)) return [] as any[];
      const teachers = LocalStorageManager.getTeachers() || [];
      const teacherIds = new Set((teachers || []).map((t: any) => t.id));
      const teacherUsernames = new Set((teachers || []).map((t: any) => t.username));
      const isTeacherSender = (c: any) => (
        (c && (teacherIds.has(c.senderId) || teacherIds.has(c.sender))) ||
        (c && (teacherUsernames.has(c.createdBy) || teacherUsernames.has(c.senderName)))
      );
      // Por diseño, las comunicaciones válidas son type 'course' o 'student'
      return all.filter((c: any) => (c && (c.type === 'course' || c.type === 'student') && isTeacherSender(c)));
    } catch (e) {
      console.warn('[EXPORT] No se pudieron recolectar comunicaciones:', e);
      return [] as any[];
    }
  };

  const exportSystemData = () => {
    try {
      console.log('🚀 [EXPORTACIÓN MEJORADA] Iniciando exportación con corrección de asignaciones...');
      
      // ✅ PASO 1: Aplicar corrección dinámica antes de exportar
      if (typeof window.regenerarAsignacionesDinamicas === 'function') {
        console.log('🔄 [PRE-EXPORTACIÓN] Aplicando corrección dinámica...');
        window.regenerarAsignacionesDinamicas();
      }
      
      // ✅ PASO 2: Usar sistema de exportación mejorada si está disponible
      if (typeof window.exportarBBDDConAsignaciones === 'function') {
        console.log('📦 [EXPORTACIÓN AVANZADA] Usando sistema mejorado de exportación...');
        const resultado = window.exportarBBDDConAsignaciones();
        
        if (resultado.exito) {
          toast({
            title: translate('configExportSuccessTitle') || 'Exportación exitosa',
            description: `Base de datos exportada con asignaciones incluidas. Archivo: ${resultado.archivo}`,
            variant: 'default'
          });
          return;
        } else {
          console.warn('⚠️ [EXPORTACIÓN] Error en sistema avanzado, usando método básico...');
        }
      }
      
      // ✅ PASO 3: Método de exportación básica mejorada (fallback)
      console.log('📦 [EXPORTACIÓN BÁSICA] Usando exportación básica mejorada...');
      
      // ✅ MEJORAR EXPORTACIÓN: Asegurar que todos los usuarios tengan campos completos
  const rawUsers = LocalStorageManager.getUsers();
      const exportUsers = rawUsers.map((user: any) => {
        // Garantizar que cada usuario exportado tenga TODOS los campos necesarios para login
        return {
          // Campos obligatorios para login
          id: user.id || crypto.randomUUID(),
          username: user.username || user.name || `user_${Date.now()}_${Math.random()}`,
          password: user.password || '1234',
          role: user.role || 'student',
          displayName: user.displayName || user.name || 'Usuario Sin Nombre',
          activeCourses: Array.isArray(user.activeCourses) ? user.activeCourses : 
                        (user.role === 'admin' ? [] : ['4to Básico']),
          email: user.email || `${user.username || user.name}@example.com`,
          isActive: user.isActive !== undefined ? user.isActive : true,
          createdAt: user.createdAt || new Date().toISOString(),
          updatedAt: user.updatedAt || new Date().toISOString(),
          
          // Preservar campos adicionales del usuario original
          ...(user.name && { name: user.name }),
          ...(user.assignedTeachers && { assignedTeachers: user.assignedTeachers }),
          ...(user.teachingAssignments && { teachingAssignments: user.teachingAssignments }),
          ...(user.uniqueCode && { uniqueCode: user.uniqueCode }),
          ...(user.courseId && { courseId: user.courseId }),
          ...(user.sectionId && { sectionId: user.sectionId }),
          ...(user.selectedSubjects && { selectedSubjects: user.selectedSubjects }),
          ...(user.assignedSections && { assignedSections: user.assignedSections }),
          ...(user.subjects && { subjects: user.subjects }),
          ...(user.section && { section: user.section })
        };
      });

      console.log('📦 [EXPORTACIÓN] Usuarios preparados con campos completos:', exportUsers.length);

  // ✅ Incluir configuraciones del Calendario Admin por año
  const calendarConfigs = getAllAdminCalendarConfigs();
  const calendarYears = Object.keys(calendarConfigs);

  // Incluir semestres académicos globales, si existen
  let semesters: any = null;
  try { semesters = JSON.parse(localStorage.getItem('smart-student-semesters') || 'null'); } catch { semesters = null; }

  const data = {
        courses: LocalStorageManager.getCourses(),
        sections: LocalStorageManager.getSections(),
        subjects: LocalStorageManager.getSubjects(),
        students: LocalStorageManager.getStudents(),
        teachers: LocalStorageManager.getTeachers(),
        assignments: LocalStorageManager.getAssignments(),
        config: LocalStorageManager.getConfig(),
        // Agregar usuarios administradores
        administrators: JSON.parse(localStorage.getItem('smart-student-administrators') || '[]'),
        // Agregar asignaciones de profesores a cursos-secciones
        teacherAssignments: JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]'),
  // ✅ NUEVA CARACTERÍSTICA: Incluir asignaciones de estudiantes
  studentAssignments: LocalStorageManager.getStudentAssignments(),
        // ✅ NUEVO: Incluir tareas/evaluaciones/comentarios/notificaciones/resultados/ asistencia
        tasks: JSON.parse(localStorage.getItem('smart-student-tasks') || '[]'),
        taskComments: JSON.parse(localStorage.getItem('smart-student-task-comments') || '[]'),
        taskNotifications: JSON.parse(localStorage.getItem('smart-student-task-notifications') || '[]'),
  evaluations: JSON.parse(localStorage.getItem('smart-student-evaluations') || '[]'),
        attendance: JSON.parse(localStorage.getItem('smart-student-attendance') || '[]'),
  // ✅ NUEVO: Incluir configuraciones del calendario admin por año
        calendarConfigs,
  // ✅ NUEVO: Incluir semestres académicos (1er y 2º)
  // Mantener compatibilidad: exportar en la clave "semesters" (fallback UI) y también en
  // el formato de exportación avanzada bajo "smart-student-semesters" si el importador lo usa.
  semesters,
  'smart-student-semesters': semesters,
        // ✅ NUEVO: Comunicaciones creadas por profesores dirigidas a estudiantes/curso-sección
        communications: collectTeacherCommunications(),
        // ✅ NUEVO: Presentaciones compartidas por profesor (solo shared, por usuario)
        slidesByUser: collectAllSharedSlidesByUser(),
        // ✅ NUEVO: Incluir pruebas por profesor/usuario, historiales y notas de pruebas
  testsByUser: collectAllTestsByUser(),
  testReviews: collectAllTestReviews(),
        // ✅ USUARIOS PRINCIPALES CON CAMPOS COMPLETOS PARA LOGIN
        users: exportUsers,
        // ✅ METADATOS DE CORRECCIÓN DINÁMICA
        metadatos: {
          version: '2.2.0',
          tipoExportacion: 'completa-con-asignaciones',
          fechaExportacion: new Date().toISOString(),
          includeAsignaciones: true,
          sistemaCorreccionDinamica: typeof window.regenerarAsignacionesDinamicas === 'function',
          // ✅ Calendarios incluidos
          calendarYears,
          calendarConfigsCount: calendarYears.length,
          includeTests: true,
          includeGrades: false,
          includeCommunications: true,
          includeSlidesByUser: true
        },
        exportDate: new Date().toISOString(),
        version: '2.4' // Actualizado: se incluyen comunicaciones y presentaciones compartidas
      };

      const dataStr = JSON.stringify(data, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      
      const link = document.createElement('a');
      link.href = URL.createObjectURL(dataBlob);
      link.download = `smart-student-backup-${new Date().toISOString().split('T')[0]}.json`;
      link.click();

      toast({
        title: translate('configExportSuccessTitle') || 'Exportación exitosa',
        description: translate('configExportSuccessDescription') || 'Datos exportados con campos completos para login. La importación será automática.',
        variant: 'default'
      });
    } catch (error) {
      toast({
        title: translate('configExportErrorTitle') || 'Error en exportación',
        description: translate('configExportErrorDescription') || 'No se pudieron exportar los datos',
        variant: 'destructive'
      });
    }
  };

  // Extraer lógica principal de importación para reutilizarla desde el modal
  const performImport = (importedData: any, inputEl?: HTMLInputElement | null) => {
    try {
      console.log('📥 [IMPORTACIÓN] Aplicando datos importados (modal del proyecto)...');

      // 1) Intentar flujo avanzado si está disponible
      if (typeof window.importarDesdeAdmin === 'function' && inputEl) {
        console.log('📦 [IMPORTACIÓN AVANZADA] Usando importarDesdeAdmin(input)');
        window.importarDesdeAdmin(inputEl);
        // Notificar inmediatamente a otros módulos; el importador avanzado puede recargar
        try {
          window.dispatchEvent(new CustomEvent('usersUpdated', { detail: { action: 'import-start', source: 'admin-config' } }));
          window.dispatchEvent(new CustomEvent('studentAssignmentsChanged', { detail: { action: 'import-start' } }));
        } catch {}
        return;
      }

      // 2) Crear respaldo antes de importar
      console.log('💾 [RESPALDO] Creando respaldo de seguridad...');
      const respaldoSeguridad = {
        timestamp: new Date().toISOString(),
  'smart-student-users': LocalStorageManager.getUsers(),
  'smart-student-student-assignments': LocalStorageManager.getStudentAssignments(),
        'smart-student-teacher-assignments': JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]'),
        'smart-student-semesters': JSON.parse(localStorage.getItem('smart-student-semesters') || 'null'),
        'calendarConfigs': (function() {
          const out: Record<string, any> = {};
          try {
            for (let i = 0; i < localStorage.length; i++) {
              const k = localStorage.key(i);
              if (k && k.startsWith('admin-calendar-')) {
                const raw = localStorage.getItem(k);
                if (!raw) continue;
                const year = k.replace('admin-calendar-', '');
                try { out[year] = JSON.parse(raw); } catch { out[year] = raw; }
              }
            }
          } catch {}
          return out;
        })()
      };
      localStorage.setItem('smart-student-backup-importacion', JSON.stringify(respaldoSeguridad));

      // 3) Importar colecciones base
      LocalStorageManager.setCourses(importedData.courses || []);
      LocalStorageManager.setSections(importedData.sections || []);
      LocalStorageManager.setSubjects(importedData.subjects || []);
      LocalStorageManager.setStudents(importedData.students || []);
      LocalStorageManager.setTeachers(importedData.teachers || []);
      LocalStorageManager.setAssignments(importedData.assignments || []);

      // Config
      if (importedData.config) {
        LocalStorageManager.setConfig(importedData.config);
        setConfig({ ...config, ...importedData.config });
      }

      // Calendario admin
      if (importedData.calendarConfigs && typeof importedData.calendarConfigs === 'object') {
        console.log('📅 [CALENDARIO] Restaurando configuraciones de calendario admin por año...');
        try {
          let restoredCount = 0;
          Object.entries(importedData.calendarConfigs).forEach(([year, cfg]) => {
            try {
              const y = String(year).trim();
              if (!/^[0-9]{4}$/.test(y)) return;
              const key = `admin-calendar-${y}`;
              const value = typeof cfg === 'string' ? cfg : JSON.stringify(cfg);
              localStorage.setItem(key, value);
              restoredCount++;
            } catch (e) {
              console.warn('No se pudo restaurar configuración de calendario para año', year, e);
            }
          });
          console.log(`📅 [CALENDARIO] Años restaurados: ${restoredCount}`);
        } catch (e) {
          console.warn('Error restaurando configuraciones de calendario admin:', e);
        }
      }

      // Semestres
      const importedSemesters = importedData['smart-student-semesters'] || importedData.semesters;
      if (importedSemesters) {
        try {
          localStorage.setItem('smart-student-semesters', JSON.stringify(importedSemesters));
          console.log('📚 [SEMESTRES] Restaurados semestres académicos');
        } catch (e) {
          console.warn('No se pudieron restaurar los semestres académicos:', e);
        }
      }

      // Administradores y asignaciones de profesores
      if (importedData.administrators) {
        localStorage.setItem('smart-student-administrators', JSON.stringify(importedData.administrators));
      }
      if (importedData.teacherAssignments) {
        localStorage.setItem('smart-student-teacher-assignments', JSON.stringify(importedData.teacherAssignments));
      }

      // Asignaciones de estudiantes
      if (importedData.studentAssignments) {
  safeSetStudentAssignments(importedData.studentAssignments);
      }

      // Colecciones adicionales
      if (importedData.tasks) localStorage.setItem('smart-student-tasks', JSON.stringify(importedData.tasks));
      if (importedData.taskComments) localStorage.setItem('smart-student-task-comments', JSON.stringify(importedData.taskComments));
      if (importedData.taskNotifications) localStorage.setItem('smart-student-task-notifications', JSON.stringify(importedData.taskNotifications));
      if (importedData.evaluations) localStorage.setItem('smart-student-evaluations', JSON.stringify(importedData.evaluations));
      if (importedData.attendance) localStorage.setItem('smart-student-attendance', JSON.stringify(importedData.attendance));

      // ✅ NUEVO: Comunicaciones de profesores a estudiantes/curso-sección
      if (Array.isArray(importedData.communications)) {
        try {
          localStorage.setItem('smart-student-communications', JSON.stringify(importedData.communications));
        } catch (e) {
          console.warn('No se pudieron restaurar las comunicaciones:', e);
        }
      }

      // ✅ NUEVO: Presentaciones por usuario (solo compartidas)
      if (importedData.slidesByUser && typeof importedData.slidesByUser === 'object') {
        try {
          Object.entries(importedData.slidesByUser as Record<string, any[]>).forEach(([key, arr]) => {
            if (!key || !Array.isArray(arr)) return;
            if (key.startsWith('smart-student-slides-')) {
              // Mezclar con existentes (si los hay) preservando no compartidas del entorno destino
              try {
                const existingRaw = localStorage.getItem(key);
                const existing = existingRaw ? JSON.parse(existingRaw) : [];
                const merged = Array.isArray(existing)
                  ? [
                      ...existing, // mantiene borradores locales/no compartidos
                      ...arr.filter((s: any) => s && s.shared === true && !existing.some((e: any) => e.id === s.id))
                    ]
                  : arr;
                localStorage.setItem(key, JSON.stringify(merged));
              } catch {
                localStorage.setItem(key, JSON.stringify(arr));
              }
            }
          });
        } catch (e) {
          console.warn('No se pudieron restaurar presentaciones por usuario:', e);
        }
      }

      // Pruebas y revisiones
      if (importedData.testsByUser && typeof importedData.testsByUser === 'object') {
        try {
          Object.entries(importedData.testsByUser as Record<string, any[]>).forEach(([key, arr]) => {
            if (!key || !Array.isArray(arr)) return;
            if (key === 'smart-student-tests' || key.startsWith('smart-student-tests_')) {
              localStorage.setItem(key, JSON.stringify(arr));
            }
          });
        } catch (e) {
          console.warn('No se pudieron restaurar las pruebas por usuario:', e);
        }
      }
      if (importedData.testReviews && typeof importedData.testReviews === 'object') {
        try {
          Object.entries(importedData.testReviews as Record<string, any[]>).forEach(([key, arr]) => {
            if (!key || !Array.isArray(arr)) return;
            if (key.startsWith('smart-student-test-reviews_')) {
              localStorage.setItem(key, JSON.stringify(arr));
            }
          });
        } catch (e) {
          console.warn('No se pudieron restaurar historiales de revisión:', e);
        }
      }

      // Consolidar usuarios
      if (importedData.users) {
        const consolidatedUsers = [...(importedData.users || [])];
        if (importedData.students) {
          importedData.students.forEach((student: any) => {
            const exists = consolidatedUsers.find((u: any) => u.username === student.username || u.name === student.name);
            if (!exists) consolidatedUsers.push({ ...student, role: 'student' });
          });
        }
        if (importedData.teachers) {
          importedData.teachers.forEach((teacher: any) => {
            const exists = consolidatedUsers.find((u: any) => u.username === teacher.username || u.name === teacher.name);
            if (!exists) consolidatedUsers.push({ ...teacher, role: 'teacher' });
          });
        }
        if (importedData.administrators) {
          importedData.administrators.forEach((admin: any) => {
            const exists = consolidatedUsers.find((u: any) => u.username === admin.username || u.name === admin.name);
            if (!exists) consolidatedUsers.push({ ...admin, role: 'admin' });
          });
        }

        const repairedUsers = consolidatedUsers.map((user: any, index: number) => ({
          id: user.id || crypto.randomUUID(),
          username: user.username || user.name || `imported_user_${Date.now()}_${index}`,
          password: user.password || '1234',
          role: user.role || 'student',
          displayName: user.displayName || user.name || `Usuario Importado ${index + 1}`,
          activeCourses: Array.isArray(user.activeCourses) ? user.activeCourses : (user.role === 'admin' ? [] : ['4to Básico']),
          email: user.email || `${user.username || user.name || `user${index}`}@example.com`,
          isActive: user.isActive !== undefined ? user.isActive : true,
          createdAt: user.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          ...(user.name && { name: user.name }),
          ...(user.assignedTeachers && { assignedTeachers: user.assignedTeachers }),
          ...(user.teachingAssignments && { teachingAssignments: user.teachingAssignments }),
          ...(user.uniqueCode && { uniqueCode: user.uniqueCode }),
          ...(user.courseId && { courseId: user.courseId }),
          ...(user.sectionId && { sectionId: user.sectionId }),
          ...(user.selectedSubjects && { selectedSubjects: user.selectedSubjects }),
          ...(user.assignedSections && { assignedSections: user.assignedSections }),
          ...(user.subjects && { subjects: user.subjects }),
          ...(user.section && { section: user.section })
        }));
  LocalStorageManager.setUsers(repairedUsers);
      }

      // Validación/corrección post-importación
      console.log('🔍 [POST-IMPORTACIÓN] Ejecutando validación y corrección automática...');
      setTimeout(() => {
  const asignacionesEstudiantes = LocalStorageManager.getStudentAssignments();
        if (asignacionesEstudiantes.length === 0) {
          if (typeof window.regenerarAsignacionesDinamicas === 'function') {
            const resultado = window.regenerarAsignacionesDinamicas();
            if (resultado.exito) {
              toast({ title: 'Corrección aplicada', description: `Asignaciones de estudiantes corregidas automáticamente: ${resultado.asignacionesCreadas} asignaciones`, variant: 'default' });
            }
          } else {
            aplicarCorreccionBasicaPostImportacion();
          }
        } else if (typeof window.validarAsignacionesManualmente === 'function') {
          const validacion = window.validarAsignacionesManualmente();
          if (!validacion.esValido && typeof window.regenerarAsignacionesDinamicas === 'function') {
            window.regenerarAsignacionesDinamicas();
          }
        }

        // Despachar eventos para que otras pestañas recarguen sus datos
        try {
          window.dispatchEvent(new CustomEvent('usersUpdated', { detail: { action: 'import-complete', source: 'admin-config' } }));
          window.dispatchEvent(new CustomEvent('studentAssignmentsChanged', { detail: { action: 'import-complete' } }));
        } catch {}
      }, 2000);

      toast({
        title: translate('configImportSuccessTitle') || 'Importación exitosa',
        description: 'Datos importados con asignaciones aplicadas automáticamente. Sistema validado y corregido.',
        variant: 'default'
      });

  // Recargar para aplicar datos (fallback); los eventos ya fueron emitidos
  setTimeout(() => { try { window.location.reload(); } catch {} }, 3000);
    } catch (error) {
      toast({
        title: translate('configImportErrorTitle') || 'Error en importación',
        description: translate('configImportErrorDescription') || 'No se pudieron importar los datos. Verifica el formato del archivo.',
        variant: 'destructive'
      });
    }
  };

  const handleImportData = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        console.log('🚀 [IMPORTACIÓN MEJORADA] Iniciando importación con aplicación automática de asignaciones...');
        
        const importedData = JSON.parse(e.target?.result as string);
        
        // Validate structure
        if (!importedData.version || !importedData.courses) {
          throw new Error(translate('configInvalidFileFormat') || 'Formato de archivo inválido');
        }
        // Abrir modal del proyecto para confirmar
        setPendingImportData(importedData);
        setPendingImportInput(event.target as HTMLInputElement);
        setShowImportConfirmDialog(true);
      } catch (error) {
        toast({
          title: translate('configImportErrorTitle') || 'Error en importación',
          description: translate('configImportErrorDescription') || 'No se pudieron importar los datos. Verifica el formato del archivo.',
          variant: 'destructive'
        });
      }
    };

    reader.readAsText(file);
    // No limpiar aún: se limpiará al confirmar/cancelar en el modal
  };

  // ✅ NUEVA FUNCIÓN: Aplicar corrección básica post-importación
  const aplicarCorreccionBasicaPostImportacion = () => {
    try {
      console.log('🔧 [CORRECCIÓN POST-IMPORTACIÓN] Aplicando corrección básica...');
      
  const usuarios = LocalStorageManager.getUsers();
      const cursos = JSON.parse(localStorage.getItem('smart-student-courses') || '[]');
      const secciones = JSON.parse(localStorage.getItem('smart-student-sections') || '[]');
      
      const estudiantes = usuarios.filter((u: any) => u.role === 'student' || u.role === 'estudiante');
      const asignacionesBasicas: any[] = [];
      
      estudiantes.forEach((estudiante: any) => {
        let cursoAsignado: any = null;
        let seccionAsignada: any = null;
        
        // Usar información existente del estudiante
        if (estudiante.courseId && estudiante.sectionId) {
          cursoAsignado = cursos.find((c: any) => c.id === estudiante.courseId);
          seccionAsignada = secciones.find((s: any) => s.id === estudiante.sectionId);
        } else if (estudiante.activeCourses && estudiante.activeCourses.length > 0) {
          const nombreCurso = estudiante.activeCourses[0];
          cursoAsignado = cursos.find((c: any) => 
            c.name === nombreCurso || c.name.includes(nombreCurso.split(' ')[0])
          );
          if (cursoAsignado) {
            const seccionesCurso = secciones.filter((s: any) => s.courseId === cursoAsignado.id);
            seccionAsignada = seccionesCurso[0];
          }
        } else if (cursos.length > 0) {
          cursoAsignado = cursos[0];
          const seccionesCurso = secciones.filter((s: any) => s.courseId === cursoAsignado.id);
          seccionAsignada = seccionesCurso[0];
        }
        
        if (cursoAsignado && seccionAsignada) {
          asignacionesBasicas.push({
            id: `${estudiante.id}-${seccionAsignada.id}-${Date.now()}-${Math.random()}`,
            studentId: estudiante.id,
            courseId: cursoAsignado.id,
            sectionId: seccionAsignada.id,
            assignedAt: new Date().toISOString(),
            isActive: true
          });
        }
      });
      
      if (asignacionesBasicas.length > 0) {
  safeSetStudentAssignments(asignacionesBasicas);
        console.log(`✅ [CORRECCIÓN POST-IMPORTACIÓN] ${asignacionesBasicas.length} asignaciones básicas creadas`);
        
        toast({
          title: 'Corrección aplicada',
          description: `${asignacionesBasicas.length} asignaciones de estudiantes creadas automáticamente`,
          variant: 'default'
        });
      }
      
    } catch (error) {
      console.error('❌ [ERROR CORRECCIÓN] Error en corrección post-importación:', error);
    }
  };

  // ==========================
  // 📥 CARGA MASIVA POR EXCEL
  // ==========================
  const downloadUsersExcelTemplate = async () => {
    try {
      const XLSX = await import('xlsx');
      const headers = ['role','name','rut','email','username','password','course','section','subjects'];
      const example = [
        ['student','Juan Pérez','12345678-9','juan@example.com','','','1ro Básico','A',''],
  // Para profesores usa abreviaturas: MAT, LEN, HIST, CIEN, etc.
  ['teacher','Ana López','11111111-1','ana@example.com','','','','','MAT, LEN'],
        ['admin','Admin Colegio','99999999-9','admin@example.com','admin','','','','']
      ];
      const aoa = [headers, ...example];
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Users');
      XLSX.writeFile(wb, 'users-template.xlsx');
    } catch (e) {
      toast({
        title: translate('configExportErrorTitle') || 'Error en exportación',
        description: 'No se pudo generar la plantilla Excel',
        variant: 'destructive'
      });
    }
  };

  // ==========================
  // 👩‍🏫 CARGA MASIVA ASIGNACIONES PROFESORES (EXCEL)
  // ==========================
  const downloadTeacherAssignmentsTemplate = async () => {
    try {
      const XLSX = await import('xlsx');
      const headers = ['teacherUsername','teacherEmail','course','section','subjects'];
      const example = [
        // Asignar profesor a una sección específica con materias
        ['ana', 'ana@example.com', '4to Básico', 'A', 'MAT, LEN'],
        // Asignar profesor a todas las secciones del curso (dejar section en blanco)
        ['carlos', 'carlos@example.com', '5to Básico', '', 'HIST']
      ];
      const aoa = [headers, ...example];
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Assignments');
      XLSX.writeFile(wb, 'teacher-assignments-template.xlsx');
    } catch (e) {
      toast({
        title: translate('configExportErrorTitle') || 'Error',
        description: 'No se pudo generar la plantilla de asignaciones para profesores',
        variant: 'destructive'
      });
    }
  };

  // ==========================
  // 📝 CARGA MASIVA TAREAS/EVALUACIONES (EXCEL)
  // ==========================
  const downloadTasksEvaluationsTemplate = async () => {
    try {
      const XLSX = await import('xlsx');
      const headers = ['type','title','description','date','dueDate','course','section','subject','createdBy','maxScore','weight'];
      const example = [
        // Tarea para una sección específica
        ['tarea','Lectura capítulo 3','Responder preguntas','', '2025-09-05','4to Básico','A','LEN','ana','', '10'],
        // Evaluación para todas las secciones del curso (dejar section vacío)
        ['evaluacion','Prueba Matemáticas 1','','2025-09-10','', '4to Básico','', 'MAT','carlos','100','20']
      ];
      const aoa = [headers, ...example];
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'TasksEvaluations');
      XLSX.writeFile(wb, 'tasks-evaluations-template.xlsx');
    } catch (e) {
      toast({ title: 'Error', description: 'No se pudo generar la plantilla de tareas/evaluaciones', variant: 'destructive' });
    }
  };

  const handleBulkTasksEvaluationsUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const XLSX = await import('xlsx');
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

      const normalize = (s: string) => String(s || '')
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[\u00ba\u00b0]/g, '')
        .replace(/(\d+)\s*(ro|do|to)/g, '$1')
        .replace(/\s+/g, ' ').trim();
  const getByAliases = (obj: any, aliases: string[]) => {
        const key = Object.keys(obj).find(k => aliases.includes(k.trim().toLowerCase()));
        return key ? String(obj[key]).trim() : '';
      };

      const coursesAll: any[] = LocalStorageManager.getCourses();
      const sectionsAll: any[] = LocalStorageManager.getSections();
      const teachersAll: any[] = LocalStorageManager.getTeachers();
      const inYear = (x: any, y: number) => {
        const yy = typeof x?.academicYear === 'number' ? x.academicYear : (x?.createdAt ? new Date(x.createdAt).getFullYear() : undefined);
        return yy === y;
      };
      const courses: any[] = coursesAll.filter(c => inYear(c, bulkYear));
      const sections: any[] = sectionsAll.filter(s => inYear(s, bulkYear));
      const teachers: any[] = teachersAll.filter(t => inYear(t, bulkYear));
  const allUsers: any[] = LocalStorageManager.getUsers();

      const tasks: any[] = JSON.parse(localStorage.getItem('smart-student-tasks') || '[]');
      const evaluations: any[] = JSON.parse(localStorage.getItem('smart-student-evaluations') || '[]');

      const availableSubjectsAll = getAllAvailableSubjects();
      const abbrToName = new Map<string, string>();
      const nameToName = new Map<string, string>();
      const normNameToName = new Map<string, string>();
      availableSubjectsAll.forEach(s => {
        if (s.abbreviation) abbrToName.set(String(s.abbreviation).toLowerCase(), s.name);
        nameToName.set(s.name.toLowerCase(), s.name);
        normNameToName.set(normalize(s.name), s.name);
      });
      const subjectSynonyms: Record<string, string> = {
        'mat': 'mat','matematica': 'mat','matematicas': 'mat','matemáticas': 'mat',
        'len': 'len','leng': 'len','lenguaje': 'len','lengua': 'len',
        'his': 'his','hist': 'his','histo': 'his','historia': 'his',
        'cnt': 'cnt','cn': 'cnt','ciencias': 'cnt','ciencias naturales': 'cnt',
        'ing': 'ing','ingles': 'ing','inglés': 'ing',
        'efi': 'efi','educacion fisica': 'efi','educación física': 'efi','ed fisica': 'efi',
        'mus': 'mus','musica': 'mus','música': 'mus',
        'art': 'art','artes': 'art','artes visuales': 'art',
        'tec': 'tec','tecnologia': 'tec','tecnología': 'tec',
        'rel': 'rel','religion': 'rel','religión': 'rel'
      };
      const parseSubjectName = (val: string): string => {
        const key = normalize(val);
        const mapped = subjectSynonyms[key] || key;
        if (abbrToName.has(mapped)) return abbrToName.get(mapped)!;
        if (nameToName.has(mapped)) return nameToName.get(mapped)!;
        if (normNameToName.has(mapped)) return normNameToName.get(mapped)!;
        return '';
      };

      const userByUsername = new Map(allUsers.map((u: any) => [String(u.username || '').toLowerCase(), u]));
  const teacherByUsername = new Map(teachers.map((t: any) => [String(t.username || '').toLowerCase(), t]));
      const userByEmail = new Map(allUsers.map((u: any) => [String(u.email || '').toLowerCase(), u]));

      const typeMap: Record<string,string> = {
        'task':'task','tarea':'task','tareas':'task','homework':'task',
        'evaluation':'evaluation','evaluacion':'evaluation','evaluación':'evaluation','prueba':'evaluation','pruebas':'evaluation',
      };

      let createdTasks = 0;
      let createdEvaluations = 0;
      const errors: string[] = [];

      let rowIndex = 1;
      for (const row of rows) {
        rowIndex++;
        const typeRaw = getByAliases(row, ['type','tipo']);
        const type = typeMap[normalize(typeRaw)] || '';
        const title = getByAliases(row, ['title','titulo','título']);
        const description = getByAliases(row, ['description','descripcion','descripción']);
        const dateStr = getByAliases(row, ['date','fecha']) || '';
        const dueStr = getByAliases(row, ['due','duedate','fechaentrega']);
        const courseName = getByAliases(row, ['course','curso']);
        const sectionName = getByAliases(row, ['section','seccion','sección']);
        const subjectRaw = getByAliases(row, ['subject','asignatura']);
        const createdByRaw = getByAliases(row, ['createdby','creadopor','profesor','teacher']);
        const maxScoreRaw = getByAliases(row, ['maxscore','puntajemaximo']);
        const weightRaw = getByAliases(row, ['weight','ponderacion','ponderación']);

        if (!type || !title || !courseName) {
          errors.push(`Fila ${rowIndex}: faltan type/title/course`);
          continue;
        }

        const course = courses.find((c: any) => normalize(c.name) === normalize(courseName));
        if (!course) {
          errors.push(`Fila ${rowIndex}: curso no encontrado "${courseName}"`);
          continue;
        }
        const sectionsForCourse = sections.filter((s: any) => s.courseId === course.id);
        const targetSections = sectionName
          ? sectionsForCourse.filter((s: any) => normalize(s.name) === normalize(sectionName))
          : sectionsForCourse;
        if (targetSections.length === 0) {
          errors.push(`Fila ${rowIndex}: no hay secciones en curso ${course.name}`);
          continue;
        }

        const subjectName = subjectRaw ? parseSubjectName(subjectRaw) : '';
        let teacherUsername = '';
        if (createdByRaw) {
          const u = userByUsername.get(normalize(createdByRaw)) || userByEmail.get(normalize(createdByRaw));
          teacherUsername = u?.username || createdByRaw;
        }

        const makeDateISO = (s: string) => {
          const v = String(s || '').trim();
          if (!v) return undefined;
          const d = new Date(v);
          if (!isNaN(d.getTime())) return d.toISOString();
          // intentar formato YYYY-MM-DD
          const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
          if (m) return new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00`).toISOString();
          return undefined;
        };
        const dateISO = makeDateISO(dateStr);
        const dueISO = makeDateISO(dueStr);

        for (const sec of targetSections) {
          if (type === 'task') {
            const item = {
              id: `task-${course.id}-${sec.id}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
              title,
              description,
              courseId: course.id,
              sectionId: sec.id,
              subjectName: subjectName || undefined,
              createdBy: teacherUsername || undefined,
              createdAt: new Date().toISOString(),
              dueDate: dueISO,
              status: 'open'
            };
            tasks.push(item);
            createdTasks++;
          } else if (type === 'evaluation') {
            const maxScore = maxScoreRaw ? Number(maxScoreRaw) : undefined;
            const weight = weightRaw ? Number(weightRaw) : undefined;
            const item = {
              id: `eval-${course.id}-${sec.id}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
              title,
              description,
              courseId: course.id,
              sectionId: sec.id,
              subjectName: subjectName || undefined,
              createdBy: teacherUsername || undefined,
              createdAt: new Date().toISOString(),
              date: dateISO,
              maxScore,
              weight
            };
            evaluations.push(item);
            createdEvaluations++;
          }
        }
      }

      localStorage.setItem('smart-student-tasks', JSON.stringify(tasks));
      localStorage.setItem('smart-student-evaluations', JSON.stringify(evaluations));

      try {
        window.dispatchEvent(new CustomEvent('tasksChanged', { detail: { created: createdTasks } }));
        window.dispatchEvent(new CustomEvent('evaluationsChanged', { detail: { created: createdEvaluations } }));
      } catch {}

      toast({
        title: 'Carga completada',
        description: `Tareas: ${createdTasks}, Evaluaciones: ${createdEvaluations}. Errores: ${errors.length}`,
        variant: errors.length ? 'destructive' : 'default'
      });
      if (errors.length) console.warn('[TASKS/EVALUATIONS IMPORT] Detalles:', errors);

      event.target.value = '';
    } catch (e) {
      console.error('Error al importar tareas/evaluaciones:', e);
      toast({ title: 'Error al importar', description: 'Revisa el formato del archivo. Usa la plantilla recomendada.', variant: 'destructive' });
      try { event.target.value = ''; } catch {}
    }
  };

  // ==========================
  // 📋 CARGA MASIVA ASISTENCIA (EXCEL)
  // ==========================
  const downloadAttendanceTemplate = async () => {
    try {
      const XLSX = await import('xlsx');
      const headers = ['date','course','section','studentUsername','status','comment'];
      const example = [
        ['2025-09-01','4to Básico','A','felipe','present',''],
        ['2025-09-01','4to Básico','A','maria','absent','Licencia']
      ];
      const aoa = [headers, ...example];
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Attendance');
      XLSX.writeFile(wb, 'attendance-template.xlsx');
    } catch (e) {
      toast({ title: 'Error', description: 'No se pudo generar la plantilla de asistencia', variant: 'destructive' });
    }
  };

  const handleBulkAttendanceUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const XLSX = await import('xlsx');
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

      const normalize = (s: string) => String(s || '')
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[\u00ba\u00b0]/g, '')
        .replace(/(\d+)\s*(ro|do|to)/g, '$1')
        .replace(/\s+/g, ' ').trim();
      const getByAliases = (obj: any, aliases: string[]) => {
        const key = Object.keys(obj).find(k => aliases.includes(k.trim().toLowerCase()));
        return key ? String(obj[key]).trim() : '';
      };

      const courses: any[] = LocalStorageManager.getCourses();
      const sections: any[] = LocalStorageManager.getSections();
      const students: any[] = LocalStorageManager.getStudents();
      const attendance: any[] = JSON.parse(localStorage.getItem('smart-student-attendance') || '[]');

      const studentByUsername = new Map(students.map((s: any) => [String(s.username || '').toLowerCase(), s]));
      const statusMap: Record<string,string> = {
        'present':'present','presente':'present','p':'present',
        'absent':'absent','ausente':'absent','a':'absent',
        'late':'late','atraso':'late','tarde':'late','l':'late'
      };
      const makeDateISO = (s: string) => {
        const v = String(s || '').trim();
        if (!v) return undefined;
        const d = new Date(v);
        if (!isNaN(d.getTime())) return d.toISOString();
        const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (m) return new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00`).toISOString();
        return undefined;
      };

      let created = 0;
      const errors: string[] = [];

      let rowIndex = 1;
      for (const row of rows) {
        rowIndex++;
        const dateStr = getByAliases(row, ['date','fecha']);
        const courseName = getByAliases(row, ['course','curso']);
        const sectionName = getByAliases(row, ['section','seccion','sección']);
        const studentUsername = getByAliases(row, ['studentusername','usuario','alumno']);
        const statusRaw = getByAliases(row, ['status','estado']);
        const comment = getByAliases(row, ['comment','comentario','observacion','observación']);

        if (!dateStr || !courseName || !sectionName || !studentUsername || !statusRaw) {
          errors.push(`Fila ${rowIndex}: faltan campos requeridos (date, course, section, studentUsername, status)`);
          continue;
        }
        const course = courses.find((c: any) => normalize(c.name) === normalize(courseName));
        if (!course) { errors.push(`Fila ${rowIndex}: curso no encontrado "${courseName}"`); continue; }
        const section = sections.find((s: any) => s.courseId === course.id && normalize(s.name) === normalize(sectionName));
        if (!section) { errors.push(`Fila ${rowIndex}: sección no encontrada "${sectionName}" en ${course.name}`); continue; }
        const student = studentByUsername.get(normalize(studentUsername));
        if (!student) { errors.push(`Fila ${rowIndex}: estudiante no encontrado "${studentUsername}"`); continue; }
        const status = statusMap[normalize(statusRaw)];
        if (!status) { errors.push(`Fila ${rowIndex}: estado inválido "${statusRaw}"`); continue; }
        const dateISO = makeDateISO(dateStr);
        if (!dateISO) { errors.push(`Fila ${rowIndex}: fecha inválida "${dateStr}"`); continue; }

        // evitar duplicados por (date, studentId, sectionId)
        const dupIndex = attendance.findIndex((a: any) => a.date?.slice(0,10) === dateISO.slice(0,10) && a.studentId === student.id && a.sectionId === section.id);
        const record = {
          id: dupIndex >= 0 ? attendance[dupIndex].id : `att-${student.id}-${section.id}-${dateISO.slice(0,10)}`,
          date: dateISO,
          courseId: course.id,
          sectionId: section.id,
          studentId: student.id,
          status,
          comment: comment || undefined,
          createdAt: dupIndex >= 0 ? attendance[dupIndex].createdAt : new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        if (dupIndex >= 0) {
          attendance[dupIndex] = record;
        } else {
          attendance.push(record);
          created++;
        }
      }

      localStorage.setItem('smart-student-attendance', JSON.stringify(attendance));
      try { window.dispatchEvent(new CustomEvent('attendanceChanged', { detail: { created } })); } catch {}

      toast({ title: 'Asistencia actualizada', description: `Registros nuevos: ${created}. Errores: ${errors.length}` , variant: errors.length ? 'destructive' : 'default' });
      if (errors.length) console.warn('[ATTENDANCE IMPORT] Detalles:', errors);
      event.target.value = '';
    } catch (e) {
      console.error('Error al importar asistencia:', e);
      toast({ title: 'Error al importar', description: 'Revisa el formato del archivo. Usa la plantilla recomendada.', variant: 'destructive' });
      try { event.target.value = ''; } catch {}
    }
  };

  // 📅 Año seleccionado para cargas masivas (persistido)
  const [bulkYear, setBulkYear] = React.useState<number>(new Date().getFullYear());
  React.useEffect(() => {
    try {
      const last = localStorage.getItem('admin-last-bulk-year');
      if (last) {
        const y = parseInt(last, 10);
  if (!Number.isNaN(y)) { setBulkYear(y); setYear(y); }
      }
    } catch {}
  }, []);
  React.useEffect(() => {
    try { localStorage.setItem('admin-last-bulk-year', String(bulkYear)); } catch {}
  }, [bulkYear]);

  const handleBulkTeacherAssignmentsUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
  const XLSX = await import('xlsx');
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });
  // Forzar y usar el año objetivo seleccionado
  const targetYear = bulkYear;
  try { localStorage.setItem('admin-last-bulk-year', String(targetYear)); } catch {}

      const normalize = (s: string) => String(s || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[\u00ba\u00b0]/g, '')
        .replace(/(\d+)\s*(ro|do|to)/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();

      const getByAliases = (obj: any, aliases: string[]) => {
        const key = Object.keys(obj).find(k => aliases.includes(k.trim().toLowerCase()));
        return key ? String(obj[key]).trim() : '';
      };

      const coursesAll: any[] = LocalStorageManager.getCourses();
      const sectionsAll: any[] = LocalStorageManager.getSections();
      const teachersAll: any[] = LocalStorageManager.getTeachers();
      const inYear = (x: any, y: number) => {
        const yy = typeof x?.academicYear === 'number' ? x.academicYear : (x?.createdAt ? new Date(x.createdAt).getFullYear() : undefined);
        return yy === y;
      };
      const courses: any[] = coursesAll.filter(c => inYear(c, targetYear));
      const sections: any[] = sectionsAll.filter(s => inYear(s, targetYear));
      const teachers: any[] = teachersAll.filter(t => inYear(t, targetYear));
  const allUsers: any[] = LocalStorageManager.getUsers();
      const teacherAssignments: any[] = JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]');

      const availableSubjectsAll = getAllAvailableSubjects();
      const abbrToName = new Map<string, string>();
      const nameToName = new Map<string, string>();
      const normNameToName = new Map<string, string>();
      availableSubjectsAll.forEach(s => {
        if (s.abbreviation) abbrToName.set(String(s.abbreviation).toLowerCase(), s.name);
        nameToName.set(s.name.toLowerCase(), s.name);
        normNameToName.set(normalize(s.name), s.name);
      });
      const synonyms: Record<string, string> = {
        'mat': 'mat','matematica': 'mat','matematicas': 'mat','matemáticas': 'mat',
        'len': 'len','leng': 'len','lenguaje': 'len','lengua': 'len',
        'his': 'his','hist': 'his','histo': 'his','historia': 'his',
        'cnt': 'cnt','cn': 'cnt','ciencias': 'cnt','ciencias naturales': 'cnt',
        'ing': 'ing','ingles': 'ing','inglés': 'ing',
        'efi': 'efi','educacion fisica': 'efi','educación física': 'efi','ed fisica': 'efi',
        'mus': 'mus','musica': 'mus','música': 'mus',
        'art': 'art','artes': 'art','artes visuales': 'art',
        'tec': 'tec','tecnologia': 'tec','tecnología': 'tec',
        'rel': 'rel','religion': 'rel','religión': 'rel'
      };
      const parseSubjectsToNames = (subjectsStr: string): string[] => {
        if (!subjectsStr || !subjectsStr.trim()) return [];
        return subjectsStr
          .split(',')
          .map(t => t.trim())
          .filter(Boolean)
          .map(t => {
            const key = normalize(t);
            const mapped = synonyms[key] || key;
            if (abbrToName.has(mapped)) return abbrToName.get(mapped)!;
            if (nameToName.has(mapped)) return nameToName.get(mapped)!;
            if (normNameToName.has(mapped)) return normNameToName.get(mapped)!;
            return '';
          })
          .filter(Boolean);
      };

  let created = 0;
      let updatedTeachers = 0;
      const errors: string[] = [];
      const assignmentsToAdd: any[] = [];

  const teacherByUsername = new Map(teachers.map((t: any) => [String(t.username || '').toLowerCase(), t]));
  const userByEmail = new Map(allUsers.map((u: any) => [String(u.email || '').toLowerCase(), u]));

    const hasAssignment = (a: any[], teacherId: string, sectionId: string, subjectName?: string, y?: number) =>
        a.some(x => x.teacherId === teacherId && x.sectionId === sectionId && (x.subjectName || '') === (subjectName || '') && (
      (typeof x?.academicYear === 'number' ? x.academicYear : (x?.createdAt ? new Date(x.createdAt).getFullYear() : undefined)) === (y ?? targetYear)
        ));

      let rowIndex = 1;
      for (const row of rows) {
        rowIndex++;
        const teacherUsername = getByAliases(row, ['teacherusername','profesor','usuario']);
        const teacherEmail = getByAliases(row, ['teacheremail','email','correo']);
  // Aceptar alias frecuentes en distintos formatos de planillas
  const courseName = getByAliases(row, ['course','curso','grado','nivel']);
  const sectionName = getByAliases(row, ['section','sección','seccion','letra','section/letter','seccion/letra']);
  const subjectsStr = getByAliases(row, ['subjects','asignaturas','subject','asignatura','materia','ramo']);

        if (!teacherUsername && !teacherEmail) {
          errors.push(`Fila ${rowIndex}: Falta teacherUsername o teacherEmail`);
          continue;
        }
        if (!courseName) {
          errors.push(`Fila ${rowIndex}: Falta curso`);
          continue;
        }

        // Encontrar profesor por username o email
        let teacher = teacherByUsername.get(String(teacherUsername || '').toLowerCase());
        if (!teacher && teacherEmail) {
          const u = userByEmail.get(String(teacherEmail).toLowerCase());
          if (u) teacher = teachers.find((t: any) => t.username === u.username);
        }
        // Si no existe el profesor en el año objetivo, intentar auto-provisionarlo basándonos en usuarios/profesores de otros años
        if (!teacher) {
          // 1) Buscar en profesores de otros años por username o email
          const teacherAnyYear = teachersAll.find((t: any) => {
            const unOk = teacherUsername && String(t.username || '').toLowerCase() === String(teacherUsername).toLowerCase();
            const emOk = teacherEmail && String(t.email || '').toLowerCase() === String(teacherEmail).toLowerCase();
            return unOk || emOk;
          });
          // 2) Buscar usuario global por email/username
          const userMatch = teacherAnyYear
            ? null
            : (teacherEmail
                ? allUsers.find((u:any)=> String(u.email||'').toLowerCase()===String(teacherEmail).toLowerCase())
                : (teacherUsername
                    ? allUsers.find((u:any)=> String(u.username||'').toLowerCase()===String(teacherUsername).toLowerCase())
                    : null));

          if (teacherAnyYear || userMatch) {
            const base = teacherAnyYear || userMatch;
            const newId = (crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`) as string;
            const guessedName = base.displayName || base.name || base.username || teacherUsername || 'Profesor';
            const guessedUsername = base.username || teacherUsername || (guessedName || '').toLowerCase().replace(/\s+/g,'_');
            const guessedEmail = base.email || teacherEmail || '';
            const subjectsParsed = parseSubjectsToNames(subjectsStr);
            const newTeacher: any = {
              id: newId,
              uniqueCode: EducationCodeGenerator.generateTeacherCode(),
              username: guessedUsername,
              name: guessedName,
              email: guessedEmail,
              rut: base.rut || undefined,
              role: 'teacher',
              isActive: true,
              academicYear: targetYear,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              assignedSections: [],
              selectedSubjects: subjectsParsed.length > 0 ? subjectsParsed : (base.selectedSubjects || [])
            };
            teachers.push(newTeacher);
            teacherByUsername.set(String(newTeacher.username || '').toLowerCase(), newTeacher);
            teacher = newTeacher;
            updatedTeachers++;
          }
        }
        if (!teacher) {
          errors.push(`Fila ${rowIndex}: Profesor no encontrado (${teacherUsername || teacherEmail})`);
          continue;
        }

        const wantedCourseNorm = normalize(courseName);
        const course = courses.find((c: any) => normalize(c.name || '') === wantedCourseNorm);
        if (!course) {
          const disponibles = courses.map((c:any)=>c.name).join(', ');
          errors.push(`Fila ${rowIndex}: Curso no encontrado "${courseName}". Disponibles: ${disponibles}`);
          continue;
        }

        const sectionsForCourse = sections.filter((s: any) => s.courseId === course.id);
        const targetSections = sectionName
          ? sectionsForCourse.filter((s: any) => normalize(s.name || '') === normalize(sectionName))
          : sectionsForCourse; // si no hay sección, asignar a todas las secciones del curso
        if (targetSections.length === 0) {
          errors.push(`Fila ${rowIndex}: No hay secciones para el curso ${course.name}`);
          continue;
        }

        const subjects = parseSubjectsToNames(subjectsStr);
        const subjectsForAssign = subjects.length > 0
          ? subjects
          : (Array.isArray(teacher.selectedSubjects) && teacher.selectedSubjects.length > 0
              ? teacher.selectedSubjects
              : ['General']);

        // Crear asignaciones
  for (const sec of targetSections) {
          for (const subjectName of subjectsForAssign) {
      if (!hasAssignment(teacherAssignments, teacher.id, sec.id, subjectName, targetYear) &&
        !hasAssignment(assignmentsToAdd, teacher.id, sec.id, subjectName, targetYear)) {
              assignmentsToAdd.push({
                id: `ta-${teacher.id}-${sec.id}-${subjectName}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
                teacherId: teacher.id,
                teacherUsername: teacher.username,
                sectionId: sec.id,
                subjectName,
                createdAt: new Date().toISOString(),
                isActive: true,
    source: 'bulk-excel',
    academicYear: targetYear
              });
              created++;
            }
          }
          // actualizar assignedSections del profesor
          if (!Array.isArray(teacher.assignedSections)) teacher.assignedSections = [];
          if (!teacher.assignedSections.includes(sec.id)) {
            teacher.assignedSections.push(sec.id);
            updatedTeachers++;
          }
        }
      }

      if (assignmentsToAdd.length > 0) {
        const nextAssignments = [...teacherAssignments, ...assignmentsToAdd];
        localStorage.setItem('smart-student-teacher-assignments', JSON.stringify(nextAssignments));
      }

      // Persistir profesores si hubo mutaciones (actualizaciones o auto-provisión)
      if (updatedTeachers > 0 || assignmentsToAdd.length > 0) {
        // t ya fue mutado arriba; persistimos arreglo actualizado
        // MUY IMPORTANTE: mezclar con profesores de otros años para no sobrescribirlos
        const mergedTeachersAll = [
          ...teachersAll.filter(t => !inYear(t, targetYear)),
          ...teachers
        ];
        LocalStorageManager.setTeachers(mergedTeachersAll);
      }

      // Eventos para refrescar UI
      try {
        window.dispatchEvent(new CustomEvent('teacherAssignmentsChanged', { detail: { action: 'bulk-import-excel', created } }));
        window.dispatchEvent(new CustomEvent('usersUpdated', { detail: { action: 'bulk-teacher-assignments', created } }));
        // Eventos específicos para sincronización automática
        window.dispatchEvent(new CustomEvent('bulkImportCompleted', { detail: { action: 'teacher-assignments-import', year: targetYear, assignments: created } }));
        window.dispatchEvent(new CustomEvent('excelImportCompleted', { detail: { action: 'teacher-assignments-import', year: targetYear, assignments: created } }));
      } catch {}

      toast({
        title: 'Asignaciones cargadas',
        description: `Año: ${targetYear}. Asignaciones creadas: ${created}. Errores: ${errors.length}`,
        variant: errors.length ? 'destructive' : 'default'
      });
      if (errors.length) console.warn('[TEACHER ASSIGNMENTS IMPORT] Detalles:', errors);

      // limpiar input
      event.target.value = '';
    } catch (e) {
      console.error('Error al importar asignaciones de profesores:', e);
      toast({
        title: 'Error al importar',
        description: 'Revisa el formato del archivo. Usa la plantilla recomendada.',
        variant: 'destructive'
      });
      try { event.target.value = ''; } catch {}
    }
  };

  const handleBulkExcelUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsExcelProcessing(true);
    // Usar SIEMPRE el año seleccionado en la UI para la importación (declarado fuera del try para usarlo en finally)
    const academicYear = bulkYear;
    // Contadores y acumuladores declarados fuera del try para usarlos también en finally
    let createdStudents = 0;
    let createdTeachers = 0;
    let createdAdmins = 0;
    let createdTeacherAssignments = 0;
    let createdStudentAssignments = 0; // Asignaciones de estudiantes creadas automáticamente
    let errors: string[] = [];
    try {
      try { localStorage.setItem('admin-last-bulk-year', String(academicYear)); } catch {}
      const XLSX = await import('xlsx');
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

      // Normalizador para comparar nombres con y sin tildes/símbolos
      const normalize = (s: string) => String(s || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') // quitar diacríticos
        .replace(/[º°]/g, '') // remover símbolos ordinales
        .replace(/(\d+)\s*(ro|do|to)/g, '$1') // 1ro/2do/4to -> 1/2/4
        .replace(/\s+/g, ' ') // colapsar espacios
        .trim();

      // utilitario para obtener propiedad por múltiples alias
      const getByAliases = (obj: any, aliases: string[]) => {
        const key = Object.keys(obj).find(k => aliases.includes(k.trim().toLowerCase()));
        return key ? String(obj[key]).trim() : '';
      };

      // Cargar datos actuales
  const coursesAll: any[] = LocalStorageManager.getCourses();
  const sectionsAll: any[] = LocalStorageManager.getSections();
  const students: any[] = LocalStorageManager.getStudents();
  const teachersAll: any[] = LocalStorageManager.getTeachers();
  const inYear = (x: any, y: number) => {
    const yy = typeof x?.academicYear === 'number' ? x.academicYear : (x?.createdAt ? new Date(x.createdAt).getFullYear() : undefined);
    return yy === y;
  };
  const courses: any[] = coursesAll.filter(c => inYear(c, academicYear));
  const sections: any[] = sectionsAll.filter(s => inYear(s, academicYear));
  const teachers: any[] = teachersAll.filter(t => inYear(t, academicYear));
  const teacherAssignments: any[] = JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]');
  const admins: any[] = JSON.parse(localStorage.getItem('smart-student-administrators') || '[]');
  // Importante: obtener todos los usuarios (todas las versiones) para no perder años previos
  const allUsers: any[] = LocalStorageManager.getUsers();

  // contadores ya declarados arriba

      // Asignaciones pendientes cuando el curso/sección aún no existe en el momento de leer la fila
      const pendingTeacherAssignments: Array<{
        rut?: string; username?: string; email?: string;
        courseName: string; sectionName?: string; subjects: string[];
        academicYear?: number;
      }> = [];

      // Considerar ocupación de username dentro del año académico activo
      const isUsernameTaken = (u: string, y?: number) => {
        const targetY = typeof y === 'number' ? y : academicYear;
        const sameYear = [...students, ...teachers, ...admins, ...allUsers].filter((x: any) => {
          const yy = typeof x?.academicYear === 'number' ? x.academicYear : (x?.createdAt ? new Date(x.createdAt).getFullYear() : undefined);
          return yy === targetY;
        });
        return sameYear.some((x: any) => x.username === u);
      };

      const ensureUsername = (name: string, desired?: string) => {
        let username = (desired || '').trim();
        if (!username) username = UsernameGenerator.generateFromName(name, 'student');
        if (isUsernameTaken(username, academicYear)) {
          const base = UsernameGenerator.generateFromName(name, 'student');
          let attempt = base;
          let i = 1;
          while (isUsernameTaken(attempt, academicYear) && i < 1000) {
            attempt = `${base}${i}`;
            i++;
          }
          username = attempt;
        }
        return username;
      };

      const normRole = (r: string) => {
        const v = r.toLowerCase();
        if (['student','estudiante'].includes(v)) return 'student';
        if (['teacher','profesor','docente'].includes(v)) return 'teacher';
        if (['admin','administrador'].includes(v)) return 'admin';
        return '';
      };

      const availableSubjectsAll = getAllAvailableSubjects();
      const subjectsCatalog = availableSubjectsAll.map(s => s.name.toLowerCase());
      const abbrToName = new Map<string, string>(); // abrev -> nombre
      const nameToName = new Map<string, string>(); // nombre (lower) -> nombre
      const normNameToName = new Map<string, string>(); // nombre normalizado -> nombre
      availableSubjectsAll.forEach(s => {
        if (s.abbreviation) abbrToName.set(String(s.abbreviation).toLowerCase(), s.name);
        nameToName.set(s.name.toLowerCase(), s.name);
        normNameToName.set(normalize(s.name), s.name);
      });

      // Sinónimos y abreviaturas frecuentes
      const synonyms: Record<string, string> = {
        // Matemáticas
        'mat': 'mat', 'matematica': 'mat', 'matematicas': 'mat', 'matemáticas': 'mat',
        // Lenguaje
        'len': 'len', 'leng': 'len', 'lenguaje': 'len', 'lengua': 'len',
        // Historia
        'his': 'his', 'hist': 'his', 'histo': 'his', 'historia': 'his',
        // Ciencias Naturales
        'cnt': 'cnt', 'cn': 'cnt', 'ciencias': 'cnt', 'ciencias naturales': 'cnt',
        // Inglés
        'ing': 'ing', 'ingles': 'ing', 'inglés': 'ing',
        // Educación Física
        'efi': 'efi', 'educacion fisica': 'efi', 'educación física': 'efi', 'ed fisica': 'efi',
        // Música
        'mus': 'mus', 'musica': 'mus', 'música': 'mus',
        // Artes Visuales
        'art': 'art', 'artes': 'art', 'artes visuales': 'art',
        // Tecnología
        'tec': 'tec', 'tecnologia': 'tec', 'tecnología': 'tec',
        // Religión
        'rel': 'rel', 'religion': 'rel', 'religión': 'rel'
      };

      const parseSubjectsToNames = (subjectsStr: string): string[] => {
        if (!subjectsStr || !subjectsStr.trim()) return [];
        return subjectsStr
          .split(',')
          .map(t => t.trim())
          .filter(Boolean)
          .map(t => {
            const key = normalize(t);
            const mapped = synonyms[key] || key; // mapped puede ser abrev o nombre normalizado
            // 1) probar como abreviatura
            if (abbrToName.has(mapped)) return abbrToName.get(mapped)!;
            // 2) probar como nombre exacto lower
            if (nameToName.has(mapped)) return nameToName.get(mapped)!;
            // 3) probar como nombre normalizado
            if (normNameToName.has(mapped)) return normNameToName.get(mapped)!;
            return '';
          })
          .filter(Boolean);
      };

      const hasAssignment = (a: any[], teacherId: string, sectionId: string, subjectName?: string, y?: number) =>
        a.some(x => x.teacherId === teacherId && x.sectionId === sectionId && (x.subjectName || '') === (subjectName || '') && (
          (typeof x?.academicYear === 'number' ? x.academicYear : (x?.createdAt ? new Date(x.createdAt).getFullYear() : undefined)) === (y ?? academicYear)
        ));

      let rowIndex = 1; // para mensajes (1 = encabezado), datos inician en 2
      // Cargar asignaciones existentes de estudiantes
  const studentAssignments: any[] = LocalStorageManager.getStudentAssignments();
      const hasStudentAssignment = (assigns: any[], studentId: string, sectionId: string) =>
        assigns.some(a => a.studentId === studentId && a.sectionId === sectionId);
      for (const row of rows) {
        rowIndex++;
        const role = normRole(getByAliases(row, ['role','rol']));
        const name = getByAliases(row, ['name','nombre']);
        const rut = cleanRut(getByAliases(row, ['rut']));
        const email = getByAliases(row, ['email','correo']);
        const username = ensureUsername(name, getByAliases(row, ['username','usuario']));
        const password = getByAliases(row, ['password','contraseña','contrasena']);
        const courseName = getByAliases(row, ['course','curso']);
        const sectionName = getByAliases(row, ['section','sección','seccion']);
        const subjectsStr = getByAliases(row, ['subjects','asignaturas']);

        if (!role || !name || !rut) {
          errors.push(`Fila inválida (faltan role/name/rut): ${JSON.stringify(row)}`);
          continue;
        }

        const baseUser = {
          id: (crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`) as string,
          username,
          name,
          email,
          rut,
          role,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date()
        } as any;

  if (role === 'student') {
          const wantedCourseNorm = normalize(courseName);
          const course = courses.find((c: any) => normalize(c.name || '') === wantedCourseNorm);
          if (!course) {
            const disponibles = courses.map((c:any)=>c.name).join(', ');
            errors.push(`Fila ${rowIndex}: Curso no encontrado "${courseName}" para ${name}. Disponibles: ${disponibles}`);
            continue;
          }
          const wantedSectionNorm = normalize(sectionName);
          const section = sections.find((s: any) => s.courseId === course.id && normalize(s.name || '') === wantedSectionNorm);
          if (!section) {
            const seccDisponibles = sections.filter((s:any)=>s.courseId===course.id).map((s:any)=>s.name).join(', ');
            errors.push(`Fila ${rowIndex}: Sección no encontrada "${sectionName}" para ${name} (curso ${course.name}). Disponibles: ${seccDisponibles || 'Ninguna'}`);
            continue;
          }
          // Estudiante: si subjects está vacío, habilitar todas las asignaturas; si no, usar las declaradas
          const allowedSubjects = subjectsStr && subjectsStr.trim()
            ? parseSubjectsToNames(subjectsStr)
            : availableSubjectsAll.map(s => s.name);
          const newStudent = {
            ...baseUser,
            uniqueCode: EducationCodeGenerator.generateStudentCode(),
            role: 'student',
            courseId: course.id,
            sectionId: section.id,
            academicYear,
            allowedSubjects
          };
          students.push(newStudent);
          // Crear asignación de estudiante a su curso/sección para el año activo si no existe
          if (newStudent.courseId && newStudent.sectionId && !hasStudentAssignment(studentAssignments, newStudent.id, newStudent.sectionId)) {
            studentAssignments.push({
              id: `sa-${newStudent.id}-${newStudent.sectionId}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
              studentId: newStudent.id,
              courseId: newStudent.courseId,
              sectionId: newStudent.sectionId,
              academicYear,
              isActive: true,
              assignedAt: new Date().toISOString(),
              source: 'bulk-excel'
            });
            createdStudentAssignments++;
          }
          // Agregar al arreglo principal de usuarios SOLO cuando se crea el usuario
          allUsers.push({ ...newStudent, role: 'student', password, academicYear });
          createdStudents++;
        } else if (role === 'teacher') {
          // Profesores: permitir abreviaturas (MAT, LEN, HIST, CPC, etc.) o nombres completos
          const selectedSubjects = parseSubjectsToNames(subjectsStr);
          if (selectedSubjects.length === 0) {
            errors.push(`Profesor sin asignaturas válidas: ${name}`);
          }

          // Intentar encontrar profesor existente por RUT/username/email (para evitar duplicados)
          // Buscar profesor existente SOLO dentro del año académico actual
          const teacherIdx = teachers.findIndex((t: any) => {
            const ty = typeof t?.academicYear === 'number' ? t.academicYear : (t?.createdAt ? new Date(t.createdAt).getFullYear() : undefined);
            const sameYear = ty === academicYear;
            if (!sameYear) return false;
            return (
              (t.rut && t.rut === rut) ||
              (t.username && t.username.toLowerCase() === (baseUser.username || '').toLowerCase()) ||
              (t.email && t.email.toLowerCase() === (baseUser.email || '').toLowerCase())
            );
          });

          let teacherRef: any;
          if (teacherIdx >= 0) {
            // Fusionar materias seleccionadas
            const prev = teachers[teacherIdx];
            const mergedSubjects = Array.from(new Set([...(prev.selectedSubjects || []), ...selectedSubjects]));
            teachers[teacherIdx] = { ...prev, selectedSubjects: mergedSubjects, updatedAt: new Date() };
            teacherRef = teachers[teacherIdx];
          } else {
            teacherRef = {
              ...baseUser,
              uniqueCode: EducationCodeGenerator.generateTeacherCode(),
              role: 'teacher',
              assignedSections: [],
              selectedSubjects,
              academicYear
            };
            teachers.push(teacherRef);
            createdTeachers++;
            // Agregar al arreglo principal de usuarios SOLO cuando se crea el usuario
            allUsers.push({ ...teacherRef, role: 'teacher', password, academicYear });
          }

          // MEJORADO: Crear asignaciones automáticas para TODAS las secciones si no se especifica curso/sección
          if (!courseName && selectedSubjects.length > 0) {
            // Sin curso especificado: asignar a TODAS las secciones de TODOS los cursos del año
            console.log(`🔄 Asignando profesor ${teacherRef.name} a todas las secciones del año ${academicYear}`);
            
            for (const course of courses) {
              const courseSections = sections.filter((s: any) => s.courseId === course.id);
              for (const section of courseSections) {
                for (const subjectName of selectedSubjects) {
                  if (!hasAssignment(teacherAssignments, teacherRef.id, section.id, subjectName, academicYear)) {
                    teacherAssignments.push({
                      id: `ta-${teacherRef.id}-${section.id}-${subjectName}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
                      teacherId: teacherRef.id,
                      teacherUsername: teacherRef.username,
                      courseId: course.id,
                      sectionId: section.id,
                      subjectName,
                      academicYear,
                      isActive: true,
                      createdAt: new Date().toISOString(),
                      source: 'bulk-excel-auto'
                    });
                    createdTeacherAssignments++;
                  }
                }
                // Sincronizar assignedSections del profesor
                if (!Array.isArray(teacherRef.assignedSections)) teacherRef.assignedSections = [];
                if (!teacherRef.assignedSections.includes(section.id)) teacherRef.assignedSections.push(section.id);
              }
            }
          } else {
            // Con curso especificado: lógica original
            const wantedCourseNorm = normalize(courseName);
            const wantedSectionNorm = normalize(sectionName);
            const course = courses.find((c: any) => normalize(c.name || '') === wantedCourseNorm);
            const secs = course
              ? sections.filter((s: any) => s.courseId === course.id && (!wantedSectionNorm || normalize(s.name || '') === wantedSectionNorm))
              : [];

            const subjectsForAssign = selectedSubjects.length > 0 ? selectedSubjects : (teacherRef.selectedSubjects || []);
            if (course && secs.length > 0) {
              for (const sec of secs) {
                for (const subjectName of subjectsForAssign) {
                  if (!hasAssignment(teacherAssignments, teacherRef.id, sec.id, subjectName, academicYear)) {
                    teacherAssignments.push({
                      id: `ta-${teacherRef.id}-${sec.id}-${subjectName}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
                      teacherId: teacherRef.id,
                      teacherUsername: teacherRef.username,
                      courseId: course.id,
                      sectionId: sec.id,
                      subjectName,
                      academicYear,
                      isActive: true,
                      createdAt: new Date().toISOString(),
                      source: 'bulk-excel'
                    });
                    createdTeacherAssignments++;
                  }
                }
                // Sincronizar assignedSections del profesor
                if (!Array.isArray(teacherRef.assignedSections)) teacherRef.assignedSections = [];
                if (!teacherRef.assignedSections.includes(sec.id)) teacherRef.assignedSections.push(sec.id);
              }
            } else if (courseName) {
              // Guardar pendiente si el curso/sección aún no existe
              pendingTeacherAssignments.push({
                rut,
                username: baseUser.username,
                email: baseUser.email,
                courseName,
                sectionName,
                subjects: subjectsForAssign,
                academicYear
              });
            }
          }
        } else if (role === 'admin') {
          const newAdmin = {
            ...baseUser,
            uniqueCode: EducationCodeGenerator.generateAdminCode(),
            role: 'admin',
            displayName: name,
            activeCourses: [],
            password,
            academicYear
          };
          admins.push(newAdmin);
          // Agregar al arreglo principal de usuarios SOLO cuando se crea el usuario
          allUsers.push({ ...newAdmin, role: 'admin', password, academicYear });
          createdAdmins++;
        } else {
          errors.push(`Rol desconocido: ${getByAliases(row, ['role','rol'])}`);
          continue;
        }

      }

      // Persistir cambios
      LocalStorageManager.setStudents(students);
      // IMPORTANTE: preservar profesores de otros años.
      // "teachers" contiene solo el año actual; debemos mezclar con teachersAll para no perder años anteriores.
      const mergedTeachersAll = [
        // profesores de otros años
        ...teachersAll.filter(t => !inYear(t, academicYear)),
        // profesores del año actual (actualizados o recién creados)
        ...teachers
      ];
      LocalStorageManager.setTeachers(mergedTeachersAll);
      localStorage.setItem('smart-student-administrators', JSON.stringify(admins));
      // Deduplicar usuarios por (RUT o username/email) + rol + año para evitar duplicados dentro del mismo año
      const dedupMap = new Map<string, any>();
      for (const u of allUsers) {
        const rutKey = cleanRut(u.rut || '') || '';
        const idKey = rutKey || (u.username ? `u:${String(u.username).toLowerCase()}` : (u.email ? `e:${String(u.email).toLowerCase()}` : `id:${u.id}`));
        const roleKey = String(u.role || '').toLowerCase();
        const y = typeof u?.academicYear === 'number' ? u.academicYear : (u?.createdAt ? new Date(u.createdAt).getFullYear() : undefined);
        const yearKey = typeof y === 'number' ? `|year:${y}` : '';
        const key = `${idKey}|${roleKey}${yearKey}`;
        if (!dedupMap.has(key)) dedupMap.set(key, u);
      }
      const uniqueUsers = Array.from(dedupMap.values());
  LocalStorageManager.setUsers(uniqueUsers);
  localStorage.setItem('smart-student-teacher-assignments', JSON.stringify(teacherAssignments));
  // Persistir asignaciones de estudiantes creadas automáticamente
  if (createdStudentAssignments > 0) {
    safeSetStudentAssignments(studentAssignments);
  }
  try { window.dispatchEvent(new CustomEvent('teacherAssignmentsChanged', { detail: { action: 'bulk-import-excel-initial' } })); } catch {}

      // Auto: crear cursos/Secciones estándar si faltan y recalcular contadores
      try {
        // 1) Crear cursos estándar si no existen
        const coursesBefore = LocalStorageManager.getCourses();
        const createCoursesRes = EducationAutomation.createStandardCourses?.(translate);
        const coursesAfter = LocalStorageManager.getCourses();

        // 2) Crear secciones A/B para todos los cursos (modo forzado asegura cobertura total)
        const createSectionsRes = EducationAutomation.forceCreateSectionsForAllCourses?.(translate);

        // 3) Recalcular contadores de estudiantes por sección
        const recalcRes = EducationAutomation.recalculateSectionCounts?.(translate);

        console.log('[BULK IMPORT][AUTO] createCourses:', createCoursesRes, 'createSections:', createSectionsRes, 'recalc:', recalcRes);

        // Resolver asignaciones pendientes ahora que podrían existir cursos/secciones
  if (pendingTeacherAssignments.length > 0) {
          const coursesNowAll: any[] = LocalStorageManager.getCourses();
          const sectionsNowAll: any[] = LocalStorageManager.getSections();
          const coursesNow = coursesNowAll.filter(c => inYear(c, academicYear));
          const sectionsNow = sectionsNowAll.filter(s => inYear(s, academicYear));

          for (const pending of pendingTeacherAssignments) {
            const t = teachers.find((x: any) =>
              (pending.rut && x.rut === pending.rut) ||
              (pending.username && String(x.username || '').toLowerCase() === String(pending.username || '').toLowerCase()) ||
              (pending.email && String(x.email || '').toLowerCase() === String(pending.email || '').toLowerCase())
            );
            if (!t) continue;
            const course = coursesNow.find((c: any) => normalize(c.name || '') === normalize(pending.courseName));
            if (!course) continue;
            const secs = pending.sectionName
              ? sectionsNow.filter((s: any) => s.courseId === course.id && normalize(s.name || '') === normalize(String(pending.sectionName || '')))
              : sectionsNow.filter((s: any) => s.courseId === course.id);
            for (const sec of secs) {
              for (const subjectName of pending.subjects) {
                if (!hasAssignment(teacherAssignments, t.id, sec.id, subjectName, academicYear)) {
                  teacherAssignments.push({
                    id: `ta-${t.id}-${sec.id}-${subjectName}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
                    teacherId: t.id,
                    teacherUsername: t.username,
                    courseId: course.id,
                    sectionId: sec.id,
                    subjectName,
                    academicYear: (pending as any).academicYear ?? academicYear,
                    isActive: true,
                    createdAt: new Date().toISOString()
                  });
                  createdTeacherAssignments++;
                }
              }
              if (!Array.isArray(t.assignedSections)) t.assignedSections = [];
              if (!t.assignedSections.includes(sec.id)) t.assignedSections.push(sec.id);
            }
          }

          // Persistir asignaciones y profesores actualizados tras resolver pendientes
          // Guardamos el arreglo completo de profesores (todos los años), ya que "teachers" es solo del año objetivo
          LocalStorageManager.setTeachers(teachersAll);
          localStorage.setItem('smart-student-teacher-assignments', JSON.stringify(teacherAssignments));
          try { window.dispatchEvent(new CustomEvent('teacherAssignmentsChanged', { detail: { action: 'bulk-import-excel-pending-resolved' } })); } catch {}
        }

        // 4) Disparar correcciones dinámicas si están disponibles (mantener comportamiento previo)
        if (createdStudents > 0 && typeof window.regenerarAsignacionesDinamicas === 'function') {
          window.regenerarAsignacionesDinamicas();
        }

        // 5) Notificar pestañas relacionadas para refrescar datos (Cursos y Secciones)
        try {
          window.dispatchEvent(new CustomEvent('coursesChanged', { detail: { source: 'bulk-import-excel' } }));
          window.dispatchEvent(new CustomEvent('sectionsChanged', { detail: { source: 'bulk-import-excel' } }));
        } catch {}
      } catch (e) {
        console.warn('[BULK IMPORT][AUTO] No se pudo completar la automatización post-carga:', e);
      }

  // Notificar a otros módulos (antes del toast) para refrescar vistas
      try {
        console.log('🔔 DISPARANDO EVENTOS DE SINCRONIZACIÓN...', { students: createdStudents, teachers: createdTeachers, admins: createdAdmins, year: academicYear });
        
        window.dispatchEvent(new CustomEvent('usersUpdated', { detail: { action: 'bulk-import-excel', students: createdStudents, teachers: createdTeachers, admins: createdAdmins, year: academicYear } }));
        
        if (createdStudents > 0 || createdStudentAssignments > 0) {
          window.dispatchEvent(new CustomEvent('studentAssignmentsChanged', { detail: { action: 'bulk-import-excel', created: createdStudentAssignments, year: academicYear } }));
        }
        
        if (createdTeachers > 0 || createdTeacherAssignments > 0) {
          window.dispatchEvent(new CustomEvent('teacherAssignmentsChanged', { detail: { action: 'bulk-import-excel', created: createdTeacherAssignments, year: academicYear } }));
        }
        
        // Eventos específicos para sincronización automática
        window.dispatchEvent(new CustomEvent('bulkImportCompleted', { detail: { action: 'excel-import', year: academicYear, students: createdStudents, teachers: createdTeachers, admins: createdAdmins } }));
        window.dispatchEvent(new CustomEvent('excelImportCompleted', { detail: { action: 'excel-import', year: academicYear, students: createdStudents, teachers: createdTeachers, admins: createdAdmins } }));
        
        // Evento general para forzar actualización
        window.dispatchEvent(new CustomEvent('forceRefreshAssignments', { detail: { action: 'bulk-import-excel', year: academicYear } }));
        
        console.log('✅ EVENTOS DISPARADOS EXITOSAMENTE');
      } catch (error) {
        console.error('❌ ERROR DISPARANDO EVENTOS:', error);
      }

  // Ajustar año activo al usado en la carga y notificar
  try { localStorage.setItem('admin-last-bulk-year', String(academicYear)); } catch {}
  
  // NUEVA: Forzar actualización inmediata de todas las pestañas
  setTimeout(() => {
    try {
      // Disparar eventos adicionales con delay para asegurar sincronización
      window.dispatchEvent(new CustomEvent('forceRefreshAssignments', { 
        detail: { 
          action: 'bulk-import-completed', 
          year: academicYear, 
          students: createdStudents, 
          teachers: createdTeachers,
          timestamp: Date.now()
        } 
      }));
      
      // Forzar recarga de todas las vistas
      window.dispatchEvent(new StorageEvent('storage', {
        key: 'smart-student-users',
        newValue: JSON.stringify(LocalStorageManager.getUsers()),
        storageArea: localStorage
      }));
      
      window.dispatchEvent(new StorageEvent('storage', {
        key: 'smart-student-student-assignments',
        newValue: JSON.stringify(LocalStorageManager.getStudentAssignments()),
        storageArea: localStorage
      }));
      
      console.log('🔄 [FORCE SYNC] Eventos de sincronización forzada disparados');
    } catch (e) {
      console.error('Error disparando eventos de sincronización:', e);
    }
  }, 500);

  try { window.dispatchEvent(new CustomEvent('usersUpdated', { detail: { action: 'active-year-updated', year: academicYear } })); } catch {}

  toast({
        title: 'Carga masiva completada',
        description: `Año: ${academicYear}. Estudiantes: ${createdStudents} (asignaciones auto: ${createdStudentAssignments}), Profesores: ${createdTeachers}, Admins: ${createdAdmins}. Asignaciones profesor: ${createdTeacherAssignments}. Errores: ${errors.length}`,
        variant: errors.length ? 'destructive' : 'default'
      });

      // Guardar resumen para mostrarlo debajo de los botones
      setExcelImportSummary({
        admins: createdAdmins,
        teachers: createdTeachers,
        students: createdStudents,
        errors: errors.length,
        academicYear,
        errorMessages: errors,
        timestamp: new Date().toISOString()
      });
  // Abrir ventana emergente con el resultado
  setShowExcelSummaryDialog(true);

      if (errors.length) {
        console.warn('[EXCEL IMPORT] Detalles:', errors);
      }

      setRefreshUsers(prev => prev + 1);
    } catch (e) {
      console.error('Error al importar Excel:', e);
      toast({
        title: 'Error al importar Excel',
        description: 'Revisa el formato del archivo. Usa la plantilla recomendada.',
        variant: 'destructive'
      });
    } finally {
      setIsExcelProcessing(false);
      // limpiar input
      event.target.value = '';
      
      // Disparar eventos adicionales con delay para asegurar sincronización
      setTimeout(() => {
        console.log('🔔 DISPARANDO EVENTOS ADICIONALES POST-PROCESAMIENTO...');
        try {
          // Eventos primarios
          window.dispatchEvent(new CustomEvent('forceRefreshAssignments', { 
            detail: { 
              action: 'post-excel-import', 
              year: academicYear,
              counts: { students: createdStudents, teachers: createdTeachers, studentAssignments: createdStudentAssignments, teacherAssignments: createdTeacherAssignments }
            } 
          }));
          
          window.dispatchEvent(new CustomEvent('usersUpdated', { 
            detail: { 
              action: 'delayed-post-excel-import', 
              year: academicYear 
            } 
          }));
          
          // ✅ NUEVO: Eventos de storage simulados para forzar detección de cambios
          window.dispatchEvent(new StorageEvent('storage', {
            key: 'smart-student-users',
            newValue: JSON.stringify(LocalStorageManager.getAllUsers() || []),
            url: window.location.href
          }));
          
          window.dispatchEvent(new StorageEvent('storage', {
            key: 'smart-student-students',
            newValue: JSON.stringify(LocalStorageManager.getStudents() || []),
            url: window.location.href
          }));
          
          window.dispatchEvent(new StorageEvent('storage', {
            key: 'smart-student-teachers', 
            newValue: JSON.stringify(LocalStorageManager.getTeachers() || []),
            url: window.location.href
          }));
          
          window.dispatchEvent(new StorageEvent('storage', {
            key: 'smart-student-student-assignments',
            newValue: JSON.stringify(LocalStorageManager.getStudentAssignments() || []),
            url: window.location.href
          }));
          
          window.dispatchEvent(new StorageEvent('storage', {
            key: 'smart-student-teacher-assignments',
            newValue: (function(){
              try { return JSON.stringify(JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]') || []); } catch { return '[]'; }
            })(),
            url: window.location.href
          }));
          
          console.log('✅ EVENTOS ADICIONALES DISPARADOS');
        } catch (error) {
          console.error('❌ ERROR EN EVENTOS ADICIONALES:', error);
        }
      }, 250);
      
      // ✅ SEGUNDO EVENTO DE RESPALDO con más delay
      setTimeout(() => {
        console.log('🔄 SEGUNDO EVENTO DE RESPALDO POST-PROCESAMIENTO...');
        try {
          window.dispatchEvent(new CustomEvent('assignmentsDataChanged', { 
            detail: { 
              source: 'bulk-excel-final-backup',
              academicYear,
              timestamp: Date.now(),
              forced: true
            } 
          }));
          
          // Forzar un evento de cambio general
          window.dispatchEvent(new CustomEvent('dataRefreshRequired', { 
            detail: { 
              reason: 'excel-import-completed',
              year: academicYear 
            } 
          }));
        } catch (error) {
          console.error('❌ ERROR EN SEGUNDO EVENTO DE RESPALDO:', error);
        }
      }, 800);
    }
  };

  // ✅ NUEVA FUNCIÓN: Reparar usuarios existentes con campos faltantes
  const repairExistingUsers = () => {
    try {
  const allUsers = LocalStorageManager.getUsers();
      if (allUsers.length === 0) return;

      console.log('🔧 [REPARACIÓN] Iniciando reparación de usuarios existentes...');
      
      let repairedCount = 0;
      const repairedUsers = allUsers.map((user: any) => {
        const originalUser = { ...user };
        let needsRepair = false;

        // Verificar y reparar campos obligatorios
        if (!user.id) {
          user.id = crypto.randomUUID();
          needsRepair = true;
        }
        
        if (!user.username || user.username.trim() === '') {
          user.username = 'user_' + Math.random().toString(36).substr(2, 8);
          needsRepair = true;
        }
        
        if (!user.displayName) {
          user.displayName = user.name || 'Usuario Sin Nombre';
          needsRepair = true;
        }
        
        if (!user.password) {
          user.password = '1234'; // Password por defecto
          needsRepair = true;
        }
        
        if (!user.role) {
          user.role = 'student'; // Rol por defecto
          needsRepair = true;
        }
        
        if (!Array.isArray(user.activeCourses)) {
          user.activeCourses = user.role === 'admin' ? [] : ['4to Básico'];
          needsRepair = true;
        }
        
        if (!user.email) {
          user.email = `${user.username}@example.com`;
          needsRepair = true;
        }
        
        if (user.isActive === undefined || user.isActive === null) {
          user.isActive = true;
          needsRepair = true;
        }
        
        if (!user.createdAt) {
          user.createdAt = new Date();
          needsRepair = true;
        }
        
        if (!user.updatedAt) {
          user.updatedAt = new Date();
          needsRepair = true;
        }

        if (needsRepair) {
          repairedCount++;
          console.log(`🔧 Usuario reparado: ${user.username}`);
        }

        return user;
      });

      if (repairedCount > 0) {
  LocalStorageManager.setUsers(repairedUsers);
        
        toast({
          title: translate('configUsersRepairedTitle') || 'Usuarios reparados',
          description: translate('configUsersRepairedDescription') || `Se repararon ${repairedCount} usuarios con campos faltantes`,
          variant: 'default'
        });
        
        console.log(`✅ [REPARACIÓN] ${repairedCount} usuarios reparados exitosamente`);
      } else {
        console.log('✅ [REPARACIÓN] Todos los usuarios ya tienen los campos necesarios');
      }
    } catch (error) {
      console.error('❌ Error reparando usuarios:', error);
      toast({
        title: translate('error') || 'Error',
        description: translate('configRepairUsersError') || 'Error al reparar usuarios',
        variant: 'destructive'
      });
    }
  };

  const resetAllData = () => {
    try {
      // Clear all main data
      localStorage.removeItem('smart-student-courses');
      localStorage.removeItem('smart-student-sections');
      localStorage.removeItem('smart-student-subjects');
      localStorage.removeItem('smart-student-students');
  // V2 compacta de estudiantes
  try { localStorage.removeItem('smart-student-students-v2'); } catch {}
      localStorage.removeItem('smart-student-teachers');
  localStorage.removeItem('smart-student-assignments');
  // V2 compacta y V1 de asignaciones de estudiantes (para evitar que aparezcan años antiguos)
  try { localStorage.removeItem('smart-student-student-assignments'); } catch {}
  try { localStorage.removeItem('smart-student-student-assignments-v2'); } catch {}
      localStorage.removeItem('smart-student-config');

      // Clear additional data (nuevo)
      localStorage.removeItem('smart-student-administrators');
      localStorage.removeItem('smart-student-teacher-assignments');
  localStorage.removeItem('smart-student-communications');

      // Also clear legacy data
  try { localStorage.removeItem('smart-student-users'); } catch {}
  // V2 compacta de usuarios (para no conservar años previos)
  try { localStorage.removeItem('smart-student-users-v2'); } catch {}
      localStorage.removeItem('smart-student-tasks');
      localStorage.removeItem('smart-student-task-notifications');
      localStorage.removeItem('smart-student-task-comments');
  localStorage.removeItem('smart-student-evaluations');
  localStorage.removeItem('smart-student-evaluation-results');
  localStorage.removeItem('smart-student-attendance');

      // ✅ NUEVO: Eliminar presentaciones por usuario (todas las claves smart-student-slides-*)
      try {
        const toRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('smart-student-slides-')) toRemove.push(k);
        }
        toRemove.forEach(k => localStorage.removeItem(k));
      } catch (e) {
        console.warn('No se pudieron limpiar presentaciones por usuario:', e);
      }

      // ✅ NUEVO: Eliminar todas las configuraciones de calendario admin
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith('admin-calendar-')) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach(k => localStorage.removeItem(k));
  // Establecer año base 2025 tras el reset
  const BASE_YEAR = 2025;
  const defaultCfg = { showWeekends: true, holidays: [], summer: {}, winter: {} };
  localStorage.setItem(`admin-calendar-${BASE_YEAR}`, JSON.stringify(defaultCfg));
  localStorage.setItem('admin-last-bulk-year', String(BASE_YEAR));
      } catch (e) {
        console.warn('No se pudieron limpiar las configuraciones del calendario admin:', e);
      }

      toast({
        title: translate('systemReset') || 'System reset',
        description: translate('configDataDeletedDescription') || 'Todos los datos han sido eliminados',
        variant: 'default'
      });

      setShowResetDialog(false);

      // Reestablecer configuración base con maxStudentsPerSection=45 para futuros inicios
      try {
        LocalStorageManager.setConfig({
          allowMultipleTeachersPerSubject: false,
          maxStudentsPerSection: 45,
          autoGenerateUsernames: true,
          defaultPasswordLength: 8,
          grading: getGradingConfig?.() || undefined
        } as any);
      } catch {}

      // Refresh page
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (error) {
      toast({
        title: translate('error') || 'Error',
        description: translate('configResetSystemError') || 'No se pudo reiniciar el sistema',
        variant: 'destructive'
      });
    }
  };

  const regeneratePasswords = async () => {
    setIsLoading(true);
    try {
      const students = LocalStorageManager.getStudents();
      const teachers = LocalStorageManager.getTeachers();
      
      let updatedCount = 0;

      // Update main users array with new passwords
  const allUsers = LocalStorageManager.getUsers();
      const updatedUsers = allUsers.map((user: any) => {
        const newPassword = UsernameGenerator.generateRandomPassword(config.defaultPasswordLength);
        updatedCount++;
        return { ...user, password: newPassword };
      });

  LocalStorageManager.setUsers(updatedUsers);

      toast({
        title: translate('configPasswordsRegeneratedTitle') || 'Contraseñas regeneradas',
        description: translate('configPasswordsRegeneratedDescription') || 'Se regeneraron {{count}} contraseñas'.replace('{{count}}', updatedCount.toString()),
        variant: 'default'
      });
    } catch (error) {
      toast({
        title: translate('error') || 'Error',
        description: translate('configPasswordsRegeneratedError') || 'No se pudieron regenerar las contraseñas',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Functions for user creation modal
  const handleCreateUser = async () => {
    try {
      // Validation
      if (!createUserFormData.name.trim()) {
        toast({
          title: translate('error') || 'Error',
          description: translate('userManagementFillAllFields') || 'Por favor, completa todos los campos requeridos',
          variant: 'destructive'
        });
        return;
      }

      // RUT validation (required for all users)
  const rut = cleanRut((createUserFormData as any).rut?.trim() || '');
      if (!rut) {
        toast({
          title: translate('userManagementValidationError') || 'Error de validación',
          description: translate('userManagementRutRequired') || 'El RUT es requerido',
          variant: 'destructive'
        });
        return;
      }
    if (!validateRut(rut)) {
        toast({
          title: translate('userManagementValidationError') || 'Error de validación',
      description: translate('userManagementRutInvalid') || 'RUT inválido',
          variant: 'destructive'
        });
        return;
      }

      // Password validation for manual input
      if (!createUserFormData.autoGenerate) {
        if (!createUserFormData.username.trim() || !createUserFormData.password.trim()) {
          toast({
            title: translate('error') || 'Error',
            description: translate('userManagementFillAllFields') || 'Por favor, completa todos los campos requeridos',
            variant: 'destructive'
          });
          return;
        }
        if (createUserFormData.password !== createUserFormData.confirmPassword) {
          toast({
            title: translate('error') || 'Error',
            description: translate('userManagementPasswordsDoNotMatch') || 'Las contraseñas no coinciden',
            variant: 'destructive'
          });
          return;
        }
      }

      // Student validation
      if (createUserFormData.role === 'student' && (!createUserFormData.courseId || !createUserFormData.section)) {
        toast({
          title: translate('error') || 'Error',
          description: translate('userManagementSelectCourseSection') || 'Por favor, selecciona un curso y una sección',
          variant: 'destructive'
        });
        return;
      }

      // Teacher validation
      if (createUserFormData.role === 'teacher' && (!createUserFormData.selectedSubjects || createUserFormData.selectedSubjects.length === 0)) {
        toast({
          title: translate('error') || 'Error',
          description: translate('userManagementSelectSubject') || 'Por favor, selecciona una materia',
          variant: 'destructive'
        });
        return;
      }

      // Generate credentials if auto-generate is enabled
      const username = createUserFormData.autoGenerate 
        ? UsernameGenerator.generateFromName(createUserFormData.name, createUserFormData.role)
        : createUserFormData.username.trim();
      
      const password = createUserFormData.autoGenerate
        ? UsernameGenerator.generateRandomPassword(config.defaultPasswordLength)
        : createUserFormData.password;

      const baseUser = {
        id: crypto.randomUUID(),
        username: username,
        name: createUserFormData.name.trim(),
        email: createUserFormData.email.trim(),
  rut,
        role: createUserFormData.role,
        password: password, // ✅ Agregar password al baseUser
        displayName: createUserFormData.name.trim(), // ✅ Agregar displayName
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      if (createUserFormData.role === 'student') {
        const newStudent = {
          ...baseUser,
          uniqueCode: EducationCodeGenerator.generateStudentCode(),
          role: 'student',
          courseId: createUserFormData.courseId,
          sectionId: createUserFormData.section,
          academicYear: year
        };

        const students = LocalStorageManager.getStudents();
        const updatedStudents = [...students, newStudent];
        LocalStorageManager.setStudents(updatedStudents);

      } else if (createUserFormData.role === 'teacher') {
        const newTeacher = {
          ...baseUser,
          uniqueCode: EducationCodeGenerator.generateTeacherCode(),
          role: 'teacher',
          assignedSections: [],
          selectedSubjects: createUserFormData.selectedSubjects,
          academicYear: year
        };

        const teachers = LocalStorageManager.getTeachers();
        // Al agregar un profesor del año actual, preservar profesores de otros años
        const updatedTeachers = [
          ...teachers.filter((t:any)=> (typeof t?.academicYear === 'number' ? t.academicYear : (t?.createdAt ? new Date(t.createdAt).getFullYear() : undefined)) !== year),
          newTeacher
        ];
        LocalStorageManager.setTeachers(updatedTeachers);

      } else if (createUserFormData.role === 'admin') {
        const newAdmin = {
          ...baseUser,
          uniqueCode: EducationCodeGenerator.generateAdminCode(),
          role: 'admin',
          displayName: createUserFormData.name.trim(),
          activeCourses: [],
          password: password,
          academicYear: year
        };

        const administrators = JSON.parse(localStorage.getItem('smart-student-administrators') || '[]');
        const updatedAdministrators = [...administrators, newAdmin];
        localStorage.setItem('smart-student-administrators', JSON.stringify(updatedAdministrators));
      }

      // Save to main users array
  const allUsers = LocalStorageManager.getUsers();
      console.log('🔍 [USUARIO DEBUG] Usuarios antes de agregar:', allUsers.length);
      
      // Preparar datos específicos según el rol
      let courseNames: string[] = [];
      let additionalData: any = {};
      
      if (createUserFormData.role === 'student' && createUserFormData.courseId) {
        const course = LocalStorageManager.getCourses().find((c: any) => c.id === createUserFormData.courseId);
        courseNames = course ? [course.name] : ['4to Básico'];
        // Agregar datos específicos para estudiantes
        additionalData.assignedTeachers = {
          'Matemáticas': 'jorge',
          'Ciencias Naturales': 'carlos',
          'Lenguaje y Comunicación': 'jorge',
          'Historia, Geografía y Ciencias Sociales': 'carlos'
        };
      } else if (createUserFormData.role === 'student') {
        // ✅ FALLBACK: Si es estudiante pero no tiene courseId, asignar curso por defecto
        courseNames = ['4to Básico'];
        additionalData.assignedTeachers = {
          'Matemáticas': 'jorge',
          'Ciencias Naturales': 'carlos',
          'Lenguaje y Comunicación': 'jorge',
          'Historia, Geografía y Ciencias Sociales': 'carlos'
        };
      } else if (createUserFormData.role === 'teacher' && createUserFormData.selectedSubjects) {
        // Para profesores, asignar cursos básicos por defecto
        courseNames = ['4to Básico'];
        additionalData.teachingAssignments = createUserFormData.selectedSubjects.map((subjectId: string) => {
          const subject = LocalStorageManager.getSubjects().find((s: any) => s.id === subjectId);
          return {
            teacherUsername: username,
            teacherName: createUserFormData.name.trim(),
            subject: subject?.name || 'Materia desconocida',
            courses: ['4to Básico']
          };
        });
      } else if (createUserFormData.role === 'teacher') {
        // ✅ FALLBACK: Si es profesor pero no tiene materias, asignar configuración básica
        courseNames = ['4to Básico'];
        additionalData.teachingAssignments = [{
          teacherUsername: username,
          teacherName: createUserFormData.name.trim(),
          subject: 'Matemáticas',
          courses: ['4to Básico']
        }];
      } else if (createUserFormData.role === 'admin') {
        // ✅ Los administradores no necesitan cursos específicos pero sí el array vacío
        courseNames = [];
      }
      
      // ✅ GARANTIZAR que siempre tengamos todos los campos mínimos necesarios
      const newUserForMain = {
        ...baseUser,
  academicYear: year,
        activeCourses: courseNames, // ✅ Siempre definido como array
        ...additionalData
      };
      
      // ✅ VALIDACIÓN ADICIONAL: Verificar que tenga todos los campos requeridos
      const requiredFields = ['id', 'username', 'role', 'displayName', 'activeCourses', 'password'];
      const missingFields = requiredFields.filter(field => 
        newUserForMain[field] === undefined || newUserForMain[field] === null ||
        (field === 'activeCourses' && !Array.isArray(newUserForMain[field]))
      );
      
      if (missingFields.length > 0) {
        console.error('❌ [USUARIO DEBUG] Campos faltantes:', missingFields);
        toast({
          title: translate('error') || 'Error',
          description: `Error en creación: faltan campos ${missingFields.join(', ')}`,
          variant: 'destructive'
        });
        return;
      }
      
      console.log('🔍 [USUARIO DEBUG] Usuario a agregar:', newUserForMain);
      
      const updatedAllUsers = [...allUsers, newUserForMain];
  LocalStorageManager.setUsers(updatedAllUsers);
      
      // Disparar eventos de sincronización global
      try {
        window.dispatchEvent(new CustomEvent('usersUpdated', { detail: { action: 'create', userType: createUserFormData.role, source: 'admin-config' } }));
        if (createUserFormData.role === 'student') {
          window.dispatchEvent(new CustomEvent('studentAssignmentsChanged', { detail: { action: 'create' } }));
        }
      } catch {}

  console.log('✅ [USUARIO DEBUG] Usuario guardado (LocalStorageManager.setUsers)');
      console.log('📊 [USUARIO DEBUG] Total usuarios ahora:', updatedAllUsers.length);

      // Show success message with credentials if auto-generated
      if (createUserFormData.autoGenerate) {
        toast({
          title: translate('success') || 'Éxito',
          description: `${translate('userManagementUserCreated') || 'Usuario creado exitosamente'}. ${translate('userManagementCredentials') || 'Credenciales'}: ${username} / ${password}`,
          duration: 8000
        });
      } else {
        toast({
          title: translate('success') || 'Éxito',
          description: translate('userManagementUserCreated') || 'Usuario creado exitosamente',
        });
      }

      // Reset form and close modal
      resetCreateUserForm();
      setShowCreateUserDialog(false);

      // Refresh the user list to show the new user
      setRefreshUsers(prev => prev + 1);

      toast({
        title: translate('userManagementSuccess') || 'Éxito',
        description: `${
          createUserFormData.role === 'student' ? translate('userManagementStudent') || 'Estudiante' : 
          createUserFormData.role === 'teacher' ? translate('userManagementTeacher') || 'Profesor' : 
          translate('userManagementAdministrador') || 'Administrador'
        } ${translate('userManagementCreatedSuccessfully') || 'creado exitosamente'}`,
        variant: 'default'
      });
    } catch (error) {
      toast({
        title: translate('error') || 'Error',
        description: translate('userManagementCreateUserError') || 'Error al crear el usuario',
        variant: 'destructive'
      });
    }
  };

  const resetCreateUserForm = () => {
    setCreateUserFormData({
      name: '',
      email: '',
  rut: '',
      role: 'student',
      username: '',
      password: '',
      confirmPassword: '',
      autoGenerate: true,
      courseId: '',
      section: '',
      subject: '',
      selectedSubjects: []
    });
  };

  // Function to get role badge colors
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

  // Recalcular stats al cambiar statsRefreshKey para forzar render
  const stats = getSystemStatistics();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center">
            <SettingsIcon className="w-6 h-6 mr-2 text-blue-500" />
            {translate('configSystemTitle') || 'Configuración del Sistema'}
          </h2>
          <p className="text-muted-foreground">
            {translate('configSystemSubtitle') || 'Administra la configuración y mantén el sistema'}
          </p>
        </div>
        {/* Selector de Año Académico a la derecha + Exportar */}
        <div className="flex flex-wrap gap-2 items-center">
          <div className="flex items-center gap-2 mr-2">
            <Label className="text-sm" htmlFor="year-select-config">{translate('calendarYear') || 'Año'}</Label>
            <Select value={String(year)} onValueChange={(v) => setYear(parseInt(v, 10))}>
              <SelectTrigger id="year-select-config" className="w-[110px]">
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
            variant="outline"
            onClick={handleExportYearData}
            className="border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800 transition-colors"
            title={t('exportThisYear', 'Exportar datos del año actual')}
          >
            <Download className="w-4 h-4 mr-2" />
            {t('export', 'Exportar')}
          </Button>
        </div>
      </div>

      {/* System Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center">
              <Users className="w-4 h-4 mr-2" />
              {translate('configTotalUsersTitle') || 'Usuarios Totales'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalUsers}</div>
            <div className="text-xs text-muted-foreground mt-1">
              {stats.students} {translate('configStudentsTeachersText')?.replace('{{teachers}}', stats.teachers) || `estudiantes, ${stats.teachers} profesores`}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center">
              <Database className="w-4 h-4 mr-2" />
              {translate('configAcademicStructureTitle') || 'Estructura Académica'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.courses}</div>
            <div className="text-xs text-muted-foreground mt-1">
              {translate('configSectionsSubjectsText')?.replace('{{sections}}', stats.sections).replace('{{subjects}}', stats.subjects) || `${stats.sections} secciones, ${stats.subjects} asignaturas`}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center">
              <CheckCircle className="w-4 h-4 mr-2" />
              {translate('configAssignmentsTitle') || 'Asignaciones'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.assignments}</div>
            <div className="text-xs text-muted-foreground mt-1">
              {translate('configAssignedText')?.replace('{{students}}', stats.assignedStudents).replace('{{teachers}}', stats.assignedTeachers) || `${stats.assignedStudents} est. asignados, ${stats.assignedTeachers} prof. asignados`}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* System Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <SettingsIcon className="w-5 h-5 mr-2" />
            {translate('configGeneralTitle') || 'Configuración General'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* User Management Settings */}
            <div className="space-y-4">
              <h4 className="font-medium">{translate('configUserManagementTitle') || 'Gestión de Usuarios'}</h4>
              
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <Label htmlFor="autoGenerateUsernames" className="text-sm font-medium">
                    {translate('configAutoGenerateUsernamesLabel') || 'Generar usuarios automáticamente'}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {translate('configAutoGenerateUsernamesDesc') || 'Crear nombres de usuario basados en el nombre completo'}
                  </p>
                </div>
                <Switch
                  id="autoGenerateUsernames"
                  checked={config.autoGenerateUsernames}
                  onCheckedChange={(checked) => 
                    setConfig(prev => ({ ...prev, autoGenerateUsernames: checked }))
                  }
                  className="data-[state=checked]:bg-blue-500 data-[state=unchecked]:bg-gray-300 dark:data-[state=unchecked]:bg-gray-600"
                />
              </div>

              <div>
                <Label htmlFor="defaultPasswordLength">{translate('configDefaultPasswordLengthLabel') || 'Longitud de contraseña por defecto'}</Label>
                <Input
                  id="defaultPasswordLength"
                  type="number"
                  min="6"
                  max="20"
                  value={config.defaultPasswordLength}
                  onChange={(e) => 
                    setConfig(prev => ({ 
                      ...prev, 
                      defaultPasswordLength: parseInt(e.target.value) || 8 
                    }))
                  }
                  className="w-20"
                />
              </div>
            </div>

            {/* Academic Settings */}
            <div className="space-y-4">
              <h4 className="font-medium">{translate('configAcademicTitle') || 'Configuración Académica'}</h4>
              
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <Label htmlFor="allowMultipleTeachers" className="text-sm font-medium">
                    {translate('configMultipleTeachersLabel') || 'Múltiples profesores por asignatura'}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {translate('configMultipleTeachersDesc') || 'Permitir varios profesores en la misma asignatura'}
                  </p>
                </div>
                <Switch
                  id="allowMultipleTeachers"
                  checked={config.allowMultipleTeachersPerSubject}
                  onCheckedChange={(checked) => 
                    setConfig(prev => ({ ...prev, allowMultipleTeachersPerSubject: checked }))
                  }
                  className="data-[state=checked]:bg-blue-500 data-[state=unchecked]:bg-gray-300 dark:data-[state=unchecked]:bg-gray-600"
                />
              </div>

              <div>
                <Label htmlFor="maxStudentsPerSection">{translate('configMaxStudentsLabel') || 'Máximo estudiantes por sección'}</Label>
                <Input
                  id="maxStudentsPerSection"
                  type="number"
                  min="10"
                  max="50"
                  value={config.maxStudentsPerSection}
                  onChange={(e) => 
                    setConfig(prev => ({ 
                      ...prev, 
                      maxStudentsPerSection: parseInt(e.target.value) || 45 
                    }))
                  }
                  className="w-20"
                />
              </div>
            </div>
          </div>

          {/* Escala de calificaciones */}
          <div className="space-y-3 p-3 border rounded-lg">
            <h4 className="font-medium">{t('gradingScaleTitle','Escala de calificaciones')}</h4>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
              <div className="md:col-span-1">
                <Label>{t('gradingMode','Modo')}</Label>
                <Select
                  value={(config.grading?.mode) || 'percent'}
                  onValueChange={(v) => setConfig(prev => ({
                    ...prev,
                    grading: {
                      mode: (v as any),
                      min: prev.grading?.min ?? (v === 'percent' ? 0 : 1),
                      max: prev.grading?.max ?? (v === 'percent' ? 100 : 7),
                      passPercent: prev.grading?.passPercent ?? 60,
                      label: prev.grading?.label ?? (v === 'percent' ? '%' : undefined)
                    }
                  }))}
                >
                  <SelectTrigger><SelectValue placeholder={t('gradingMode','Modo')} /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent">{t('gradingModePercent','Porcentaje (0–100)')}</SelectItem>
                    <SelectItem value="numeric">{t('gradingModeNumeric','Numérica (p.ej. 1–7, 1–10)')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t('gradingMin','Mínimo')}</Label>
                <Input
                  type="number"
                  value={config.grading?.min ?? (config.grading?.mode === 'numeric' ? 1 : 0)}
                  onChange={(e)=> setConfig(prev => ({...prev, grading: { ...(prev.grading||{ mode: 'percent', min: 0, max: 100 }), min: Number(e.target.value) }}))}
                />
              </div>
              <div>
                <Label>{t('gradingMax','Máximo')}</Label>
                <Input
                  type="number"
                  value={config.grading?.max ?? (config.grading?.mode === 'numeric' ? 7 : 100)}
                  onChange={(e)=> setConfig(prev => ({...prev, grading: { ...(prev.grading||{ mode: 'percent', min: 0, max: 100 }), max: Number(e.target.value) }}))}
                />
              </div>
              <div>
                <Label>{t('gradingPassThreshold','Umbral Aprobación (%)')}</Label>
                <Input
                  type="number"
                  min={0} max={100}
                  value={config.grading?.passPercent ?? 60}
                  onChange={(e)=> setConfig(prev => ({...prev, grading: { ...(prev.grading||{ mode: 'percent', min: 0, max: 100 }), passPercent: Number(e.target.value) }}))}
                />
              </div>
              <div>
                <Label>{t('gradingLabel','Etiqueta')}</Label>
                <Input
                  placeholder={config.grading?.mode === 'percent' ? '%' : `${config.grading?.min ?? ''}–${config.grading?.max ?? ''}`}
                  value={config.grading?.label ?? ''}
                  onChange={(e)=> setConfig(prev => ({...prev, grading: { ...(prev.grading||{ mode: 'percent', min: 0, max: 100 }), label: e.target.value }}))}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">{t('gradingScaleNote','Esta escala afecta tareas, evaluaciones y gráficos. Los datos se normalizan internamente a porcentaje para cálculos.')}</p>
          </div>

          <div className="pt-4 border-t">
            <Button 
              onClick={saveConfiguration}
              disabled={isLoading}
              className="w-full sm:w-auto bg-blue-500 hover:bg-blue-600"
            >
              <SettingsIcon className="w-4 h-4 mr-2" />
              {translate('configSaveButton') || 'Guardar Configuración'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Data Management */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Database className="w-5 h-5 mr-2" />
            {translate('configDataManagementTitle') || 'Gestión de Datos'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Export Data */}
            <div className="p-4 border border-blue-200 rounded-lg">
              <h4 className="font-medium mb-2 flex items-center text-blue-600">
                <Download className="w-4 h-4 mr-2 text-blue-500" />
                {translate('configExportDataTitle') || 'Exportar Datos'}
              </h4>
              <p className="text-sm text-muted-foreground mb-3">
                {translate('configExportDataDesc') || 'Descarga una copia de seguridad con asignaciones incluidas'}
              </p>
              <Button 
                onClick={exportSystemData}
                variant="outline" 
                className="w-full border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800"
              >
                <Download className="w-4 h-4 mr-2" />
                {translate('configExportButton') || 'Exportar'}
              </Button>
            </div>

            {/* Import Data */}
            <div className="p-4 border border-green-200 rounded-lg">
              <h4 className="font-medium mb-2 flex items-center text-green-600">
                <Upload className="w-4 h-4 mr-2 text-green-500" />
                {translate('configImportDataTitle') || 'Importar Datos'}
              </h4>
              <p className="text-sm text-muted-foreground mb-3">
                {translate('configImportDataDesc') || 'Restaura datos con aplicación automática de asignaciones'}
              </p>
              <div>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleImportData}
                  className="hidden"
                  id="import-file"
                />
                <Button 
                  onClick={() => document.getElementById('import-file')?.click()}
                  variant="outline" 
                  className="w-full border-green-300 text-green-700 hover:bg-green-50 hover:text-green-800"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  {translate('configImportButton') || 'Importar'}
                </Button>
              </div>
            </div>


            {/* ✅ NUEVA FUNCIONALIDAD: Validar Asignaciones */}
            <div className="p-4 border border-yellow-200 rounded-lg">
              <h4 className="font-medium mb-2 flex items-center text-yellow-600">
                <CheckCircle className="w-4 h-4 mr-2" />
                {translate('configValidateSystemTitle') || 'Validate System'}
              </h4>
              <p className="text-sm text-muted-foreground mb-3">
                {translate('configValidateSystemDesc') || 'Check the status of student-section assignments'}
              </p>
              <Button 
                onClick={() => {
                  console.log('🔍 [VALIDACIÓN MANUAL] Iniciando validación desde interfaz admin...');
                  if (typeof window.validarAsignacionesManualmente === 'function') {
                    const resultado = window.validarAsignacionesManualmente();
                    if (resultado.esValido) {
                      toast({
                        title: translate('configSystemValidTitle') || 'System valid',
                        description: translate('configSystemValidDesc') || 'All validations passed successfully',
                        variant: 'default'
                      });
                    } else {
                      toast({
                        title: translate('configProblemsDetectedTitle') || 'Problems detected',
                        description: `${translate('configProblemsDetectedDesc') || 'Problems found in the system'}: ${resultado.problemas.length}`,
                        variant: 'destructive'
                      });
                    }
                  } else if (typeof window.validarDesdeAdmin === 'function') {
                    window.validarDesdeAdmin();
                  } else {
                    toast({
                      title: translate('configFunctionUnavailableTitle') || 'Function not available',
                      description: translate('configValidationNotLoadedDesc') || 'Validation system not loaded. Refresh the page.',
                      variant: 'destructive'
                    });
                  }
                }}
                variant="outline" 
                className="w-full border-yellow-300 text-yellow-700 hover:bg-yellow-50 hover:text-yellow-800"
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                {translate('configValidateButton') || 'Validate'}
              </Button>
            </div>

            {/* ✅ NUEVA FUNCIONALIDAD: Auto-Corregir */}
            <div className="p-4 border border-green-200 rounded-lg">
              <h4 className="font-medium mb-2 flex items-center text-green-600">
                <RefreshCw className="w-4 h-4 mr-2" />
                {translate('configAutoFixTitle') || 'Auto-Correct'}
              </h4>
              <p className="text-sm text-muted-foreground mb-3">
                {translate('configAutoFixDesc') || 'Apply dynamic assignment correction automatically'}
              </p>
              <Button 
                onClick={() => {
                  console.log('🔄 [AUTO-CORRECCIÓN] Iniciando corrección desde interfaz admin...');
                  if (typeof window.regenerarAsignacionesDinamicas === 'function') {
                    const resultado = window.regenerarAsignacionesDinamicas();
                    if (resultado.exito) {
                      toast({
                        title: translate('configAutoFixSuccessTitle') || 'Auto-correction applied',
                        description: `${resultado.asignacionesCreadas} ${translate('configAutoFixSuccessDesc') || 'assignments corrected automatically'}`,
                        variant: 'default'
                      });
                      setTimeout(() => {
                        setRefreshUsers(prev => prev + 1);
                      }, 1000);
                    } else {
                      toast({
                        title: translate('configAutoFixErrorTitle') || 'Auto-correction error',
                        description: translate('configAutoFixErrorDesc') || 'Auto-correction could not be completed',
                        variant: 'destructive'
                      });
                    }
                  } else if (typeof window.aplicarCorreccionAutomatica === 'function') {
                    window.aplicarCorreccionAutomatica();
                  } else {
                    toast({
                      title: translate('configFunctionUnavailableTitle') || 'Function not available',
                      description: translate('configAutoFixNotLoadedDesc') || 'Auto-correction system not loaded. Refresh the page.',
                      variant: 'destructive'
                    });
                  }
                }}
                variant="outline" 
                className="w-full border-green-300 text-green-700 hover:bg-green-50 hover:text-green-800"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                {translate('configAutoFixButton') || 'Fix'}
              </Button>
            </div>
            {/* Cierre primera fila */}
          </div>

          {/* Segunda fila: Carga masiva + Profesores por año + Reiniciar */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">

            {/* Carga masiva por Excel (Estudiantes principalmente) */}
            <div className="p-4 border border-purple-200 rounded-lg flex flex-col">
              <h4 className="font-medium mb-2 flex items-center">
                <Upload className="w-4 h-4 mr-2 text-purple-500" />
                {translate('configBulkExcelTitle') || 'Estudiantes por Año (Excel)'}
              </h4>
              <p className="text-sm text-muted-foreground mb-3 text-justify">
                {translate('configBulkExcelDesc') || 'Carga anual de estudiantes con asignaciones automáticas. También admite profesores y admins. Si "subjects" está vacío para un estudiante, se habilita para todas las materias del curso.'}
              </p>
              {/* Selector de Año Académico */}
              <div className="mb-3 grid grid-cols-2 gap-2 items-end">
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-sm opacity-80 block mb-1">{translate('calendarYear') || 'Año'}</label>
                  <input
                    type="number"
                    value={bulkYear}
                    onChange={(e) => setBulkYear(parseInt(e.target.value || String(new Date().getFullYear()), 10))}
                    className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
                    min={2000}
                    max={2100}
                  />
                </div>
              </div>
              {/* Pasos sugeridos para evitar errores en la carga */}
              <ol className="text-sm list-decimal ml-5 mb-3 text-muted-foreground">
                <li>{translate('configBulkExcelStep1') || 'Create courses'}</li>
                <li>{translate('configBulkExcelStep2') || 'Create sections'}</li>
                <li>{translate('configBulkExcelStep3') || 'Then upload the information with the Excel'}</li>
              </ol>
              {/* input oculto fuera para permitir flex-1 en ambos botones */}
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleBulkExcelUpload}
                className="hidden"
                id="excel-file"
              />
              <div className="flex flex-col sm:flex-row gap-2 mt-auto">
                <Button 
                  onClick={downloadUsersExcelTemplate}
                  variant="outline"
                  disabled={isExcelProcessing}
                  className="flex-1 border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800"
                >
                  <Download className="w-4 h-4 mr-2" />
                  {translate('configBulkExcelDownloadTpl') || 'Download template'}
                </Button>
                <Button 
                  onClick={() => document.getElementById('excel-file')?.click()}
                  variant="outline"
                  disabled={isExcelProcessing}
                  className="flex-1 border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  {isExcelProcessing ? (translate('processing') || 'Processing...') : (translate('configBulkExcelUpload') || 'Upload Excel')}
                </Button>
              </div>

            </div>

            {/* Carga masiva de asignaciones de profesores */}
            <div className="p-4 border border-indigo-200 rounded-lg flex flex-col">
              <h4 className="font-medium mb-2 flex items-center">
                <Upload className="w-4 h-4 mr-2 text-indigo-500" />
                {translate('configBulkTeacherAssignmentsTitle') || 'Bulk upload: Teacher Assignments'}
              </h4>
              <p className="text-sm text-muted-foreground mb-3 text-justify">
                {translate('configBulkTeacherAssignmentsDesc') || 'Upload an Excel to assign teachers to courses/sections and subjects. If you leave “section” empty, it will apply to all sections in the course.'}
              </p>
              {/* Selector de Año Académico */}
              <div className="mb-3 grid grid-cols-2 gap-2 items-end">
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-sm opacity-80 block mb-1">{translate('calendarYear') || 'Año'}</label>
                  <input
                    type="number"
                    value={bulkYear}
                    onChange={(e) => setBulkYear(parseInt(e.target.value || String(new Date().getFullYear()), 10))}
                    className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
                    min={2000}
                    max={2100}
                  />
                </div>
              </div>
              <ol className="text-sm list-decimal ml-5 mb-3 text-muted-foreground">
                <li>{translate('configBulkTeacherAssignmentsStep1') || 'Make sure courses and sections are created'}</li>
                <li>{translate('configBulkTeacherAssignmentsStep2') || 'Teachers must exist in the system'}</li>
                <li>{translate('configBulkTeacherAssignmentsStep3') || 'Use subject abbreviations (e.g., MAT, LEN) or full names'}</li>
              </ol>
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleBulkTeacherAssignmentsUpload}
                className="hidden"
                id="excel-teacher-assignments-file"
              />
        <div className="flex flex-col sm:flex-row gap-2 mt-auto">
                <Button 
                  onClick={downloadTeacherAssignmentsTemplate}
                  variant="outline"
                  className="flex-1 border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800"
                >
                  <Download className="w-4 h-4 mr-2" />
                  {translate('configBulkTeacherAssignmentsDownloadTpl') || 'Download template'}
                </Button>
                <Button 
                  onClick={() => document.getElementById('excel-teacher-assignments-file')?.click()}
                  variant="outline"
                  className="flex-1 border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  {translate('configBulkTeacherAssignmentsUpload') || 'Upload Excel of assignments'}
                </Button>
              </div>
            </div>

            {/* Reset System (a la derecha) */}
            <div className="p-4 border border-red-200 rounded-lg">
              <h4 className="font-medium mb-2 flex items-center text-red-600">
                <AlertTriangle className="w-4 h-4 mr-2" />
                {translate('configResetSystemTitle') || 'Reset System'}
              </h4>
              <p className="text-sm text-muted-foreground mb-4 text-justify">
                {translate('configResetSystemDescDetailed') || translate('configResetSystemDesc') || 'Delete all system data (irreversible)'}
              </p>

              <Dialog open={showResetDialog} onOpenChange={setShowResetDialog}>
                <div className="flex justify-center mt-4 md:mt-6 lg:mt-8">
                  <DialogTrigger asChild>
                    <Button variant="destructive" className="w-full md:w-5/6 lg:w-5/6 max-w-xl h-16 text-lg font-semibold shadow-lg">
                      <Trash2 className="w-5 h-5 mr-2" />
                      {translate('configResetButton') || 'Reset'}
                    </Button>
                  </DialogTrigger>
                </div>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle className="flex items-center">
                      <AlertTriangle className="w-5 h-5 mr-2" />
                      {translate('configConfirmResetTitle') || 'Confirm System Reset'}
                    </DialogTitle>
                  </DialogHeader>
                  <div>
                    <ul className="text-sm mt-2 space-y-1 list-disc list-inside">
                      <li>{translate('configResetWarningItem1') || 'Todos los usuarios (estudiantes y profesores)'}</li>
                      <li>{translate('configResetWarningItem2') || 'Todas las secciones y asignaciones'}</li>
                      <li>{translate('configResetWarningItem3') || 'Contraseñas y datos de acceso'}</li>
                    </ul>
                    <p className="text-sm mt-2 font-medium">
                      {translate('configResetCannotUndo') || 'Esta acción no se puede deshacer.'}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="destructive"
                      onClick={resetAllData}
                      className="flex-1"
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      {translate('configConfirmResetButton') || 'Sí, reiniciar sistema'}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setShowResetDialog(false)}
                      className="flex-1"
                    >
                      {translate('configCancelButton') || 'Cancelar'}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Security Tools */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Shield className="w-5 h-5 mr-2" />
            {translate('configSecurityToolsTitle') || 'Herramientas de Seguridad'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Regenerate Passwords */}
            <div className="p-4 border rounded-lg flex flex-col flex-1">
              <h4 className="font-medium mb-2 flex items-center">
                <Key className="w-4 h-4 mr-2 text-orange-500" />
                {translate('configRegeneratePasswordsTitle') || 'Regenerar Contraseñas'}
              </h4>
              <p className="text-sm text-muted-foreground mb-3">
                {translate('configRegeneratePasswordsDesc') || 'Genera nuevas contraseñas para todos los usuarios del sistema'}
              </p>
              <Button 
                onClick={regeneratePasswords}
                disabled={isLoading}
                variant="outline" 
                className="mt-auto w-full border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                {translate('configRegenerateAllButton') || 'Regenerar Todas'}
              </Button>
            </div>

            {/* ✅ NUEVO: Reparar Usuarios */}
            <div className="p-4 border rounded-lg flex flex-col flex-1">
              <h4 className="font-medium mb-2 flex items-center">
                <Shield className="w-4 h-4 mr-2 text-blue-500" />
                {translate('configRepairUsersTitle') || 'Reparar Usuarios'}
              </h4>
              <p className="text-sm text-muted-foreground mb-3">
                {translate('configRepairUsersDesc') || 'Corrige usuarios con campos faltantes para garantizar acceso al login'}
              </p>
              <Button 
                onClick={repairExistingUsers}
                disabled={isLoading}
                variant="outline" 
                className="mt-auto w-full border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800"
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                {translate('configRepairUsersButton') || 'Reparar Usuarios'}
              </Button>
            </div>

            {/* System Health */}
            <div className="p-4 border rounded-lg flex flex-col h-full">
              <h4 className="font-medium mb-2 flex items-center">
                <CheckCircle className="w-4 h-4 mr-2 text-green-500" />
                {translate('configSystemStatusTitle') || 'Estado del Sistema'}
              </h4>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>{translate('configDataIntegrityLabel') || 'Integridad de datos:'}</span>
                  <Badge variant="default">OK</Badge>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span>{translate('configValidAssignmentsLabel') || 'Asignaciones válidas:'}</span>
                  <Badge variant="default">OK</Badge>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span>{translate('configUniqueCodesLabel') || 'Códigos únicos:'}</span>
                  <Badge variant="default">OK</Badge>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

  {/* Users Management Section — moved to bottom */}

  {/* Modal de confirmación de importación (UI del proyecto) */}
      <Dialog open={showImportConfirmDialog} onOpenChange={setShowImportConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {translate('configImportDataTitle') || 'Confirmar importación de datos'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-4 bg-amber-50 dark:bg-amber-950 rounded-md text-sm">
              {translate('configImportConfirm') || '¿Estás seguro de que quieres importar estos datos? Esto sobrescribirá todos los datos existentes.'}
            </div>
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setShowImportConfirmDialog(false);
                  setPendingImportData(null);
                  if (pendingImportInput) pendingImportInput.value = '';
                  setPendingImportInput(null);
                }}
              >
                {translate('configCancelButton') || 'Cancelar'}
              </Button>
              <Button
                className="bg-green-600 hover:bg-green-700"
                onClick={() => {
                  const data = pendingImportData;
                  const inputEl = pendingImportInput;
                  setShowImportConfirmDialog(false);
                  setPendingImportData(null);
                  setPendingImportInput(null);
                  performImport(data, inputEl);
                  // limpiar input si existe
                  if (inputEl) inputEl.value = '';
                }}
              >
                {translate('configConfirmImportButton') || 'Aceptar e importar'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Ventana emergente: Resultado de la última carga por Excel */}
      <Dialog open={showExcelSummaryDialog} onOpenChange={setShowExcelSummaryDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center">
              {excelImportSummary?.errors ? (
                <AlertTriangle className="w-5 h-5 mr-2 text-orange-500" />
              ) : (
                <CheckCircle className="w-5 h-5 mr-2 text-green-600" />
              )}
              {translate('configBulkExcelLastResultTitle') || 'Last bulk upload result'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {excelImportSummary && (
              <div className="text-sm space-y-1">
                <div>Año: <span className="font-semibold">{excelImportSummary.academicYear ?? year}</span></div>
                <div>{translate('configAdmins') || 'Admins'}: <span className="font-semibold">{excelImportSummary.admins}</span></div>
                <div>{translate('configTeachers') || 'Teachers'}: <span className="font-semibold">{excelImportSummary.teachers}</span></div>
                <div>{translate('configStudents') || 'Students'}: <span className="font-semibold">{excelImportSummary.students}</span></div>
                <div>{translate('configErrors') || 'Errors'}: <span className={`font-semibold ${excelImportSummary.errors ? 'text-red-600' : ''}`}>{excelImportSummary.errors}</span></div>
              </div>
            )}
            {excelImportSummary?.errors && excelImportSummary?.errorMessages?.length ? (
              <div className="text-xs">
                <div className="font-medium mb-1">{translate('configErrorDetails') || 'Error details:'}</div>
                <ul className="list-disc list-inside space-y-1 max-h-64 overflow-auto pr-2">
                  {excelImportSummary.errorMessages.map((msg, idx) => (
                    <li key={`excel-error-dialog-${idx}`} className="text-red-700 dark:text-red-300">
                      {msg}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="flex justify-end">
              <Button
                variant="outline"
                className="border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800 transition-colors"
                onClick={() => setShowExcelSummaryDialog(false)}
              >
                {translate('close') || 'Cerrar'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

  {/* Secciones: Carga masiva (Tareas/Evaluaciones + Asistencia) en la misma fila */}
  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
  <Card className="h-full">
        <CardHeader>
          <CardTitle className="flex items-center">
            <Upload className="w-5 h-5 mr-2" />
            {translate('configBulkTasksEvaluationsTitle') || 'Bulk upload: Tasks and Evaluations'}
          </CardTitle>
        </CardHeader>
        <CardContent>
      <div className="p-4 border rounded-lg flex flex-col h-full">
            <p className="text-sm text-muted-foreground mb-3">
              {translate('configBulkTasksEvaluationsDesc') || 'Use Excel to create tasks or evaluations by course/section. “test” is considered an evaluation.'}
            </p>
            <input type="file" accept=".xlsx,.xls" onChange={handleBulkTasksEvaluationsUpload} className="hidden" id="excel-tasksevals-file" />
            <div className="mt-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
                <Button onClick={downloadTasksEvaluationsTemplate} variant="outline" className="h-11 border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800">
                <Download className="w-4 h-4 mr-2" /> {translate('configDownloadTemplate') || 'Download template'}
                </Button>
                <Button onClick={() => document.getElementById('excel-tasksevals-file')?.click()} variant="outline" className="h-11 border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800">
                <Upload className="w-4 h-4 mr-2" /> {translate('configUploadTasksEvaluationsExcel') || 'Upload tasks/evaluations Excel'}
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

  {/* Sección: Carga masiva Asistencia */}
  <Card className="h-full">
        <CardHeader>
          <CardTitle className="flex items-center">
            <Upload className="w-5 h-5 mr-2" />
            {translate('configBulkAttendanceTitle') || 'Bulk upload: Attendance'}
          </CardTitle>
        </CardHeader>
        <CardContent>
      <div className="p-4 border rounded-lg flex flex-col h-full">
            <p className="text-sm text-muted-foreground mb-3">
              {translate('configBulkAttendanceDesc') || 'Record attendance by student, date and section. States: present, absent, tardy.'}
            </p>
            <input type="file" accept=".xlsx,.xls" onChange={handleBulkAttendanceUpload} className="hidden" id="excel-attendance-file" />
            <div className="mt-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-8">
                <Button onClick={downloadAttendanceTemplate} variant="outline" className="h-11 border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800">
                <Download className="w-4 h-4 mr-2" /> {translate('configDownloadTemplate') || 'Download template'}
                </Button>
                <Button onClick={() => document.getElementById('excel-attendance-file')?.click()} variant="outline" className="h-11 border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800">
                <Upload className="w-4 h-4 mr-2" /> {translate('configUploadAttendanceExcel') || 'Upload attendance Excel'}
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
  </div>

  {/* Usuarios del Sistema (ubicado al final) */}
      <UserManagementSection 
        showCreateUserDialog={showCreateUserDialog}
        setShowCreateUserDialog={setShowCreateUserDialog}
        createUserFormData={createUserFormData}
        setCreateUserFormData={setCreateUserFormData}
        handleCreateUser={handleCreateUser}
        resetCreateUserForm={resetCreateUserForm}
        getRoleColor={getRoleColor}
        getRoleIcon={getRoleIcon}
        availableCourses={availableCourses}
        availableSections={availableSections}
        availableSubjects={availableSubjects}
        refreshUsers={refreshUsers}
        activeYear={year}
      />
    </div>
  );
}

// New component for user management
function UserManagementSection({ 
  showCreateUserDialog, 
  setShowCreateUserDialog, 
  createUserFormData, 
  setCreateUserFormData, 
  handleCreateUser, 
  resetCreateUserForm,
  getRoleColor,
  getRoleIcon,
  availableCourses,
  availableSections,
  availableSubjects,
  refreshUsers,
  activeYear
}: {
  showCreateUserDialog: boolean;
  setShowCreateUserDialog: (value: boolean) => void;
  createUserFormData: any;
  setCreateUserFormData: (value: any) => void;
  handleCreateUser: () => Promise<void>;
  resetCreateUserForm: () => void;
  getRoleColor: (role: string) => string;
  getRoleIcon: (role: string) => React.ReactElement | null;
  availableCourses: any[];
  availableSections: any[];
  availableSubjects: any[];
  refreshUsers: number;
  activeYear: number;
}) {
  const { toast } = useToast();
  const { translate } = useLanguage();
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRole, setFilterRole] = useState('all');
  // Filtro por año activo siempre habilitado (se oculta el switch en UI)
  const [onlyActiveYear] = useState(true);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editingUser, setEditingUser] = useState<any>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [userToDelete, setUserToDelete] = useState<any>(null);
  const MAX_DEFAULT_USERS = 100;

  useEffect(() => {
    loadAllUsers();
  }, [refreshUsers]);

  useEffect(() => {
    filterUsers();
  }, [allUsers, searchTerm, filterRole, onlyActiveYear, activeYear]);

  const loadAllUsers = () => {
    try {
      const students = LocalStorageManager.getStudents();
      const teachers = LocalStorageManager.getTeachers();
  const mainUsers = LocalStorageManager.getUsers();
      
      // Create a comprehensive user list
      const userMap = new Map();

      // Add admins from main users (those not in students or teachers)
  mainUsers.forEach((user: any) => {
    if (user && user.username && !students.find((s: any) => s.username === user.username) && 
      !teachers.find((t: any) => t.username === user.username)) {
          userMap.set(user.username, {
            id: user.id || crypto.randomUUID(),
            username: user.username || 'Sin usuario',
            name: user.name || 'Sin nombre',
            email: user.email || '',
            role: user.role || 'admin',
            type: 'admin',
            password: user.password || 'N/A',
            createdAt: user.createdAt || new Date(),
            isActive: user.isActive !== undefined ? user.isActive : true,
            academicYear: typeof user?.academicYear === 'number' 
              ? user.academicYear 
              : (user?.createdAt ? new Date(user.createdAt).getFullYear() : activeYear)
          });
        }
      });

      // Add students
    students.forEach((student: any) => {
        if (student && student.username) {
      const mainUser = mainUsers.find((u: any) => u && u.username === student.username);
          userMap.set(student.username, {
            id: student.id || crypto.randomUUID(),
            username: student.username || 'Sin usuario',
            name: student.name || 'Sin nombre',
            email: student.email || '',
            password: mainUser?.password || 'N/A',
            type: 'student',
            role: 'student',
            uniqueCode: student.uniqueCode || '',
            courseId: student.courseId || '',
            sectionId: student.sectionId || '',
            createdAt: student.createdAt || new Date(),
            isActive: student.isActive !== undefined ? student.isActive : true,
            academicYear: typeof student?.academicYear === 'number' 
              ? student.academicYear 
              : (student?.createdAt ? new Date(student.createdAt).getFullYear() : activeYear)
          });
        }
      });

      // Add teachers
    teachers.forEach((teacher: any) => {
        if (teacher && teacher.username) {
      const mainUser = mainUsers.find((u: any) => u && u.username === teacher.username);
          userMap.set(teacher.username, {
            id: teacher.id || crypto.randomUUID(),
            username: teacher.username || 'Sin usuario',
            name: teacher.name || 'Sin nombre',
            email: teacher.email || '',
            password: mainUser?.password || 'N/A',
            type: 'teacher',
            role: 'teacher',
            uniqueCode: teacher.uniqueCode || '',
            selectedSubjects: teacher.selectedSubjects || [],
            assignedSections: teacher.assignedSections || [],
            createdAt: teacher.createdAt || new Date(),
            isActive: teacher.isActive !== undefined ? teacher.isActive : true,
            academicYear: typeof teacher?.academicYear === 'number' 
              ? teacher.academicYear 
              : (teacher?.createdAt ? new Date(teacher.createdAt).getFullYear() : activeYear)
          });
        }
      });

      const rolePriority: Record<string, number> = { admin: 0, teacher: 1, student: 2 };
      const users = Array.from(userMap.values()).sort((a, b) => {
        const pa = rolePriority[a.type] ?? 99;
        const pb = rolePriority[b.type] ?? 99;
        if (pa !== pb) return pa - pb;
        const nameA = (a.name || '').toString();
        const nameB = (b.name || '').toString();
        return nameA.localeCompare(nameB);
      });
      setAllUsers(users);
    } catch (error) {
      console.error('Error loading users:', error);
      setAllUsers([]);
    }
  };

  const filterUsers = () => {
    const term = searchTerm.trim().toLowerCase();
    let filtered = allUsers;

    // Helper: check year membership
    const inYear = (u: any) => {
      const y = typeof u?.academicYear === 'number' 
        ? u.academicYear 
        : (u?.createdAt ? new Date(u.createdAt).getFullYear() : undefined);
      return y === activeYear;
    };

    if (!term) {
      // Vista por defecto: opcionalmente restringir al año activo
      if (onlyActiveYear) {
        filtered = filtered.filter(inYear);
      }
      if (filterRole !== 'all') {
        filtered = filtered.filter(u => u.type === filterRole);
      }
      setFilteredUsers(filtered.slice(0, MAX_DEFAULT_USERS));
      return;
    }

    // When searching: require year match + term match
    filtered = filtered.filter(u => inYear(u) && (
      (u.name || '').toLowerCase().includes(term) ||
      (u.username || '').toLowerCase().includes(term)
    ));

    if (filterRole !== 'all') {
      filtered = filtered.filter(u => u.type === filterRole);
    }

    setFilteredUsers(filtered);
  };

  const handleEditUser = (user: any) => {
    setEditingUser(user);
    setShowEditDialog(true);
  };

  const handleDeleteUser = (user: any) => {
    setUserToDelete(user);
    setShowDeleteDialog(true);
  };

  const confirmDeleteUser = () => {
    try {
      // Remove from respective collections
      if (userToDelete.type === 'student') {
        const students = LocalStorageManager.getStudents();
  const updatedStudents = students.filter((s: any) => s.id !== userToDelete.id);
        LocalStorageManager.setStudents(updatedStudents);
      } else if (userToDelete.type === 'teacher') {
        const teachers = LocalStorageManager.getTeachers();
  const updatedTeachers = teachers.filter((t: any) => t.id !== userToDelete.id);
        LocalStorageManager.setTeachers(updatedTeachers);
      }

      // Remove from main users
  const mainUsers = LocalStorageManager.getUsers();
      const updatedMainUsers = mainUsers.filter((u: any) => u.username !== userToDelete.username);
  LocalStorageManager.setUsers(updatedMainUsers);

      // Notificar eliminación
      try {
        window.dispatchEvent(new CustomEvent('usersUpdated', { detail: { action: 'delete', userType: userToDelete.type, source: 'admin-config' } }));
        if (userToDelete.type === 'student') {
          window.dispatchEvent(new CustomEvent('studentAssignmentsChanged', { detail: { action: 'delete' } }));
        }
      } catch {}

      loadAllUsers();
      setShowDeleteDialog(false);
      setUserToDelete(null);

      toast({
        title: translate('userDeleted') || 'User deleted',
        description: translate('userDeletedSuccessfully') || 'User has been deleted successfully',
        variant: 'default'
      });
    } catch (error) {
      toast({
        title: translate('error') || 'Error',
        description: translate('couldNotDeleteUser') || 'Could not delete user',
        variant: 'destructive'
      });
    }
  };

  const getRoleLabel = (type: string) => {
    switch (type) {
      case 'admin': return translate('roleAdmin') || 'Administrador';
      case 'teacher': return translate('roleTeacher') || 'Profesor';
      case 'student': return translate('roleStudent') || 'Estudiante';
      default: return translate('user') || 'Usuario';
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div>
            <CardTitle className="flex items-center">
              <Users className="w-5 h-5 mr-2" />
              {translate('configAllUsersTitle') || 'Usuarios del Sistema'}
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              {translate('configAllUsersDesc') || 'Por defecto se muestran 100 usuarios de todos los tipos. Para buscar, selecciona un año e ingresa nombre o usuario.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button 
              onClick={() => setShowCreateUserDialog(true)}
              className="bg-blue-500 hover:bg-blue-600"
              size="sm"
            >
              <UserPlus className="w-4 h-4 mr-2" />
              {translate('userManagementNewUser') || 'Nuevo Usuario'}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <Input
              placeholder={translate('configSearchPlaceholder') || 'Buscar por nombre, usuario o email...'}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full"
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant={filterRole === 'all' ? 'default' : 'outline'}
              onClick={() => setFilterRole('all')}
              size="sm"
              className={filterRole === 'all' ? undefined : 'border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800 transition-colors'}
            >
              {translate('configFilterAll') || 'Todos'} ({allUsers.length})
            </Button>
            <Button
              variant={filterRole === 'admin' ? 'default' : 'outline'}
              onClick={() => setFilterRole('admin')}
              size="sm"
              className={filterRole === 'admin' ? undefined : 'border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800 transition-colors'}
            >
              {translate('configFilterAdmins') || 'Admins'} ({allUsers.filter(u => u.type === 'admin').length})
            </Button>
            <Button
              variant={filterRole === 'teacher' ? 'default' : 'outline'}
              onClick={() => setFilterRole('teacher')}
              size="sm"
              className={filterRole === 'teacher' ? undefined : 'border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800 transition-colors'}
            >
              {translate('configFilterTeachers') || 'Profesores'} ({allUsers.filter(u => u.type === 'teacher').length})
            </Button>
            <Button
              variant={filterRole === 'student' ? 'default' : 'outline'}
              onClick={() => setFilterRole('student')}
              size="sm"
              className={filterRole === 'student' ? undefined : 'border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800 transition-colors'}
            >
              {translate('configFilterStudents') || 'Estudiantes'} ({allUsers.filter(u => u.type === 'student').length})
            </Button>
          </div>
        </div>

        {/* Users Table */}
        <div className="border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    {translate('configTableUserColumn') || 'Usuario'}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    {translate('configTableTypeColumn') || 'Tipo'}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    {translate('configTableEmailColumn') || 'Email'}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    {translate('configTableCreatedColumn') || 'Creado'}
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    {translate('configTableActionsColumn') || 'Acciones'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredUsers.map((user) => (
                  <tr key={user.username} className="hover:bg-muted/50">
                    <td className="px-4 py-4">
                      <div className="flex flex-col">
                        <div className="font-medium">{user.name}</div>
                        <div className="text-sm text-muted-foreground">@{user.username}</div>
                        {user.uniqueCode && (
                          <div className="text-xs text-muted-foreground">{user.uniqueCode}</div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <Badge className={getRoleColor(user.type)}>
                        {getRoleIcon(user.type)}
                        {getRoleLabel(user.type)}
                      </Badge>
                    </td>
                    <td className="px-4 py-4">
                      <div className="text-sm">{user.email || (translate('configNoEmailText') || 'Sin email')}</div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="text-sm text-muted-foreground">
                        {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleEditUser(user)}
                          className="border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-800 transition-colors"
                        >
                          <Key className="w-3 h-3 mr-1" />
                          {translate('configEditButton') || 'Editar'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDeleteUser(user)}
                          className="text-red-600 border-blue-300 hover:bg-blue-50 hover:text-blue-800 transition-colors"
                        >
                          <Trash2 className="w-3 h-3 mr-1" />
                          {translate('configDeleteButton') || 'Eliminar'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredUsers.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              {translate('configNoUsersFound') || 'No se encontraron usuarios que coincidan con los filtros'}
            </div>
          )}
        </div>

        {/* Delete Confirmation Dialog */}
        <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{translate('configConfirmDeleteTitle') || 'Confirmar Eliminación'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p>
                {translate('configConfirmDeleteText')?.replace('{{username}}', userToDelete?.name || userToDelete?.username || 'este usuario') || 
                 `¿Estás seguro de que quieres eliminar al usuario ${userToDelete?.name || userToDelete?.username || 'este usuario'}?`}
              </p>
              <p className="text-sm text-muted-foreground">{translate('configDeleteCannotUndo') || 'Esta acción no se puede deshacer.'}</p>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
                  {translate('configCancelButton') || 'Cancelar'}
                </Button>
                <Button variant="destructive" onClick={confirmDeleteUser}>
                  {translate('configDeleteUserButton') || 'Eliminar Usuario'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Edit User Dialog */}
        <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
          <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{translate('configEditUserTitle') || 'Editar Usuario'}</DialogTitle>
            </DialogHeader>
            <EditUserForm 
              user={editingUser} 
              onClose={() => setShowEditDialog(false)}
              onUserUpdated={loadAllUsers}
              getRoleColor={getRoleColor}
              getRoleIcon={getRoleIcon}
            />
          </DialogContent>
        </Dialog>

        {/* Create User Dialog (Shared) */}
        <UserFormDialog
          open={showCreateUserDialog}
          onOpenChange={(v) => {
            if (!v) resetCreateUserForm();
            setShowCreateUserDialog(v);
          }}
          form={{
            name: createUserFormData.name,
            rut: createUserFormData.rut,
            email: createUserFormData.email,
            username: createUserFormData.username,
            password: createUserFormData.password,
            confirmPassword: createUserFormData.confirmPassword,
            role: createUserFormData.role,
            autoGenerate: createUserFormData.autoGenerate,
            courseId: createUserFormData.courseId,
            section: createUserFormData.section,
            selectedSubjects: createUserFormData.selectedSubjects,
          }}
          setForm={(updater) => {
            setCreateUserFormData((prev: typeof createUserFormData) => updater(prev as any) as any);
          }}
          validationErrors={{}}
          onSubmit={handleCreateUser}
          isEditing={false}
          availableCourses={availableCourses}
          availableSections={availableSections}
          availableSubjects={availableSubjects}
          showAutoGenerate={true}
          autoGenerateChecked={!!createUserFormData.autoGenerate}
          onToggleAutoGenerate={(checked) => setCreateUserFormData((prev: typeof createUserFormData) => ({ ...prev, autoGenerate: checked }))}
        />
      </CardContent>
    </Card>
  );
}

// Edit User Form Component
function EditUserForm({ user, onClose, onUserUpdated, getRoleColor, getRoleIcon }: { 
  user: any; 
  onClose: () => void; 
  onUserUpdated: () => void; 
  getRoleColor: (role: string) => string;
  getRoleIcon: (role: string) => React.ReactElement | null;
}) {
  const { toast } = useToast();
  const { translate } = useLanguage();
  const [formData, setFormData] = useState({
    name: user?.name || '',
    username: user?.username || '',
    email: user?.email || '',
    password: '',
    confirmPassword: '',
    isActive: user?.isActive !== undefined ? user.isActive : true,
    selectedSubjects: user?.selectedSubjects || [],
    courseId: user?.courseId || '',
    sectionId: user?.sectionId || ''
  });
  const [isLoading, setIsLoading] = useState(false);

  // Load available subjects, courses, and sections
  const [availableSubjects] = useState(() => {
    try {
      return LocalStorageManager.getSubjects();
    } catch {
      return [];
    }
  });
  
  const [availableCourses] = useState(() => {
    try {
      return LocalStorageManager.getCourses();
    } catch {
      return [];
    }
  });
  
  const [availableSections] = useState(() => {
    try {
      return LocalStorageManager.getSections();
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        username: user.username || '',
        email: user.email || '',
        password: '',
        confirmPassword: '',
        isActive: user.isActive !== undefined ? user.isActive : true,
        selectedSubjects: user.selectedSubjects || [],
        courseId: user.courseId || '',
        sectionId: user.sectionId || ''
      });
    }
  }, [user]);

  const handleInputChange = (field: string, value: any) => {
    setFormData((prev: any) => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubjectToggle = (subjectName: string) => {
    setFormData((prev: any) => ({
      ...prev,
      selectedSubjects: prev.selectedSubjects.includes(subjectName)
        ? prev.selectedSubjects.filter((s: string) => s !== subjectName)
        : [...prev.selectedSubjects, subjectName]
    }));
  };

  const handleSaveUser = async () => {
    if (!formData.name.trim() || !formData.username.trim()) {
      toast({
        title: translate('error') || 'Error',
        description: translate('editUserRequiredFields') || 'El nombre y usuario son requeridos',
        variant: 'destructive'
      });
      return;
    }

    if (formData.password && formData.password !== formData.confirmPassword) {
      toast({
        title: translate('error') || 'Error',
        description: translate('editUserPasswordMismatch') || 'Las contraseñas no coinciden',
        variant: 'destructive'
      });
      return;
    }

    setIsLoading(true);
    try {
      // Update user in respective collection
      if (user.type === 'student') {
        const students = LocalStorageManager.getStudents();
  const updatedStudents = students.map((s: any) => 
          s.id === user.id 
            ? { 
                ...s, 
                name: formData.name,
                username: formData.username,
                email: formData.email,
                isActive: formData.isActive,
                courseId: formData.courseId,
                sectionId: formData.sectionId
              }
            : s
        );
        LocalStorageManager.setStudents(updatedStudents);
      } else if (user.type === 'teacher') {
        const teachers = LocalStorageManager.getTeachers();
  const updatedTeachers = teachers.map((t: any) => 
          t.id === user.id 
            ? { 
                ...t, 
                name: formData.name,
                username: formData.username,
                email: formData.email,
                isActive: formData.isActive,
                selectedSubjects: formData.selectedSubjects
              }
            : t
        );
        LocalStorageManager.setTeachers(updatedTeachers);
      }

      // Update in main users if password changed
  const mainUsers = LocalStorageManager.getUsers();
      const updatedMainUsers = mainUsers.map((u: any) => 
        u.username === user.username 
          ? { 
              ...u, 
              name: formData.name,
              username: formData.username,
              email: formData.email,
              isActive: formData.isActive,
              ...(formData.password ? { password: formData.password } : {})
            }
          : u
      );
  LocalStorageManager.setUsers(updatedMainUsers);

      // Eventos de actualización para sincronizar otras vistas
      try {
        window.dispatchEvent(new CustomEvent('usersUpdated', { detail: { action: 'update', userType: user.type, source: 'admin-config' } }));
        if (user.type === 'student') {
          window.dispatchEvent(new CustomEvent('studentAssignmentsChanged', { detail: { action: 'update' } }));
        }
      } catch {}

      onUserUpdated();
      onClose();

      toast({
        title: translate('editUserUpdatedTitle') || 'Usuario actualizado',
        description: translate('editUserUpdatedDescription') || 'Los cambios se han guardado correctamente',
        variant: 'default'
      });
    } catch (error) {
      toast({
        title: translate('error') || 'Error',
        description: translate('editUserUpdateError') || 'No se pudo actualizar el usuario',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-6">
      {/* Basic Information */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">{translate('editUserBasicInfo') || 'Información Básica'}</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="name">{translate('editUserFullName') || 'Nombre completo'} *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              placeholder={translate('editUserFullNamePlaceholder') || 'Ingresa el nombre completo'}
            />
          </div>
          
          <div>
            <Label htmlFor="username">{translate('editUserUsername') || 'Usuario'} *</Label>
            <Input
              id="username"
              value={formData.username}
              onChange={(e) => handleInputChange('username', e.target.value)}
              placeholder={translate('editUserUsernamePlaceholder') || 'Ingresa el nombre de usuario'}
            />
          </div>
          
          <div>
            <Label htmlFor="email">{translate('editUserEmail') || 'Email'}</Label>
            <Input
              id="email"
              type="email"
              value={formData.email}
              onChange={(e) => handleInputChange('email', e.target.value)}
              placeholder={translate('editUserEmailPlaceholder') || 'email@ejemplo.com'}
            />
          </div>

          <div>
            <Label>{translate('editUserType') || 'Tipo de Usuario'}</Label>
            <div className="mt-2">
              <Badge className={getRoleColor(user.type)}>
                {getRoleIcon(user.type)}
                {user.type === 'admin' ? (translate('editUserTypeAdmin') || 'Administrador') :
                 user.type === 'teacher' ? (translate('editUserTypeTeacher') || 'Profesor') : 
                 (translate('editUserTypeStudent') || 'Estudiante')}
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <Switch
            id="active"
            checked={formData.isActive}
            onCheckedChange={(checked) => handleInputChange('isActive', checked)}
          />
          <Label htmlFor="active">{translate('editUserActive') || 'Usuario activo'}</Label>
        </div>
      </div>

      {/* Password Section */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">{translate('editUserChangePassword') || 'Cambiar Contraseña'}</h3>
        <p className="text-sm text-muted-foreground">
          {translate('editUserPasswordInfo') || 'Deja estos campos vacíos si no quieres cambiar la contraseña'}
        </p>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="password">{translate('editUserNewPassword') || 'Nueva contraseña'}</Label>
            <Input
              id="password"
              type="password"
              value={formData.password}
              onChange={(e) => handleInputChange('password', e.target.value)}
              placeholder={translate('editUserNewPasswordPlaceholder') || 'Nueva contraseña'}
            />
          </div>
          
          <div>
            <Label htmlFor="confirmPassword">{translate('editUserConfirmPassword') || 'Confirmar contraseña'}</Label>
            <Input
              id="confirmPassword"
              type="password"
              value={formData.confirmPassword}
              onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
              placeholder={translate('editUserConfirmPasswordPlaceholder') || 'Confirma la nueva contraseña'}
            />
          </div>
        </div>
      </div>

      {/* Student-specific fields */}
      {user.type === 'student' && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">{translate('editUserAcademicInfo') || 'Información Académica'}</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="course">{translate('editUserCourse') || 'Curso'}</Label>
              <Select
                value={formData.courseId}
                onValueChange={(value) => handleInputChange('courseId', value)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={translate('editUserSelectCourse') || 'Seleccionar curso'} />
                </SelectTrigger>
                <SelectContent>
                  {availableCourses.map((course: any) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <Label htmlFor="section">{translate('editUserSection') || 'Sección'}</Label>
              <Select
                value={formData.sectionId}
                onValueChange={(value) => handleInputChange('sectionId', value)}
                disabled={!formData.courseId}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={translate('editUserSelectSection') || 'Seleccionar sección'} />
                </SelectTrigger>
                <SelectContent>
                  {availableSections
                    .filter((section: any) => !formData.courseId || section.courseId === formData.courseId)
                    .map((section: any) => (
                      <SelectItem key={section.id} value={section.id}>
                        {translate('editUserSectionPrefix') || 'Sección'} {section.name}
                      </SelectItem>
                    ))
                  }
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <div>
            <Label>{translate('editUserUniqueCode') || 'Código único:'} <span className="font-mono">{user.uniqueCode}</span></Label>
          </div>
        </div>
      )}

      {/* Teacher-specific fields */}
      {user.type === 'teacher' && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">{translate('editUserSubjects') || 'Asignaturas'}</h3>
          
          <div>
            <Label>{translate('editUserUniqueCode') || 'Código único:'} <span className="font-mono">{user.uniqueCode}</span></Label>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {availableSubjects.map((subject: any) => (
              <div key={subject.id} className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id={`subject-${subject.id}`}
                  checked={formData.selectedSubjects.includes(subject.name)}
                  onChange={() => handleSubjectToggle(subject.name)}
                  className="rounded"
                />
                <Label htmlFor={`subject-${subject.id}`} className="text-sm">
                  {subject.name}
                </Label>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Action buttons */}
      <div className="flex gap-2 pt-4 border-t">
        <Button
          onClick={handleSaveUser}
          disabled={isLoading}
          className="bg-blue-500 hover:bg-blue-600 text-white flex-1"
        >
          {isLoading ? (translate('editUserSaving') || 'Guardando...') : (translate('editUserSaveChanges') || 'Guardar Cambios')}
        </Button>
        <Button
          variant="outline"
          onClick={onClose}
          disabled={isLoading}
        >
          {translate('editUserCancel') || 'Cancelar'}
        </Button>
      </div>
    </div>
  );
}
