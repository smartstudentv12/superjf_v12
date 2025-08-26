"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/language-context';
import { 
  UserCheck, 
  Users, 
  GraduationCap,
  BookOpen,
  Plus,
  Trash2,
  ArrowRight,
  CheckCircle,
  XCircle,
  Building2,
  AlertTriangle
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { LocalStorageManager } from '@/lib/education-utils';
import { Student, Teacher, TeacherAssignment, Course, Section, Subject } from '@/types/education';
import { getAllAvailableSubjects, getSubjectsForLevel, SubjectColor } from '@/lib/subjects-colors';

interface TeacherSubjectAssignment {
  teacherId: string;
  teacherUsername?: string;
  sectionId: string;
  subjectName: string;
  assignedAt: Date;
  academicYear?: number;
  createdAt?: string;
  isActive?: boolean;
}

export default function Assignments() {
  const { toast } = useToast();
  const { translate } = useLanguage();
  const [students, setStudents] = useState<Student[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teacherAssignments, setTeacherAssignments] = useState<TeacherSubjectAssignment[]>([]);
  const [statsKey, setStatsKey] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isRepairing, setIsRepairing] = useState(false);
  const [isRepairingStudents, setIsRepairingStudents] = useState(false);
  const [isMigratingYear, setIsMigratingYear] = useState(false);
  // Año académico
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [calendarYears, setCalendarYears] = useState<number[]>([]);
  
  // Form states for assignment dialog
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [selectedSubjectName, setSelectedSubjectName] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState('');

  // Load data and year on component mount
  useEffect(() => {
    // sincronizar año con admin-last-bulk-year
    try {
      const last = localStorage.getItem('admin-last-bulk-year');
      const y = last ? parseInt(last, 10) : NaN;
      if (!Number.isNaN(y)) setYear(y);
    } catch {}
    // recolectar años del calendario y de datos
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
        const addFrom = (arr: any[]) => (arr || []).forEach((x: any) => {
          const yy = typeof x?.academicYear === 'number' ? x.academicYear : (x?.createdAt ? new Date(x.createdAt).getFullYear() : undefined);
          if (typeof yy === 'number' && !Number.isNaN(yy) && !years.includes(yy)) years.push(yy);
        });
        addFrom(LocalStorageManager.getCourses());
        addFrom(LocalStorageManager.getSections());
        addFrom(LocalStorageManager.getTeachers());
        // Post reset: si quedó vacío, mostrar solo 2025
        if (years.length === 0) years.push(2025);
        years.sort((a,b)=>b-a);
        setCalendarYears(years);
      } catch {}
    };
    loadCalendarYears();
    
    loadData();
    
    // escuchar cambios relacionados para auto-sync
    const syncHandler = (event?: any) => {
      console.log('🔄 ASSIGNMENTS: Recibido evento de sincronización', { type: event?.type, detail: event?.detail });
      // Solo cambiar de año si el evento lo pide explícitamente
      try {
        const action = event?.detail?.action;
        const y = event?.detail?.year;
        if (action === 'active-year-updated' && typeof y === 'number' && !Number.isNaN(y)) {
          console.log(`📅 ASSIGNMENTS: Año actualizado por evento a ${y}`);
          setYear(y);
        }
      } catch {}
      
      // Delay para asegurar que los datos se procesen
      setTimeout(() => {
        console.log('🧹 ASSIGNMENTS: Limpiando datos inconsistentes y recargando...');
        // Solo limpiar datos inconsistentes si es necesario, no siempre
        const needsCleaning = event?.detail?.action === 'bulk-import' || event?.detail?.action === 'excel-import';
        if (needsCleaning) {
          cleanInconsistentYearData(true); // true = silencioso
        }
        loadData();
        // Intentar auto-asignar SOLO tras importaciones masivas
        try {
          const t = String(event?.type || '');
          const shouldAuto = t === 'bulkImportCompleted' || t === 'excelImportCompleted';
          if (shouldAuto) ensureAssignmentsForYear(year);
        } catch {}
        
        // Forzar actualización de estadísticas
        setStatsKey((k) => k + 1);
        console.log('✅ ASSIGNMENTS: Datos recargados y estadísticas actualizadas');
      }, 100);
    };
  window.addEventListener('usersUpdated', syncHandler);
    window.addEventListener('coursesChanged', syncHandler);
    window.addEventListener('sectionsChanged', syncHandler);
    window.addEventListener('teacherAssignmentsChanged', syncHandler);
    window.addEventListener('studentAssignmentsChanged', syncHandler);
    // Eventos específicos para cargas masivas
    window.addEventListener('bulkImportCompleted', syncHandler);
    window.addEventListener('excelImportCompleted', syncHandler);
    // Evento de forzar actualización
    window.addEventListener('forceRefreshAssignments', syncHandler);
    // ✅ NUEVOS EVENTOS DE RESPALDO
    window.addEventListener('assignmentsDataChanged', syncHandler);
    window.addEventListener('dataRefreshRequired', syncHandler);
    
    // ✅ NUEVO: Eventos de cambios en localStorage
    window.addEventListener('storage', (e) => {
      const relevantKeys = [
        'smart-student-users',
        'smart-student-students', 
        'smart-student-teachers',
        'smart-student-student-assignments',
        'smart-student-teacher-assignments'
      ];
      if (e.key && relevantKeys.includes(e.key)) {
        console.log(`🔄 ASSIGNMENTS: Cambio detectado en localStorage (${e.key}), sincronizando...`);
        syncHandler({ type: 'storage', detail: { key: e.key } });
      }
    });
    
    return () => {
      window.removeEventListener('usersUpdated', syncHandler);
      window.removeEventListener('coursesChanged', syncHandler);
      window.removeEventListener('sectionsChanged', syncHandler);
      window.removeEventListener('teacherAssignmentsChanged', syncHandler);
      window.removeEventListener('studentAssignmentsChanged', syncHandler);
      window.removeEventListener('bulkImportCompleted', syncHandler);
      window.removeEventListener('excelImportCompleted', syncHandler);
      window.removeEventListener('forceRefreshAssignments', syncHandler);
      window.removeEventListener('assignmentsDataChanged', syncHandler);
      window.removeEventListener('dataRefreshRequired', syncHandler);
      // La limpieza de 'storage' es automática ya que es un evento global
    };
  }, []);

  // Persistir año al cambiar
  useEffect(() => {
    try { localStorage.setItem('admin-last-bulk-year', String(year)); } catch {}
    // recargar datos filtrados
    loadData();
  // notificar a otras vistas que el año activo cambió
  try { window.dispatchEvent(new CustomEvent('usersUpdated', { detail: { action: 'active-year-updated', year } })); } catch {}
  }, [year]);

  const loadData = () => {
    try {
      console.log('🔄 RECARGANDO DATOS ASIGNACIONES - Año:', year);
      // Filtro ESTRICTO por año: solo objetos con academicYear explícito que coincida
      const inYear = (obj: any, y: number) => {
        if (!y || !obj) return false; // Cambio: false por defecto para ser más estricto
        
        // 1) Coincidencia directa por academicYear (number o string numérica)
        const ay: any = (obj as any).academicYear;
        if (typeof ay === 'number') return ay === y;
        if (typeof ay === 'string') {
          const n = parseInt(ay, 10);
          if (!Number.isNaN(n)) return n === y;
        }
        
        // 2) NO inferir por timestamps para evitar clasificaciones incorrectas
        // Solo permitir objetos con academicYear explícito
        return false;
      };

      // Unificar estudiantes desde la clave dedicada y USERS para el año activo
      const studentsFromStore = LocalStorageManager.getStudents();
      const usersAll = LocalStorageManager.getUsers();
      const studentsFromUsers = (usersAll || [])
        .filter((u:any)=> String(u.role||'').toLowerCase()==='student')
        .map((u:any)=> {
          const y = typeof u?.academicYear === 'number'
            ? u.academicYear
            : (typeof u?.academicYear === 'string' ? parseInt(u.academicYear, 10) : undefined);
          return {
            id: u.id,
            uniqueCode: u.uniqueCode,
            username: u.username,
            name: u.displayName || u.name || u.username,
            email: u.email || '',
            rut: u.rut,
            courseId: u.courseId,
            sectionId: u.sectionId,
            academicYear: y,
            role: 'student',
            isActive: u.isActive !== false,
            createdAt: u.createdAt || new Date(),
            updatedAt: u.updatedAt || new Date()
          };
        });
      const studentsUnionAll = [...(studentsFromStore||[]), ...studentsFromUsers];
      // dedup por id+year
      const studentsDedupMap = new Map<string, any>();
      for (const s of studentsUnionAll) {
        const y = typeof s?.academicYear === 'number' ? s.academicYear : (typeof (s as any)?.academicYear === 'string' ? parseInt((s as any).academicYear, 10) : undefined);
        const key = `${s?.id||''}|${y??''}`;
        const prev = studentsDedupMap.get(key);
        const prevTime = prev?.updatedAt ? new Date(prev.updatedAt).getTime() : 0;
        const curTime = s?.updatedAt ? new Date(s.updatedAt).getTime() : 1;
        if (!prev || curTime >= prevTime) studentsDedupMap.set(key, s);
      }
      const allStudentsBeforeFilter = Array.from(studentsDedupMap.values());
      console.log(`=== ASSIGNMENTS FILTER DEBUG ===`);
      console.log(`Año seleccionado: ${year}`);
      console.log(`Total estudiantes antes de filtrar: ${allStudentsBeforeFilter.length}`);
      console.log(`Estudiantes con academicYear definido:`, allStudentsBeforeFilter.filter(s => typeof s.academicYear === 'number').length);
      console.log(`Años de estudiantes encontrados:`, [...new Set(allStudentsBeforeFilter.map(s => s.academicYear).filter(y => typeof y === 'number'))]);
      const studentsData = allStudentsBeforeFilter.filter((s:any)=> inYear(s, year));
      console.log(`Total estudiantes después de filtrar: ${studentsData.length}`);

      // Unificar profesores desde la clave dedicada y USERS para el año activo
      const teachersFromStore = LocalStorageManager.getTeachers();
      console.log(`Profesores desde store: ${teachersFromStore?.length || 0}`);
      console.log(`Usuarios totales: ${usersAll?.length || 0}`);
      if (usersAll && usersAll.length > 0) {
        const roleCount = usersAll.reduce((acc: Record<string, number>, u: any) => {
          const role = u.role || 'sin rol';
          acc[role] = (acc[role] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);
        console.log(`Usuarios por rol:`, roleCount);
      }
      const teachersFromUsers = (usersAll || [])
        .filter((u:any)=> String(u.role||'').toLowerCase()==='teacher')
        .map((u:any)=> {
          const y = typeof u?.academicYear === 'number'
            ? u.academicYear
            : (typeof u?.academicYear === 'string' ? parseInt(u.academicYear, 10) : undefined);
          const ca = (u as any)?.createdAt ? new Date((u as any).createdAt) : undefined;
          const ua = (u as any)?.updatedAt ? new Date((u as any).updatedAt) : undefined;
          return {
            id: u.id,
            uniqueCode: u.uniqueCode || 'TCH-' + Math.random().toString(36).slice(2,7).toUpperCase(),
            username: u.username,
            name: u.displayName || u.name || u.username,
            email: u.email || '',
            rut: u.rut,
            role: 'teacher',
            isActive: u.isActive !== false,
            academicYear: (typeof y === 'number' && !Number.isNaN(y)) ? y : (ca ? ca.getFullYear() : (ua ? ua.getFullYear() : undefined)),
            createdAt: ca?.toISOString?.() || (u as any)?.createdAt || undefined,
            updatedAt: ua?.toISOString?.() || (u as any)?.updatedAt || undefined,
            assignedSections: Array.isArray(u.assignedSections) ? u.assignedSections : [],
            selectedSubjects: Array.isArray(u.selectedSubjects) ? u.selectedSubjects : []
          };
        });
      const teachersUnionAll = [...(teachersFromStore||[]), ...teachersFromUsers];
      const teachersDedupMap = new Map<string, any>();
      for (const t of teachersUnionAll) {
        const y = typeof t?.academicYear === 'number' ? t.academicYear : (typeof (t as any)?.academicYear === 'string' ? parseInt((t as any).academicYear, 10) : undefined);
        const key = `${String(t?.username || t?.id || '').toLowerCase()}|${y ?? ''}`;
        const prev = teachersDedupMap.get(key);
        const prevTime = prev?.updatedAt ? new Date(prev.updatedAt).getTime() : 0;
        const curTime = (t as any)?.updatedAt ? new Date((t as any).updatedAt).getTime() : 1;
        if (!prev) {
          teachersDedupMap.set(key, t);
        } else {
          // Unir selectedSubjects y preferir el que tenga materias definidas
          const prevSubs: string[] = Array.isArray(prev.selectedSubjects) ? prev.selectedSubjects : [];
          const curSubs: string[] = Array.isArray((t as any).selectedSubjects) ? (t as any).selectedSubjects : [];
          const mergedSubs = Array.from(new Set([...(prevSubs||[]), ...(curSubs||[]) ]));
          // Elegir base: si el actual tiene materias y el previo no, tomar actual; si ambos o ninguno, por updatedAt
          const preferCurrent = (curSubs.length > 0 && prevSubs.length === 0) || (curTime >= prevTime);
          const base = preferCurrent ? t : prev;
          const merged = { ...base, selectedSubjects: mergedSubs };
          teachersDedupMap.set(key, merged);
        }
      }
      const allTeachersBeforeFilter = Array.from(teachersDedupMap.values());
      console.log(`Total profesores antes de filtrar: ${allTeachersBeforeFilter.length}`);
      console.log(`Profesores con academicYear definido:`, allTeachersBeforeFilter.filter(t => typeof t.academicYear === 'number').length);
      console.log(`Años de profesores encontrados:`, [...new Set(allTeachersBeforeFilter.map(t => t.academicYear).filter(y => typeof y === 'number'))]);
      let teachersData = allTeachersBeforeFilter.filter((t:any)=> inYear(t, year));
      console.log(`Total profesores después de filtrar: ${teachersData.length}`);
      const coursesData = LocalStorageManager.getCourses().filter((c:any)=> inYear(c, year));
      const sectionsData = LocalStorageManager.getSections().filter((s:any)=> inYear(s, year));
      const subjectsData = LocalStorageManager.getSubjects();

      // Enriquecer estudiantes con sectionId desde asignaciones del año si faltara
      const studentAssignmentsAll: any[] = LocalStorageManager.getStudentAssignments();
      console.log(`Total asignaciones de estudiantes en sistema: ${studentAssignmentsAll.length}`);
      const studentAssignmentsYear = (studentAssignmentsAll || []).filter((a:any)=> inYear(a, year));
      console.log(`Asignaciones de estudiantes filtradas por año ${year}: ${studentAssignmentsYear.length}`);
      const sectionByStudent = new Map<string, string>();
      for (const a of studentAssignmentsYear) {
        if (a.studentId && a.sectionId) sectionByStudent.set(a.studentId, a.sectionId);
      }
      const studentsAugmented = studentsData.map((s:any)=> ({
        ...s,
        sectionId: s.sectionId || sectionByStudent.get(s.id) || s.sectionId
      }));
  setStudents(studentsAugmented);
  setTeachers(teachersData);
      setCourses(coursesData);
      // Calcular contadores de estudiantes por sección para el año activo
      const counts = new Map<string, number>();
      if (studentsAugmented.length > 0) {
        for (const st of studentsAugmented) {
          const sid = (st as any).sectionId;
          if (!sid) continue;
          counts.set(sid, (counts.get(sid) || 0) + 1);
        }
      } else {
        // Fallback: si por algún motivo no hay estudiantes cargados aún, contar desde student-assignments del año
        const uniqueBySection = new Map<string, Set<string>>();
        for (const a of studentAssignmentsYear) {
          const sid = (a as any).sectionId;
          const stid = (a as any).studentId;
          if (!sid || !stid) continue;
          if (!uniqueBySection.has(sid)) uniqueBySection.set(sid, new Set());
          uniqueBySection.get(sid)!.add(stid);
        }
        for (const [sid, setIds] of uniqueBySection.entries()) {
          counts.set(sid, setIds.size);
        }
      }
  const sectionsWithCounts = sectionsData.map((s:any)=> ({
        ...s,
        studentCount: counts.get(s.id) || 0
      }));
  setSections(sectionsWithCounts);
  setSubjects(subjectsData);

      // Load teacher assignments from localStorage con normalización
      const assignmentsDataAll: any[] = JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]');
      let changed = 0;
      const sectionYearById = new Map<string, number>();
      sectionsData.forEach((s:any)=> { if (typeof s.academicYear==='number') sectionYearById.set(s.id, s.academicYear); });
      const normalizedAll = (assignmentsDataAll || []).map((a:any)=>{
        if (typeof a?.academicYear === 'number') return a;
        const secYear = sectionYearById.get(a.sectionId);
        if (typeof secYear === 'number') { changed++; return { ...a, academicYear: secYear }; }
        const yy = a?.createdAt ? new Date(a.createdAt).getFullYear() : undefined;
        if (typeof yy === 'number') { changed++; return { ...a, academicYear: yy }; }
        return a; // no modificar si no se puede deducir
      });
      if (changed > 0) {
        try { localStorage.setItem('smart-student-teacher-assignments', JSON.stringify(normalizedAll)); } catch {}
      }
      const allowedSectionIds = new Set(sectionsData.map((s:any)=> s.id));
      const assignmentsData = normalizedAll
        .filter((a:any)=> typeof a.academicYear === 'number' && a.academicYear === year)
        .filter((a:any)=> allowedSectionIds.has(a.sectionId));
  setTeacherAssignments(assignmentsData);

  // Importante: NO poblar "teachers" con placeholders de asignaciones para no inflar el conteo del año.
  // Para mostrar el nombre en la tarjeta usamos el fallback en getAssignedTeacher.

      // Fallback epheméro para estudiantes: si no hay estudiantes pero hay asignaciones del año, crear placeholders mínimos
      if (studentsAugmented.length === 0 && studentAssignmentsYear.length > 0) {
        const uniqIds = Array.from(new Set(studentAssignmentsYear.map((a:any)=> a.studentId).filter(Boolean)));
        if (uniqIds.length > 0) {
          const placeholders = uniqIds.map((id:string)=> ({
            id,
            uniqueCode: 'STU-' + Math.random().toString(36).slice(2,7).toUpperCase(),
            username: id,
            name: 'Estudiante',
            email: '',
            role: 'student',
            isActive: true,
            academicYear: year,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          } as any));
          setStudents(placeholders);
        }
      }

      // Auto-migración opcional (desactivada por defecto): solo si el usuario la habilitó explícitamente en localStorage
      // Para habilitar: localStorage.setItem('assignments-auto-migrate', '1')
      try {
        const autoMigratePref = localStorage.getItem('assignments-auto-migrate') === '1';
        if (autoMigratePref) {
          const last = localStorage.getItem('admin-last-bulk-year');
          const desiredYear = last ? parseInt(last, 10) : NaN;
          const thisYearEmpty = (studentsAugmented.length === 0);
          const studentsAllForNext = (LocalStorageManager.getStudents() || []).filter((s:any)=> inYear(s, year+1));
          const assignsAllForNext = (LocalStorageManager.getStudentAssignments() || []).filter((a:any)=> inYear(a, year+1));
          const nextYearHasData = studentsAllForNext.length > 0 || assignsAllForNext.length > 0;
          const flagKey = `auto-migrate-done-${year}`;
          const notDone = !localStorage.getItem(flagKey);
          if (!Number.isNaN(desiredYear) && desiredYear === year && thisYearEmpty && nextYearHasData && notDone) {
            try { localStorage.setItem(flagKey, '1'); } catch {}
            migrateStudentsAndAssignmentsYear(year + 1, year);
          }
        }
      } catch {}

  setStatsKey((k)=>k+1);
    } catch (error) {
      console.error('Error loading data:', error);
      toast({
        title: translate('error') || 'Error',
        description: translate('couldNotLoadData') || 'Could not load data',
        variant: 'destructive'
      });
    }
  };

  // Función para limpiar datos inconsistentes por año (versión silenciosa para uso automático)
  const cleanInconsistentYearData = (silent = true) => {
    try {
      if (!silent) console.log('🧹 Limpiando datos inconsistentes por año...');
      
      let totalCleaned = 0;
      
      // Limpiar estudiantes sin academicYear o con año incorrecto
      const students = LocalStorageManager.getStudents();
      const studentsFiltered = students.filter((s: any) => typeof s.academicYear === 'number');
      if (studentsFiltered.length !== students.length) {
        const cleaned = students.length - studentsFiltered.length;
        totalCleaned += cleaned;
        if (!silent) console.log(`Eliminando ${cleaned} estudiantes sin año académico`);
        LocalStorageManager.setStudents(studentsFiltered);
      }
      
      // Limpiar profesores sin academicYear o con año incorrecto
      const teachers = LocalStorageManager.getTeachers();
      const teachersFiltered = teachers.filter((t: any) => typeof t.academicYear === 'number');
      if (teachersFiltered.length !== teachers.length) {
        const cleaned = teachers.length - teachersFiltered.length;
        totalCleaned += cleaned;
        if (!silent) console.log(`Eliminando ${cleaned} profesores sin año académico`);
        LocalStorageManager.setTeachers(teachersFiltered);
      }
      
      // Limpiar asignaciones sin academicYear
      const studentAssignments = LocalStorageManager.getStudentAssignments();
      const assignmentsFiltered = studentAssignments.filter((a: any) => typeof a.academicYear === 'number');
      if (assignmentsFiltered.length !== studentAssignments.length) {
        const cleaned = studentAssignments.length - assignmentsFiltered.length;
        totalCleaned += cleaned;
        if (!silent) console.log(`Eliminando ${cleaned} asignaciones de estudiantes sin año académico`);
        LocalStorageManager.setStudentAssignments(assignmentsFiltered);
      }
      
      if (!silent && totalCleaned > 0) {
        console.log(`✅ Limpieza completada: ${totalCleaned} elementos eliminados`);
      }
      
      return totalCleaned > 0;
    } catch (error) {
      if (!silent) console.error('Error limpiando datos:', error);
      return false;
    }
  };

  // Función de debug para mostrar información detallada de los datos
  const debugYearData = () => {
    console.log('🔍 DEBUG: Información detallada por año');
    console.log('====================================');
    
    const allStudents = LocalStorageManager.getStudents();
    const allTeachers = LocalStorageManager.getTeachers();
    const allUsers = LocalStorageManager.getUsers();
    const allStudentAssignments = LocalStorageManager.getStudentAssignments();
    
    console.log('📊 Estudiantes por año:');
    const studentsByYear = allStudents.reduce((acc: any, s: any) => {
      const year = s.academicYear ?? 'sin año';
      acc[year] = (acc[year] || 0) + 1;
      return acc;
    }, {});
    console.table(studentsByYear);
    
    console.log('👨‍🏫 Profesores por año:');
    const teachersByYear = allTeachers.reduce((acc: any, t: any) => {
      const year = t.academicYear ?? 'sin año';
      acc[year] = (acc[year] || 0) + 1;
      return acc;
    }, {});
    console.table(teachersByYear);
    
    console.log('📋 Usuarios por año y rol:');
    const usersByYearRole = allUsers.reduce((acc: any, u: any) => {
      const year = u.academicYear ?? 'sin año';
      const role = u.role ?? 'sin rol';
      const key = `${year}-${role}`;
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});
    console.table(usersByYearRole);
    
    console.log('🔗 Asignaciones de estudiantes por año:');
    const assignmentsByYear = allStudentAssignments.reduce((acc: any, a: any) => {
      const year = a.academicYear ?? 'sin año';
      acc[year] = (acc[year] || 0) + 1;
      return acc;
    }, {});
    console.table(assignmentsByYear);
  };

  // 🗑️ Eliminar datos del año seleccionado (estudiantes, profesores, usuarios y asignaciones)
  const purgeCurrentYearData = () => {
    try {
      if (!year) return;
      const y = year;
      if (!confirm(`¿Eliminar datos del año ${y}? Se borrarán estudiantes, profesores, usuarios y asignaciones de este año.`)) return;

      // Estudiantes
      try {
        const st = LocalStorageManager.getStudents() || [];
        const kept = st.filter((s: any) => {
          const ay = typeof s?.academicYear === 'number' ? s.academicYear : (typeof (s as any)?.academicYear === 'string' ? parseInt((s as any).academicYear, 10) : undefined);
          return ay !== y;
        });
        LocalStorageManager.setStudents(kept);
      } catch {}

      // Profesores
      try {
        const tt = LocalStorageManager.getTeachers() || [];
        const kept = tt.filter((t: any) => {
          const ay = typeof t?.academicYear === 'number' ? t.academicYear : (typeof (t as any)?.academicYear === 'string' ? parseInt((t as any).academicYear, 10) : undefined);
          return ay !== y;
        });
        LocalStorageManager.setTeachers(kept);
      } catch {}

      // Usuarios principales (roles mezclados)
      try {
        const uu = LocalStorageManager.getUsers() || [];
        const kept = uu.filter((u: any) => {
          const ay = typeof u?.academicYear === 'number' ? u.academicYear : (typeof (u as any)?.academicYear === 'string' ? parseInt((u as any).academicYear, 10) : undefined);
          return ay !== y;
        });
        LocalStorageManager.setUsers(kept);
      } catch {}

      // Asignaciones de estudiantes
      try {
        const sa = LocalStorageManager.getStudentAssignments() || [];
        const kept = sa.filter((a: any) => {
          const ay = typeof a?.academicYear === 'number' ? a.academicYear : (typeof (a as any)?.academicYear === 'string' ? parseInt((a as any).academicYear, 10) : undefined);
          return ay !== y;
        });
        LocalStorageManager.setStudentAssignments(kept);
      } catch {}

      // Asignaciones de profesores (LS directo)
      try {
        const raw = JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]');
        const kept = (raw || []).filter((a: any) => {
          const ay = typeof a?.academicYear === 'number' ? a.academicYear : (a?.createdAt ? new Date(a.createdAt).getFullYear() : undefined);
          return ay !== y;
        });
        localStorage.setItem('smart-student-teacher-assignments', JSON.stringify(kept));
      } catch {}

      // Notificar y recargar datos
      try {
        window.dispatchEvent(new CustomEvent('usersUpdated', { detail: { action: 'purge-year', year: y } }));
        window.dispatchEvent(new CustomEvent('studentAssignmentsChanged', { detail: { action: 'purge-year', year: y } }));
        window.dispatchEvent(new CustomEvent('teacherAssignmentsChanged', { detail: { action: 'purge-year', year: y } }));
      } catch {}

      loadData();
      toast({ title: 'Año limpiado', description: `Se eliminaron datos del año ${y}.`, variant: 'default' });
    } catch (e) {
      toast({ title: 'Error', description: 'No se pudieron eliminar los datos del año.', variant: 'destructive' });
    }
  };

  // Get sections for a specific course
  const getSectionsForCourse = (courseId: string) => {
    return sections.filter(section => section.courseId === courseId);
  };

  // Get subjects for a specific course
  const getSubjectsForCourse = (course: Course) => {
    const levelSubjects = getSubjectsForLevel(course.level);
    return levelSubjects.map(subject => ({
      ...subject,
      id: `${course.id}-${subject.name}`
    }));
  };

  // Get assigned teacher for a section and subject
  const normalize = (s: string) => String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[º°]/g, '')
    .replace(/(\d+)\s*(ro|do|to)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  const getAssignedTeacher = (sectionId: string, subjectName: string) => {
    const wanted = normalize(subjectName);
    const assignment = teacherAssignments.find(
      a => a.sectionId === sectionId && normalize(a.subjectName) === wanted
    );
    if (assignment) {
      const t = teachers.find(t => t.id === assignment.teacherId);
      if (t) return t;
      // Fallback: si no existe el registro de profesor en este año, mostrar el username del assignment
      return { id: assignment.teacherId, name: assignment.teacherUsername } as any;
    }
    return null;
  };

  // Get available teachers for a subject
  // Helpers para match de asignaturas por nombre y abreviatura, con normalización
  const subjectsCatalog = getAllAvailableSubjects();
  const nameToAbbr = new Map<string, string>();
  const abbrToName = new Map<string, string>();
  for (const s of subjectsCatalog) {
    const n = normalize(s.name);
    const a = normalize(s.abbreviation || s.name.slice(0,3));
    if (!nameToAbbr.has(n)) nameToAbbr.set(n, a);
    if (!abbrToName.has(a)) abbrToName.set(a, n);
  }
  const matchesSubject = (teacherSubject: string, wantedName: string) => {
    const ts = normalize(teacherSubject);
    const wn = normalize(wantedName);
    if (ts === wn) return true; // nombre idéntico
    // comparar con abreviaturas
    const tsAsAbbrName = abbrToName.get(ts); // si el profe tiene abreviatura, obtener nombre
    if (tsAsAbbrName && tsAsAbbrName === wn) return true;
    const wnAbbr = nameToAbbr.get(wn); // abreviatura esperada para el nombre
    if (wnAbbr && wnAbbr === ts) return true;
    return false;
  };
  const getAvailableTeachersForSubject = (subjectName: string) => {
    return teachers.filter(teacher => {
      const arr = Array.isArray(teacher.selectedSubjects) ? teacher.selectedSubjects : [];
      return arr.some((s: string) => matchesSubject(s, subjectName));
    });
  };

  // Auto-asignación idempotente: crea asignaciones faltantes cuando hay un único candidato por sección/asignatura
  const ensureAssignmentsForYear = (y: number) => {
    try {
      if (!y) return;
      const allAssignments: any[] = JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]');
      const existingKey = new Set<string>();
      for (const a of allAssignments) {
        const ay = typeof a?.academicYear === 'number' ? a.academicYear : (a?.createdAt ? new Date(a.createdAt).getFullYear() : undefined);
        if (ay !== y) continue;
        existingKey.add(`${a.sectionId}|${normalize(a.subjectName)}`);
      }

      const sectionsY = (LocalStorageManager.getSections() || []).filter((s:any)=> {
        const ay = typeof s?.academicYear === 'number' ? s.academicYear : (typeof (s as any)?.academicYear === 'string' ? parseInt((s as any).academicYear, 10) : undefined);
        return ay === y;
      });
  const coursesById: Map<string, any> = new Map((LocalStorageManager.getCourses()||[]).map((c:any)=>[c.id, c]));
      const teachersY = (LocalStorageManager.getTeachers() || []).filter((t:any)=> {
        const ay = typeof t?.academicYear === 'number' ? t.academicYear : (typeof (t as any)?.academicYear === 'string' ? parseInt((t as any).academicYear, 10) : undefined);
        return ay === y;
      });

      let created = 0;
      for (const sec of sectionsY) {
  const course: any = coursesById.get(sec.courseId);
        if (!course) continue;
  const subjList = getSubjectsForLevel((course as any).level);
        for (const subj of subjList) {
          const key = `${sec.id}|${normalize(subj.name)}`;
          if (existingKey.has(key)) continue; // ya existe
          // buscar candidatos
          const candidates = teachersY.filter((t:any)=> {
            const arr = Array.isArray(t.selectedSubjects) ? t.selectedSubjects : [];
            return arr.some((s:string)=> matchesSubject(s, subj.name));
          });
          if (candidates.length === 1) {
            const t = candidates[0];
            const newA = {
              teacherId: t.id,
              teacherUsername: t.username,
              sectionId: sec.id,
              subjectName: subj.name,
              assignedAt: new Date().toISOString(),
              academicYear: y,
              createdAt: new Date().toISOString(),
              isActive: true
            };
            allAssignments.push(newA);
            existingKey.add(key);
            created++;
          }
        }
      }
      if (created > 0) {
        localStorage.setItem('smart-student-teacher-assignments', JSON.stringify(allAssignments));
        try { window.dispatchEvent(new CustomEvent('teacherAssignmentsChanged', { detail: { action: 'auto-assign', year: y, created } })); } catch {}
      }
    } catch (e) {
      console.warn('Auto-assign failed', e);
    }
  };

  // Reparar: crear registros de estudiantes del año actual a partir de las asignaciones si faltan
  const repairStudentsFromAssignments = () => {
    try {
      setIsRepairingStudents(true);
      const studentsAll: any[] = LocalStorageManager.getStudents();
      const usersAll: any[] = LocalStorageManager.getUsers();
      const inYearStudent = (obj:any, y:number) => {
        if (!y) return true;
        if (obj && typeof obj.academicYear === 'number') return obj.academicYear === y;
        if (obj && typeof (obj as any).academicYear === 'string') {
          const n = parseInt((obj as any).academicYear, 10);
          if (!Number.isNaN(n)) return n === y;
        }
        return false;
      };
      const existingThisYear = new Set<string>();
      (studentsAll||[]).filter(s=> inYearStudent(s, year)).forEach(s=> existingThisYear.add(String(s.id)));

      const byId: Map<string, any> = new Map();
      for (const a of teacherAssignments) {
        // usamos studentAssignments del loadData más arriba para secciones; aquí sólo materializamos desde users
      }
      const studentAssignmentsAll: any[] = LocalStorageManager.getStudentAssignments();
      const assignsThisYear = (studentAssignmentsAll||[]).filter(a=> inYearStudent(a, year));
      for (const a of assignsThisYear) {
        const sid = String((a as any).studentId||'');
        if (!sid || existingThisYear.has(sid) || byId.has(sid)) continue;
        const match = usersAll.find((u:any)=> String(u.id||'')===sid);
        const obj = {
          id: sid,
          uniqueCode: 'STU-' + Math.random().toString(36).slice(2,7).toUpperCase(),
          username: match?.username || sid,
          name: match?.displayName || match?.name || 'Estudiante',
          email: match?.email || '',
          rut: match?.rut,
          role: 'student',
          isActive: true,
          academicYear: year,
          courseId: (a as any).courseId,
          sectionId: (a as any).sectionId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        } as any;
        byId.set(sid, obj);
      }
      const toCreate = Array.from(byId.values());
      if (toCreate.length > 0) {
        const merged = [...(studentsAll||[]), ...toCreate];
        LocalStorageManager.setStudents(merged);
        try { window.dispatchEvent(new CustomEvent('studentAssignmentsChanged', { detail: { action: 'repair-students-from-assignments', created: toCreate.length } })); } catch {}
        loadData();
      }
    } finally {
      setIsRepairingStudents(false);
    }
  };

  // Reparar: crear registros de profesores del año actual a partir de las asignaciones si faltan
  const repairTeachersFromAssignments = () => {
    try {
      setIsRepairing(true);
      const teachersAll: any[] = LocalStorageManager.getTeachers();
      const inYear = (obj:any, y:number) => {
        if (!y) return true;
        if (obj && typeof obj.academicYear === 'number') return obj.academicYear === y;
        if (obj && typeof (obj as any).academicYear === 'string') {
          const n = parseInt((obj as any).academicYear, 10);
          if (!Number.isNaN(n)) return n === y;
        }
        return false;
      };
      const existingThisYear = new Map<string, any>();
      teachersAll.filter(t=> inYear(t, year)).forEach(t=> existingThisYear.set(String(t.username||'').toLowerCase(), t));
      const otherYearsByUsername = new Map<string, any>();
      teachersAll.filter(t=> !inYear(t, year)).forEach(t=> {
        const key = String(t.username||'').toLowerCase();
        if (key && !otherYearsByUsername.has(key)) otherYearsByUsername.set(key, t);
      });

      const toCreate: any[] = [];
      const byUsernameCreated = new Set<string>();
      for (const a of teacherAssignments) {
        const un = String((a as any).teacherUsername || '').toLowerCase();
        if (!un) continue;
        if (existingThisYear.has(un) || byUsernameCreated.has(un)) continue;
        const base = otherYearsByUsername.get(un) || {};
        const subj = a.subjectName ? [a.subjectName] : [];
        const obj = {
          id: (crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`) as string,
          uniqueCode: 'TCH-' + Math.random().toString(36).slice(2,7).toUpperCase(),
          username: (a as any).teacherUsername,
          name: base.name || base.displayName || (a as any).teacherUsername,
          email: base.email || '',
          rut: base.rut || undefined,
          role: 'teacher',
          isActive: true,
          academicYear: year,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          assignedSections: [],
          selectedSubjects: subj
        } as any;
        toCreate.push(obj);
        byUsernameCreated.add(un);
      }

      if (toCreate.length > 0) {
        const merged = [
          ...teachersAll.filter(t=> !inYear(t, year)),
          ...teachersAll.filter(t=> inYear(t, year)),
          ...toCreate
        ];
        LocalStorageManager.setTeachers(merged);
        try { window.dispatchEvent(new CustomEvent('usersUpdated', { detail: { action: 'repair-teachers-from-assignments', created: toCreate.length } })); } catch {}
        loadData();
      }
    } finally {
      setIsRepairing(false);
    }
  };

  // Migrar estudiantes y sus asignaciones de un año a otro (p.ej., 2025 -> 2024)
  const migrateStudentsAndAssignmentsYear = (sourceYear: number, targetYear: number) => {
    try {
      setIsMigratingYear(true);
      const inYear = (obj:any, y:number) => {
        if (!y) return true;
        if (obj && typeof obj.academicYear === 'number') return obj.academicYear === y;
        if (obj && typeof (obj as any).academicYear === 'string') {
          const n = parseInt((obj as any).academicYear, 10);
          if (!Number.isNaN(n)) return n === y;
        }
        return false;
      };
      const studentsAll: any[] = LocalStorageManager.getStudents() || [];
      const updatedStudents = studentsAll.map((s:any)=> {
        if (inYear(s, sourceYear)) return { ...s, academicYear: targetYear, updatedAt: new Date().toISOString() };
        return s;
      });
      LocalStorageManager.setStudents(updatedStudents);

      const studentAssignmentsAll: any[] = LocalStorageManager.getStudentAssignments() || [];
      const updatedAssigns = studentAssignmentsAll.map((a:any)=> {
        if (inYear(a, sourceYear)) return { ...a, academicYear: targetYear, assignedAt: a.assignedAt || new Date().toISOString() };
        return a;
      });
      LocalStorageManager.setStudentAssignments(updatedAssigns);

      try {
        window.dispatchEvent(new CustomEvent('studentAssignmentsChanged', { detail: { action: 'migrate-year', from: sourceYear, to: targetYear } }));
        window.dispatchEvent(new CustomEvent('usersUpdated', { detail: { action: 'migrate-year', from: sourceYear, to: targetYear } }));
      } catch {}
      loadData();
    } finally {
      setIsMigratingYear(false);
    }
  };

  // Open assignment dialog
  const openAssignDialog = (sectionId: string, subjectName: string) => {
    setSelectedSectionId(sectionId);
    setSelectedSubjectName(subjectName);
    setSelectedTeacherId('');
    setShowAssignDialog(true);
  };

  // Handle teacher assignment
  const handleAssignTeacher = async () => {
    if (!selectedTeacherId || !selectedSectionId || !selectedSubjectName) {
      toast({
        title: translate('error') || 'Error',
        description: 'Todos los campos son requeridos',
        variant: 'destructive'
      });
      return;
    }

    setIsLoading(true);
    try {
      const tSel = teachers.find(t=> t.id===selectedTeacherId);
      const newAssignment: TeacherSubjectAssignment = {
        teacherId: selectedTeacherId,
        teacherUsername: tSel?.username,
        sectionId: selectedSectionId,
        subjectName: selectedSubjectName,
        assignedAt: new Date(),
        // @ts-ignore: extend shape stored in LS
        academicYear: year,
        // mantener compatibilidad con otros lectores
        createdAt: new Date().toISOString(),
        isActive: true
      };

      // Obtener TODAS las asignaciones del localStorage (todos los años)
      const allAssignments = JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]');
      
      // Agregar la nueva asignación a TODAS las asignaciones
      const finalAssignments = [...allAssignments, newAssignment];
      
      // Actualizar la vista (solo año actual)
      const currentYearAssignments = [...teacherAssignments, newAssignment];
      setTeacherAssignments(currentYearAssignments);
      
      // Persistir TODAS las asignaciones (incluyendo otros años)
      localStorage.setItem('smart-student-teacher-assignments', JSON.stringify(finalAssignments));

      // Disparar evento personalizado para notificar cambios
      window.dispatchEvent(new CustomEvent('teacherAssignmentsChanged'));

      setShowAssignDialog(false);
      setSelectedSectionId('');
      setSelectedSubjectName('');
      setSelectedTeacherId('');

      toast({
        title: translate('success') || 'Success',
        description: translate('teacherAssignedSuccessfully') || 'Teacher assigned successfully',
        variant: 'default'
      });
    } catch (error) {
      toast({
        title: translate('error') || 'Error',
        description: translate('couldNotAssignTeacher') || 'Could not assign teacher',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Remove teacher assignment
  const handleRemoveAssignment = (sectionId: string, subjectName: string) => {
    try {
      // Obtener TODAS las asignaciones del localStorage (todos los años)
      const allAssignments = JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]');
      
      // Filtrar solo las asignaciones del año actual para la UI
      const currentYearAssignments = teacherAssignments.filter(
        a => !(a.sectionId === sectionId && a.subjectName === subjectName)
      );
      
      // Obtener las asignaciones de otros años (las que NO pertenecen al año actual)
      const otherYearsAssignments = allAssignments.filter((a: any) => {
        const assignmentYear = typeof a.academicYear === 'number' 
          ? a.academicYear 
          : (a.createdAt ? new Date(a.createdAt).getFullYear() : undefined);
        return assignmentYear !== year;
      });
      
      // Combinar: asignaciones del año actual (filtradas) + asignaciones de otros años (intactas)
      const finalAssignments = [...otherYearsAssignments, ...currentYearAssignments];
      
      setTeacherAssignments(currentYearAssignments);
      localStorage.setItem('smart-student-teacher-assignments', JSON.stringify(finalAssignments));

      // Disparar evento personalizado para notificar cambios
      window.dispatchEvent(new CustomEvent('teacherAssignmentsChanged'));

      toast({
        title: translate('success') || 'Success',
        description: translate('assignmentRemovedSuccessfully') || 'Assignment removed successfully',
        variant: 'default'
      });
    } catch (error) {
      toast({
        title: translate('error') || 'Error',
        description: translate('couldNotRemoveAssignment') || 'Could not remove assignment',
        variant: 'destructive'
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center">
            <UserCheck className="w-6 h-6 mr-2 text-blue-500" />
            {translate('userManagementAssignmentsTitle') || 'Asignaciones'}
          </h2>
          <p className="text-muted-foreground">
            {translate('userManagementAssignmentsDesc') || 'Gestiona las asignaciones de profesores por curso, sección y asignatura'}
          </p>
        </div>
        {/* Filtro de año, sincronizado con Cursos y Secciones */}
        <div className="flex items-center gap-2">
          <Label className="text-sm">Año</Label>
          <Select value={String(year)} onValueChange={(v)=> setYear(parseInt(v,10))}>
            <SelectTrigger className="w-[120px]">
              <SelectValue placeholder="Año" />
            </SelectTrigger>
            <SelectContent>
              {calendarYears.map(y => (
                <SelectItem key={`year-${y}`} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Statistics Cards */}
  <div className="grid grid-cols-2 md:grid-cols-4 gap-4" key={statsKey}>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center">
              <Building2 className="w-6 h-6 text-blue-500 mr-2" />
              <div>
                <p className="text-xl font-bold">{courses.length}</p>
                <p className="text-xs text-muted-foreground">{translate('userManagementAvailableCourses') || 'Cursos disponibles'}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center">
              <BookOpen className="w-6 h-6 text-orange-500 mr-2" />
              <div>
                <p className="text-xl font-bold">{sections.length}</p>
                <p className="text-xs text-muted-foreground">{translate('userManagementTotalSections') || 'Secciones totales'}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center">
              <GraduationCap className="w-6 h-6 text-indigo-500 mr-2" />
              <div>
                <p className="text-xl font-bold">{students.length}</p>
                <p className="text-xs text-muted-foreground">{translate('userManagementTotalStudents') || 'Estudiantes totales'}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center">
              <Users className="w-6 h-6 text-green-500 mr-2" />
              <div>
                <p className="text-xl font-bold">{teachers.length}</p>
                <p className="text-xs text-muted-foreground">{translate('userManagementAvailableTeachers') || 'Profesores disponibles'}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Botón de limpieza de datos inconsistentes */}
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            debugYearData();
            const cleaned = cleanInconsistentYearData(false); // false = mostrar logs
            loadData();
            toast({
              title: 'Limpieza completada',
              description: cleaned ? 'Se eliminaron datos sin año académico definido. Revisa la consola para detalles.' : 'No se encontraron datos inconsistentes.',
              variant: 'default'
            });
          }}
          className="text-xs"
        >
          🧹 Limpiar y debugar datos
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={purgeCurrentYearData}
          className="text-xs text-red-600 border-red-300 hover:bg-red-50"
          title="Eliminar estudiantes, profesores, usuarios y asignaciones del año actual"
        >
          🗑️ Eliminar año {year}
        </Button>
      </div>

      {/* Repair banner when assignments exist for the year but students list is empty */}
      {sections.length > 0 && students.length === 0 && (() => {
        try {
          const assigns = LocalStorageManager.getStudentAssignments() || [];
          const anyThisYear = assigns.some((a:any)=> (typeof a?.academicYear==='number' ? a.academicYear === year : (a?.assignedAt ? new Date(a.assignedAt).getFullYear()===year : false)));
          return anyThisYear;
        } catch { return false; }
      })() && (
        <Card className="border-2 border-amber-400/40">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="text-sm text-amber-300">
              Hay asignaciones de estudiantes en {year}, pero no hay registros de estudiantes para este año. Puedes crearlos a partir de las asignaciones.
            </div>
            <Button onClick={repairStudentsFromAssignments} disabled={isRepairingStudents} className="bg-amber-500 hover:bg-amber-600 text-black">
              {isRepairingStudents ? 'Reparando…' : 'Crear estudiantes de este año'}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Repair banner when assignments exist for the year but teachers list is empty */}
      {teacherAssignments.length > 0 && teachers.length === 0 && (
        <Card className="border-2 border-amber-400/40">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="text-sm text-amber-300">
              Hay asignaciones en {year}, pero no hay registros de profesores para este año. Puedes crear registros base a partir de las asignaciones.
            </div>
            <Button onClick={repairTeachersFromAssignments} disabled={isRepairing} className="bg-amber-500 hover:bg-amber-600 text-black">
              {isRepairing ? 'Reparando…' : 'Crear profesores de este año'}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Banner de migración si detectamos datos en year+1 y no en year */}
      {(() => {
        try {
          const stAll = LocalStorageManager.getStudents() || [];
          const saAll = LocalStorageManager.getStudentAssignments() || [];
          const inYear = (obj:any, y:number) => {
            if (!y) return true;
            if (obj && typeof obj.academicYear === 'number') return obj.academicYear === y;
            if (obj && typeof (obj as any).academicYear === 'string') {
              const n = parseInt((obj as any).academicYear, 10);
              if (!Number.isNaN(n)) return n === y;
            }
            return false;
          };
          const hasThisYear = stAll.some((s: any) => inYear(s, year)) || saAll.some((a: any) => inYear(a, year));
          const hasNextYear = stAll.some((s: any) => inYear(s, year+1)) || saAll.some((a: any) => inYear(a, year+1));
          return !hasThisYear && hasNextYear;
        } catch { return false; }
      })() && (
        <Card className="border-2 border-blue-400/40">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="text-sm text-blue-300">
              Detectamos alumnos/asignaciones en {year + 1} pero no en {year}. ¿Deseas migrarlos a {year}?
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => migrateStudentsAndAssignmentsYear(year + 1, year)}
                disabled={isMigratingYear}
                className="bg-blue-500 hover:bg-blue-600 text-white"
              >
                {isMigratingYear ? 'Migrando…' : `Migrar ${year + 1} → ${year}`}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Courses and Sections Grid */}
      {courses.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Building2 className="w-12 h-12 text-muted-foreground mb-4" />
            <p className="text-center text-muted-foreground">
              {translate('userManagementNoCoursesAvailable') || 'No hay cursos disponibles. Primero crea cursos en la pestaña "Cursos y Secciones".'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {courses.map(course => {
            const courseSections = getSectionsForCourse(course.id);
            const courseSubjects = getSubjectsForCourse(course);

            return (
              <Card key={course.id} className="border-2">
                <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950 dark:to-indigo-950 py-3">
                  <CardTitle className="flex items-center text-lg">
                    <GraduationCap className="w-5 h-5 mr-2" />
                    {course.name}
                    <Badge variant="outline" className="ml-2 text-xs">
                      {course.level === 'basica' ? 'Básica' : 'Media'}
                    </Badge>
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    {courseSections.length} {translate('userManagementSections') || 'secciones'} • {courseSubjects.length} {translate('userManagementSubjects') || 'asignaturas'}
                  </p>
                </CardHeader>
                
                <CardContent className="p-4">
                  {courseSections.length === 0 ? (
                    <div className="text-center py-6 text-muted-foreground">
                      <Users className="w-6 h-6 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">{translate('userManagementNoSectionsForCourse') || 'No hay secciones para este curso'}</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6">
                      {courseSections.map(section => (
                        <Card key={section.id} className="border border-gray-200 hover:shadow-md transition-shadow min-h-[300px]">
                          <CardHeader className="pb-4 px-5 pt-5">
                            <CardTitle className="flex items-center justify-between text-sm mb-2">
                              <span className="flex items-center min-w-0 flex-1">
                                <Building2 className="w-4 h-4 mr-2 flex-shrink-0" />
                                <span className="truncate">{translate('userManagementSection') || 'Sección'} {section.name}</span>
                              </span>
                              <Badge variant="secondary" className="text-xs px-2 py-1 ml-2 flex-shrink-0">
                                {section.uniqueCode}
                              </Badge>
                            </CardTitle>
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-muted-foreground">{translate('userManagementStudentsLabel') || 'Estudiantes:'}</span>
                              <Badge variant="outline" className="text-xs px-2 py-1">
                                {section.studentCount}/{section.maxStudents || '∞'}
                              </Badge>
                            </div>
                          </CardHeader>
                          
                          <CardContent className="space-y-3 px-5 pb-5">
                            <div>
                              <h4 className="font-medium text-xs mb-3 flex items-center text-gray-600">
                                <BookOpen className="w-3 h-3 mr-1" />
                                {translate('userManagementSubjectsTitle') || 'Asignaturas'}
                              </h4>
                              
                              <div className="space-y-2">
                                {courseSubjects.map(subject => {
                                  const assignedTeacher = getAssignedTeacher(section.id, subject.name);
                                  const availableTeachers = getAvailableTeachersForSubject(subject.name);
                                  
                                  return (
                                    <div
                                      key={subject.name}
                                      className="flex items-start justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-md min-h-[60px]"
                                    >
                                      <div className="flex items-start space-x-3 min-w-0 flex-1">
                                        <Badge
                                          className="text-xs font-bold border-0 px-2 py-1 flex-shrink-0"
                                          style={{
                                            backgroundColor: subject.bgColor,
                                            color: subject.textColor
                                          }}
                                          title={subject.name}
                                        >
                                          {subject.abbreviation}
                                        </Badge>
                                        <div className="flex flex-col min-w-0 flex-1">
                                          <span className="text-xs font-medium mb-1 leading-tight">{subject.name}</span>
                                          {assignedTeacher ? (
                                            <span className="text-xs text-green-600 dark:text-green-400 flex items-center">
                                              <CheckCircle className="w-3 h-3 mr-1 flex-shrink-0" />
                                              <span className="truncate">{assignedTeacher.name}</span>
                                            </span>
                                          ) : (
                                            <span className="text-xs text-red-500 dark:text-red-400 flex items-center">
                                              <XCircle className="w-3 h-3 mr-1 flex-shrink-0" />
                                              {translate('userManagementNoTeacher') || 'Sin profesor'}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                      
                                      <div className="flex items-center ml-2 flex-shrink-0">
                                        {assignedTeacher ? (
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => handleRemoveAssignment(section.id, subject.name)}
                                            className="text-red-600 hover:text-red-700 h-7 w-7 p-0"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                          </Button>
                                        ) : availableTeachers.length > 0 ? (
                                          <Button
                                            size="sm"
                                            onClick={() => openAssignDialog(section.id, subject.name)}
                                            className="bg-blue-500 hover:bg-blue-600 text-white h-7 w-7 p-0"
                                          >
                                            <Plus className="w-3 h-3" />
                                          </Button>
                                        ) : (
                                          <Badge variant="destructive" className="text-xs px-2 py-1">
                                            {translate('userManagementNoTeachers') || 'Sin profesores'}
                                          </Badge>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Assignment Dialog */}
      <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Asignar Profesor</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label>Asignatura</Label>
              <p className="text-sm font-medium text-muted-foreground">
                {selectedSubjectName}
              </p>
            </div>

            <div>
              <Label htmlFor="teacher">Profesor *</Label>
              <Select
                value={selectedTeacherId}
                onValueChange={setSelectedTeacherId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecciona un profesor" />
                </SelectTrigger>
                <SelectContent>
                  {getAvailableTeachersForSubject(selectedSubjectName).map(teacher => (
                    <SelectItem key={teacher.id} value={teacher.id}>
                      <div className="flex items-center space-x-2">
                        <span>{teacher.name}</span>
                        <Badge variant="outline" className="text-xs">
                          {teacher.uniqueCode}
                        </Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex gap-2 pt-4">
              <Button
                onClick={handleAssignTeacher}
                disabled={!selectedTeacherId || isLoading}
                className="flex-1"
              >
                {isLoading ? 'Asignando...' : 'Asignar Profesor'}
              </Button>
              <Button
                variant="outline"
                onClick={() => setShowAssignDialog(false)}
              >
                Cancelar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
