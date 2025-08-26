/**
 * Utilidades para generar códigos únicos del sistema educativo
 */

import { Course, Section } from '@/types/education';

export class EducationCodeGenerator {
  private static generateCode(prefix: string): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 5);
    return `${prefix}-${timestamp}${random}`.toUpperCase().substring(0, 12);
  }

  static generateCourseCode(): string {
    return this.generateCode('CRS');
  }

  static generateSectionCode(): string {
    return this.generateCode('SEC');
  }

  static generateSubjectCode(): string {
    return this.generateCode('SUB');
  }

  static generateStudentCode(): string {
    return this.generateCode('STU');
  }

  static generateTeacherCode(): string {
    return this.generateCode('TCH');
  }

  static generateAdminCode(): string {
    return this.generateCode('ADM');
  }

  static validateCode(code: string, expectedPrefix: string): boolean {
    const regex = new RegExp(`^${expectedPrefix}-[A-Z0-9]{5,8}$`);
    return regex.test(code);
  }
}

/**
 * Utilidades para validación de formularios
 */
export class FormValidation {
  static validateEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  static validateUsername(username: string): boolean {
    const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/;
    return usernameRegex.test(username);
  }

  static validatePassword(password: string): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (password.length < 4) {
      errors.push('La contraseña debe tener al menos 4 caracteres');
    }

    // Removed uppercase requirement
    // Removed lowercase requirement  
    // Removed number requirement for more flexible passwords

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  static validateName(name: string): boolean {
    return name.trim().length >= 2 && /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(name);
  }
}

/**
 * Utilidades para manejo de datos locales
 */
export class LocalStorageManager {
  private static readonly KEYS = {
    COURSES: 'smart-student-courses',
    SECTIONS: 'smart-student-sections',
    SUBJECTS: 'smart-student-subjects',
  USERS: 'smart-student-users',
  USERS_V2: 'smart-student-users-v2',
    STUDENTS: 'smart-student-students',
  // Nueva clave compactada v2 para estudiantes (permite reducir tamaño y manejar múltiples años)
  STUDENTS_V2: 'smart-student-students-v2',
  // Asignaciones de estudiantes
  STUDENT_ASSIGNMENTS: 'smart-student-student-assignments',
  STUDENT_ASSIGNMENTS_V2: 'smart-student-student-assignments-v2',
    TEACHERS: 'smart-student-teachers',
    ASSIGNMENTS: 'smart-student-assignments',
    CONFIG: 'smart-student-config'
  };

  static getCourses() {
    return JSON.parse(localStorage.getItem(this.KEYS.COURSES) || '[]');
  }

  static setCourses(courses: any[]) {
    localStorage.setItem(this.KEYS.COURSES, JSON.stringify(courses));
  }

  static getSections() {
    return JSON.parse(localStorage.getItem(this.KEYS.SECTIONS) || '[]');
  }

  static setSections(sections: any[]) {
    localStorage.setItem(this.KEYS.SECTIONS, JSON.stringify(sections));
  }

  static getSubjects() {
    return JSON.parse(localStorage.getItem(this.KEYS.SUBJECTS) || '[]');
  }

  static setSubjects(subjects: any[]) {
    localStorage.setItem(this.KEYS.SUBJECTS, JSON.stringify(subjects));
  }

  // --- Usuarios (students/teachers/admin): almacenamiento compacto V2 con fallback ---
  static getUsers() {
    try {
      const rawV2 = localStorage.getItem(this.KEYS.USERS_V2);
      if (rawV2) {
        const parsed = JSON.parse(rawV2);
        if (parsed && parsed.v === 1 && parsed.years && parsed.data) {
          const res: any[] = [];
          for (const y of parsed.years as number[]) {
            const mode: 'full' | 'min' = parsed.meta?.[String(y)] || 'full';
            const arr: any[][] = parsed.data[String(y)] || [];
            for (const item of arr) {
              const a = item as any[];
              if (mode === 'full') {
                // [id, un, role, dn, email, rut, act(0/1), y, ca(ms), ua(ms), pass?]
                res.push({
                  id: a[0] as string,
                  username: a[1] as string,
                  role: a[2] as string,
                  displayName: a[3] as string,
                  email: (a[4] as string) || '',
                  rut: a[5] as string | undefined | null,
                  isActive: (a[6] as 0 | 1 | undefined) !== 0,
                  academicYear: a[7] as number | undefined,
                  createdAt: a[8] ? new Date(a[8] as number) : new Date(),
                  updatedAt: a[9] ? new Date(a[9] as number) : new Date(),
                  password: a[10] as string | undefined
                });
              } else {
                // [id, un, role, dn, y, act?]
                res.push({
                  id: a[0] as string,
                  username: a[1] as string,
                  role: a[2] as string,
                  displayName: a[3] as string,
                  academicYear: a[4] as number | undefined,
                  isActive: (a[5] as 0 | 1 | undefined) !== 0,
                  createdAt: new Date(),
                  updatedAt: new Date()
                });
              }
            }
          }
          return res;
        }
      }
    } catch (e) {
      console.warn('[LocalStorageManager] Fallback getUsers V1 por error V2:', e);
    }
    return JSON.parse(localStorage.getItem(this.KEYS.USERS) || '[]');
  }

  static setUsers(users: any[]) {
    // Deduplicar por año y por identidad (id|rut|username|email)
    const byKey: Record<string, any> = {};
    for (const u of (users || [])) {
      const y = typeof u?.academicYear === 'number' ? u.academicYear : (u?.createdAt ? new Date(u.createdAt).getFullYear() : undefined);
      const key = [y ?? 'NA', u?.id || '', u?.rut || '', u?.username || '', u?.email || ''].join('|');
      const prev = byKey[key];
      if (!prev) byKey[key] = u; else {
        const prevU = prev?.updatedAt ? new Date(prev.updatedAt).getTime() : 0;
        const curU = u?.updatedAt ? new Date(u.updatedAt).getTime() : 1;
        if (curU >= prevU) byKey[key] = u;
      }
    }
    const deduped: any[] = Object.values(byKey);

    const groups: Record<string, any[]> = {};
    for (const u of deduped) {
      const y = typeof u?.academicYear === 'number' ? u.academicYear : (u?.createdAt ? new Date(u.createdAt).getFullYear() : this.getActiveAcademicYear());
      const k = String(y);
      if (!groups[k]) groups[k] = [];
      groups[k].push(u);
    }

    const activeYear = this.getActiveAcademicYear();

    // Intento 1: V1 completo
    try {
      localStorage.setItem(this.KEYS.USERS, JSON.stringify(deduped));
      return true;
    } catch (e1) {
      // Intento 2: V2 con modo mínimo para años no activos
      try {
        const years = Object.keys(groups).map(s=>parseInt(s,10)).sort((a,b)=>a-b);
        const meta: Record<string, 'full'|'min'> = {};
        for (const yStr of Object.keys(groups)) meta[yStr] = (parseInt(yStr,10) === activeYear) ? 'full' : 'min';
        const data: Record<string, any[][]> = {};
        for (const yStr of Object.keys(groups)) {
          const mode = meta[yStr];
          const arr = groups[yStr];
          if (mode === 'full') {
            data[yStr] = arr.map((u:any)=> [
              u.id,
              u.username,
              u.role,
              u.displayName ?? u.name ?? u.username,
              u.email ?? '',
              u.rut ?? null,
              u.isActive === false ? 0 : 1,
              typeof u.academicYear === 'number' ? u.academicYear : (u?.createdAt ? new Date(u.createdAt).getFullYear() : activeYear),
              u.createdAt ? new Date(u.createdAt).getTime() : Date.now(),
              u.updatedAt ? new Date(u.updatedAt).getTime() : Date.now(),
              u.password ?? null
            ]);
          } else {
            data[yStr] = arr.map((u:any)=> [
              u.id,
              u.username,
              u.role,
              u.displayName ?? u.name ?? u.username,
              typeof u.academicYear === 'number' ? u.academicYear : (u?.createdAt ? new Date(u.createdAt).getFullYear() : activeYear),
              u.isActive === false ? 0 : 1
            ]);
          }
        }
        const payload = { v: 1, years, meta, data };
        localStorage.setItem(this.KEYS.USERS_V2, JSON.stringify(payload));
        // Compatibilidad: escribir V1 solo del año activo (compacto)
        try {
          const subset = groups[String(activeYear)] || [];
          const compactActive = subset.map((u:any)=> ({
            id: u.id,
            username: u.username,
            role: u.role,
            displayName: u.displayName ?? u.name ?? u.username,
            email: u.email ?? '',
            rut: u.rut ?? undefined,
            academicYear: typeof u.academicYear === 'number' ? u.academicYear : activeYear,
            isActive: u.isActive !== false,
            password: u.password
          }));
          localStorage.setItem(this.KEYS.USERS, JSON.stringify(compactActive));
        } catch (e1b) {
          // Último recurso: escribir sin password
          try {
            const subset = groups[String(activeYear)] || [];
            const compactActive = subset.map((u:any)=> ({
              id: u.id,
              username: u.username,
              role: u.role,
              displayName: u.displayName ?? u.name ?? u.username,
              academicYear: typeof u.academicYear === 'number' ? u.academicYear : activeYear,
              isActive: u.isActive !== false,
            }));
            localStorage.setItem(this.KEYS.USERS, JSON.stringify(compactActive));
          } catch (e1c) {
            try { localStorage.removeItem(this.KEYS.USERS); } catch {}
          }
        }
        return true;
      } catch (e2) {
        // Intento 3: V1 solo año activo
        try {
          const subset = groups[String(activeYear)] || [];
          localStorage.setItem(this.KEYS.USERS, JSON.stringify(subset));
          return true;
        } catch (e3) {
          console.error('[LocalStorageManager] No se pudo guardar usuarios por límite de cuota.', e3);
          return false;
        }
      }
    }
  }

  /**
   * Alias seguro para obtener TODOS los usuarios (unificados).
   * - Primero intenta leer desde la clave unificada (getUsers).
   * - Si está vacía o falla, combina estudiantes y profesores como fallback.
   * Esto evita errores cuando otras partes de la UI invocan getAllUsers().
   */
  static getAllUsers() {
    try {
      const unified = this.getUsers();
      if (Array.isArray(unified) && unified.length >= 0) return unified;
    } catch {}

    // Fallback: construir una vista unificada desde estudiantes y profesores
    try {
      const students = this.getStudents() || [];
      const teachers = this.getTeachers() || [];
      const list: any[] = [];
      const seen = new Set<string>();

      const add = (u: any) => {
        const key = String(u?.id || u?.rut || u?.username || u?.email || Math.random());
        if (!seen.has(key)) { seen.add(key); list.push(u); }
      };

      for (const st of students) {
        add({
          id: st.id,
          username: st.username,
          role: 'student',
          displayName: st.displayName ?? st.name ?? st.username,
          email: st.email ?? '',
          rut: st.rut,
          isActive: st.isActive !== false,
          academicYear: st.academicYear,
          createdAt: st.createdAt ?? new Date(),
          updatedAt: st.updatedAt ?? new Date()
        });
      }

      for (const t of teachers) {
        add({
          id: t.id,
          username: t.username,
          role: 'teacher',
          displayName: t.displayName ?? t.name ?? t.username,
          email: t.email ?? '',
          rut: t.rut,
          isActive: t.isActive !== false,
          academicYear: t.academicYear,
          createdAt: t.createdAt ?? new Date(),
          updatedAt: t.updatedAt ?? new Date()
        });
      }

      return list;
    } catch {
      return [];
    }
  }

  // --- Estudiantes: almacenamiento compacto con fallback de cuota ---
  // Estructura V2:
  // {
  //   v: 1,
  //   years: number[],
  //   meta: { [year: string]: 'full' | 'min' },
  //   data: { [year: string]: any[][] } // arrays compactos por año
  // }
  static getStudents() {
    try {
      const rawV2 = localStorage.getItem(this.KEYS.STUDENTS_V2);
      if (rawV2) {
        const parsed = JSON.parse(rawV2);
        if (parsed && parsed.v === 1 && parsed.years && parsed.data) {
          const result: any[] = [];
          for (const y of parsed.years as number[]) {
            const mode: 'full' | 'min' = parsed.meta?.[String(y)] || 'full';
            const arr: any[][] = parsed.data[String(y)] || [];
            for (const item of arr) {
              if (mode === 'full') {
                // [id, uc, un, nm, em, rut, cId, sId, y, act(0/1), ca(ms), ua(ms)]
                const arr = item as any[];
                const id = arr[0] as string;
                const uc = arr[1] as string;
                const un = arr[2] as string;
                const nm = arr[3] as string;
                const em = (arr[4] as string) || '';
                const rut = arr[5] as string | undefined | null;
                const cId = arr[6] as string | undefined | null;
                const sId = arr[7] as string | undefined | null;
                const yy = arr[8] as number | undefined;
                const act = arr[9] as 0 | 1 | undefined;
                const ca = arr[10] as number | undefined;
                const ua = arr[11] as number | undefined;
                result.push({
                  id,
                  uniqueCode: uc,
                  username: un,
                  name: nm,
                  email: em || '',
                  rut: rut || undefined,
                  courseId: cId || undefined,
                  sectionId: sId || undefined,
                  academicYear: typeof yy === 'number' ? yy : undefined,
                  role: 'student',
                  isActive: !!act,
                  createdAt: ca ? new Date(ca) : new Date(),
                  updatedAt: ua ? new Date(ua) : new Date()
                });
              } else {
                // modo mínimo: [id, uc, un, nm, y, sId?, cId?, act?]
                const arr = item as any[];
                const id = arr[0] as string;
                const uc = arr[1] as string;
                const un = arr[2] as string;
                const nm = arr[3] as string;
                const yy = arr[4] as number | undefined;
                const sId = arr[5] as string | undefined | null;
                const cId = arr[6] as string | undefined | null;
                const act = arr[7] as 0 | 1 | undefined;
                result.push({
                  id,
                  uniqueCode: uc,
                  username: un,
                  name: nm,
                  email: '',
                  rut: undefined,
                  courseId: cId || undefined,
                  sectionId: sId || undefined,
                  academicYear: typeof yy === 'number' ? yy : undefined,
                  role: 'student',
                  isActive: act != null ? !!act : true,
                  createdAt: new Date(),
                  updatedAt: new Date()
                });
              }
            }
          }
          return result;
        }
      }
    } catch (e) {
      console.warn('[LocalStorageManager] Fallback getStudents V1 por error V2:', e);
    }
    // Fallback V1
    return JSON.parse(localStorage.getItem(this.KEYS.STUDENTS) || '[]');
  }

  static setStudents(students: any[]) {
    // Deduplicar por año + id (o rut/username/email) y conservar el más reciente por updatedAt
    const byKey: Record<string, any> = {};
    for (const st of (students || [])) {
      const y = typeof st?.academicYear === 'number' ? st.academicYear : (st?.createdAt ? new Date(st.createdAt).getFullYear() : undefined);
      const key = [y ?? 'NA', st?.id || '', st?.rut || '', st?.username || '', st?.email || ''].join('|');
      const prev = byKey[key];
      if (!prev) {
        byKey[key] = st;
      } else {
        const prevU = prev?.updatedAt ? new Date(prev.updatedAt).getTime() : 0;
        const curU = st?.updatedAt ? new Date(st.updatedAt).getTime() : 1;
        if (curU >= prevU) byKey[key] = st;
      }
    }

    const deduped: any[] = Object.values(byKey);
    const groups: Record<string, any[]> = {};
    for (const st of deduped) {
      const y = typeof st?.academicYear === 'number' ? st.academicYear : (st?.createdAt ? new Date(st.createdAt).getFullYear() : this.getActiveAcademicYear());
      const k = String(y);
      if (!groups[k]) groups[k] = [];
      groups[k].push(st);
    }

    const activeYear = this.getActiveAcademicYear();
    const years = Object.keys(groups).map((s) => parseInt(s, 10)).sort((a, b) => a - b);

    const buildPayload = (modeByYear: Record<string, 'full' | 'min'>) => {
      const data: Record<string, any[][]> = {};
      for (const yStr of Object.keys(groups)) {
        const mode = modeByYear[yStr] || 'full';
        const arr = groups[yStr];
        if (mode === 'full') {
          data[yStr] = arr.map((st: any) => [
            st.id,
            st.uniqueCode,
            st.username,
            st.name,
            st.email ?? '',
            st.rut ?? null,
            st.courseId ?? null,
            st.sectionId ?? null,
            typeof st.academicYear === 'number' ? st.academicYear : (st?.createdAt ? new Date(st.createdAt).getFullYear() : activeYear),
            st.isActive === false ? 0 : 1,
            st.createdAt ? new Date(st.createdAt).getTime() : Date.now(),
            st.updatedAt ? new Date(st.updatedAt).getTime() : Date.now()
          ]);
        } else {
          data[yStr] = arr.map((st: any) => [
            st.id,
            st.uniqueCode,
            st.username,
            st.name,
            typeof st.academicYear === 'number' ? st.academicYear : (st?.createdAt ? new Date(st.createdAt).getFullYear() : activeYear),
            st.sectionId ?? null,
            st.courseId ?? null,
            st.isActive === false ? 0 : 1
          ]);
        }
      }
      return { v: 1, years, meta: modeByYear, data };
    };

    // Intento 1: todos los años en modo 'full'
    let meta: Record<string, 'full' | 'min'> = {};
    for (const yStr of Object.keys(groups)) meta[yStr] = 'full';
    let payload = buildPayload(meta);
    try {
      localStorage.setItem(this.KEYS.STUDENTS_V2, JSON.stringify(payload));
      // Liberar V1 si existiera
      try { localStorage.removeItem(this.KEYS.STUDENTS); } catch {}
      return;
    } catch (e1) {
      // Intento 2: años no activos en modo 'min'
      try {
        meta = {};
        for (const yStr of Object.keys(groups)) meta[yStr] = (parseInt(yStr, 10) === activeYear) ? 'full' : 'min';
        payload = buildPayload(meta);
        localStorage.setItem(this.KEYS.STUDENTS_V2, JSON.stringify(payload));
        try { localStorage.removeItem(this.KEYS.STUDENTS); } catch {}
        console.warn('[LocalStorageManager] Estudiantes: aplicado modo mínimo para años no activos por límite de cuota.');
        return;
      } catch (e2) {
        // Intento 3: solo año activo
        try {
          const onlyActive: Record<string, any[]> = {};
          const activeKey = String(activeYear);
          if (groups[activeKey]) onlyActive[activeKey] = groups[activeKey]; else {
            // Si no hay del año activo, tomar el último año disponible
            const last = years[years.length - 1];
            if (last != null) onlyActive[String(last)] = groups[String(last)];
          }
          const meta3: Record<string, 'full' | 'min'> = {};
          for (const yStr of Object.keys(onlyActive)) meta3[yStr] = 'full';
          const data3Payload = (() => {
            const data: Record<string, any[][]> = {};
            for (const yStr of Object.keys(onlyActive)) {
              data[yStr] = onlyActive[yStr].map((st: any) => [
                st.id,
                st.uniqueCode,
                st.username,
                st.name,
                st.email ?? '',
                st.rut ?? null,
                st.courseId ?? null,
                st.sectionId ?? null,
                typeof st.academicYear === 'number' ? st.academicYear : (st?.createdAt ? new Date(st.createdAt).getFullYear() : activeYear),
                st.isActive === false ? 0 : 1,
                st.createdAt ? new Date(st.createdAt).getTime() : Date.now(),
                st.updatedAt ? new Date(st.updatedAt).getTime() : Date.now()
              ]);
            }
            return { v: 1, years: Object.keys(onlyActive).map((s) => parseInt(s, 10)), meta: meta3, data };
          })();
          localStorage.setItem(this.KEYS.STUDENTS_V2, JSON.stringify(data3Payload));
          try { localStorage.removeItem(this.KEYS.STUDENTS); } catch {}
          console.warn('[LocalStorageManager] Estudiantes: solo se conservaron datos del año activo por límite de cuota.');
          return;
        } catch (e3) {
          // Último recurso: intentar V1 (puede fallar igual) o no guardar para evitar crash
          try {
            localStorage.setItem(this.KEYS.STUDENTS, JSON.stringify(deduped));
          } catch (e4) {
            console.error('[LocalStorageManager] ERROR: No se pudo guardar estudiantes por límite de cuota.', e4);
          }
        }
      }
    }
  }

  static getTeachers() {
    return JSON.parse(localStorage.getItem(this.KEYS.TEACHERS) || '[]');
  }

  static setTeachers(teachers: any[]) {
    localStorage.setItem(this.KEYS.TEACHERS, JSON.stringify(teachers));
  }

  static getAssignments() {
    return JSON.parse(localStorage.getItem(this.KEYS.ASSIGNMENTS) || '[]');
  }

  static setAssignments(assignments: any[]) {
    localStorage.setItem(this.KEYS.ASSIGNMENTS, JSON.stringify(assignments));
  }

  // --- Asignaciones de estudiantes: almacenamiento compacto con fallback ---
  static getStudentAssignments() {
    try {
      const rawV2 = localStorage.getItem(this.KEYS.STUDENT_ASSIGNMENTS_V2);
      if (rawV2) {
        const parsed = JSON.parse(rawV2);
        if (parsed && parsed.v === 1 && parsed.years && parsed.data) {
          const res: any[] = [];
          for (const y of parsed.years as number[]) {
            const mode: 'full' | 'min' = parsed.meta?.[String(y)] || 'full';
            const arr: any[][] = parsed.data[String(y)] || [];
            for (const item of arr) {
              const a = item as any[];
              if (mode === 'full') {
                // [id, stId, secId, crsId, y, act(0/1), ts(ms)]
                res.push({
                  id: a[0] as string,
                  studentId: a[1] as string,
                  sectionId: a[2] as string,
                  courseId: a[3] as string | undefined,
                  academicYear: a[4] as number | undefined,
                  isActive: (a[5] as 0 | 1 | undefined) !== 0,
                  assignedAt: a[6] ? new Date(a[6] as number).toISOString() : new Date().toISOString(),
                });
              } else {
                // [id, stId, secId, y, act?]
                res.push({
                  id: a[0] as string,
                  studentId: a[1] as string,
                  sectionId: a[2] as string,
                  courseId: undefined,
                  academicYear: a[3] as number | undefined,
                  isActive: (a[4] as 0 | 1 | undefined) !== 0,
                  assignedAt: new Date().toISOString(),
                });
              }
            }
          }
          return res;
        }
      }
    } catch (e) {
      console.warn('[LocalStorageManager] Fallback getStudentAssignments V1 por error V2:', e);
    }
    // Fallback V1 (array de objetos)
    return JSON.parse(localStorage.getItem(this.KEYS.STUDENT_ASSIGNMENTS) || '[]');
  }

  static setStudentAssignments(assignments: any[]) {
    // Deduplicar por studentId+sectionId+year conservando más reciente
    const dedup = (() => {
      const map = new Map<string, any>();
      for (const a of assignments || []) {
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

    const groups: Record<string, any[]> = {};
    for (const a of dedup) {
      const y = typeof a?.academicYear === 'number' ? a.academicYear : (a?.assignedAt ? new Date(a.assignedAt).getFullYear() : this.getActiveAcademicYear());
      const k = String(y);
      if (!groups[k]) groups[k] = [];
      groups[k].push(a);
    }

    const activeYear = this.getActiveAcademicYear();

    // 1) Si el tamaño aproximado es pequeño, intentar V1; si no, saltar a V2 directamente
    const compactV1 = dedup.map(a => ({
      id: a.id || `sa-${a.studentId}-${a.sectionId}-${Date.now()}`,
      studentId: a.studentId,
      courseId: a.courseId,
      sectionId: a.sectionId,
      academicYear: typeof a.academicYear === 'number' ? a.academicYear : (a?.assignedAt ? new Date(a.assignedAt).getFullYear() : activeYear),
      isActive: a.isActive !== false,
      assignedAt: a.assignedAt || new Date().toISOString(),
    }));
    const approx = (() => { try { return JSON.stringify(compactV1).length; } catch { return Infinity; } })();
    const SMALL_THRESHOLD = 1_000_000; // ~1MB
    if (approx <= SMALL_THRESHOLD) {
      try {
        localStorage.setItem(this.KEYS.STUDENT_ASSIGNMENTS, JSON.stringify(compactV1));
        return true;
      } catch (e1) {
        // continuar a V2
      }
    }

  // 2) V2 por año con modo mínimo para años no activos
      try {
        const years = Object.keys(groups).map(s => parseInt(s, 10)).sort((a,b)=>a-b);
        const meta: Record<string, 'full' | 'min'> = {};
        for (const yStr of Object.keys(groups)) meta[yStr] = (parseInt(yStr,10) === activeYear) ? 'full' : 'min';
        const data: Record<string, any[][]> = {};
        for (const yStr of Object.keys(groups)) {
          const mode = meta[yStr];
          const arr = groups[yStr];
          if (mode === 'full') {
            data[yStr] = arr.map((a:any)=> [
              a.id || `sa-${a.studentId}-${a.sectionId}-${Date.now()}`,
              a.studentId,
              a.sectionId,
              a.courseId ?? null,
              typeof a.academicYear === 'number' ? a.academicYear : (a?.assignedAt ? new Date(a.assignedAt).getFullYear() : activeYear),
              a.isActive === false ? 0 : 1,
              a.assignedAt ? new Date(a.assignedAt).getTime() : Date.now()
            ]);
          } else {
            data[yStr] = arr.map((a:any)=> [
              a.id || `sa-${a.studentId}-${a.sectionId}-${Date.now()}`,
              a.studentId,
              a.sectionId,
              typeof a.academicYear === 'number' ? a.academicYear : (a?.assignedAt ? new Date(a.assignedAt).getFullYear() : activeYear),
              a.isActive === false ? 0 : 1
            ]);
          }
        }
        const payload = { v: 1, years, meta, data };
        localStorage.setItem(this.KEYS.STUDENT_ASSIGNMENTS_V2, JSON.stringify(payload));
  // No escribir V1 para evitar errores de cuota; eliminar V1 si existe
  try { localStorage.removeItem(this.KEYS.STUDENT_ASSIGNMENTS); } catch {}
        return true;
      } catch (e2) {
        // 3) Último recurso: solo año activo en V1
        try {
          const subset = groups[String(activeYear)] || [];
          const compactActive = subset.map((a:any)=> ({
            id: a.id || `sa-${a.studentId}-${a.sectionId}-${Date.now()}`,
            studentId: a.studentId,
            courseId: a.courseId,
            sectionId: a.sectionId,
            academicYear: typeof a.academicYear === 'number' ? a.academicYear : activeYear,
            isActive: a.isActive !== false,
            assignedAt: a.assignedAt || new Date().toISOString(),
          }));
          localStorage.setItem(this.KEYS.STUDENT_ASSIGNMENTS, JSON.stringify(compactActive));
          return true;
        } catch (e3) {
          console.error('[LocalStorageManager] No se pudo guardar asignaciones de estudiantes por límite de cuota.', e3);
          return false;
        }
      }
    
  }

  static getConfig() {
    return JSON.parse(localStorage.getItem(this.KEYS.CONFIG) || '{}');
  }

  static setConfig(config: any) {
    localStorage.setItem(this.KEYS.CONFIG, JSON.stringify(config));
  }

  /**
   * Debug: Mostrar contenido del localStorage
   */
  static debugLocalStorage() {
    console.log('=== DEBUG LOCALSTORAGE ===');
    const courses = this.getCourses();
    const sections = this.getSections();
    const subjects = this.getSubjects();
    
    console.log('Raw localStorage courses:', localStorage.getItem(this.KEYS.COURSES));
    console.log('Raw localStorage sections:', localStorage.getItem(this.KEYS.SECTIONS));
    
    console.log('Parsed courses:', courses);
    console.log('Parsed sections:', sections);
    console.log('Parsed subjects:', subjects);
    
    courses.forEach((course: any, index: number) => {
      console.log(`Course ${index}:`, {
        id: course.id,
        name: course.name,
        level: course.level,
        type: typeof course.level
      });
    });
    
    return { courses, sections, subjects };
  }

  // Año activo compartido entre pestañas (persistido por UI)
  static getActiveAcademicYear(): number {
    const last = localStorage.getItem('admin-last-bulk-year');
    const y = last ? parseInt(last, 10) : NaN;
    return !Number.isNaN(y) ? y : new Date().getFullYear();
  }

  // Filtros por año (si tienen academicYear; si no, incluye todo)
  static filterByYear<T extends { academicYear?: number; createdAt?: string | Date }>(items: T[], year: number): T[] {
    const target = year || this.getActiveAcademicYear();
    return (items || []).filter((it: any) => {
      if (typeof it?.academicYear === 'number') return it.academicYear === target;
      // fallback por createdAt si existe
      if (it?.createdAt) {
        const d = new Date(it.createdAt);
        if (!isNaN(d.getTime())) return d.getFullYear() === target;
      }
      return true;
    });
  }
}

/**
 * Generador de nombres de usuario automáticos
 */
export class UsernameGenerator {
  static generateFromName(name: string, role: 'student' | 'teacher' | 'admin'): string {
    const cleanName = name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // Remove accents
      .replace(/[^a-z\s]/g, '') // Remove special characters
      .trim();

    const parts = cleanName.split(' ');
    let username = '';

    if (parts.length >= 2) {
      // FirstName + LastName
      username = parts[0] + parts[parts.length - 1];
    } else {
      // Single name
      username = parts[0];
    }

    // Add role prefix
    const prefix = role === 'student' ? 'est' : role === 'teacher' ? 'prof' : 'admin';
    username = prefix + username;

    // Add random number to ensure uniqueness
    const random = Math.floor(Math.random() * 999) + 1;
    username += random.toString().padStart(3, '0');

    return username.substring(0, 20); // Limit length
  }

  static generateRandomPassword(length: number = 8): string {
    const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let password = '';
    
    // Ensure at least one uppercase, one lowercase, and one number
    password += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random() * 26)];
    password += 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)];
    password += '0123456789'[Math.floor(Math.random() * 10)];

    // Fill the rest randomly
    for (let i = password.length; i < length; i++) {
      password += charset[Math.floor(Math.random() * charset.length)];
    }

    // Shuffle the password
    return password.split('').sort(() => Math.random() - 0.5).join('');
  }
}

/**
 * Utilidades para automatización del sistema educativo
 */
export class EducationAutomation {
  /**
   * Crear secciones A y B para TODOS los cursos (versión de corrección)
   */
  static forceCreateSectionsForAllCourses(translate?: (key: string) => string): { success: boolean; created: number; message: string } {
    try {
  const allCourses = LocalStorageManager.getCourses();
      // Solo cursos del año activo
      const activeYear = LocalStorageManager.getActiveAcademicYear();
      const courses = allCourses.filter((course: any) => {
        const cy = typeof course?.academicYear === 'number'
          ? course.academicYear
          : (course?.createdAt ? new Date(course.createdAt).getFullYear() : undefined);
        return cy === activeYear;
      });
      const existingSections = LocalStorageManager.getSections();
      const newSections = [];
      let createdCount = 0;

      console.log('FORCE MODE - Total courses found:', courses.length);
      console.log('FORCE MODE - Existing sections:', existingSections.length);

      // Procesar TODOS los cursos sin filtrar por nivel
      for (const course of courses) {
        console.log(`Processing course: ${course.name}, level: ${course.level}`);
        
        // Verificar si ya existen secciones A y B para este curso
  const courseSections = existingSections.filter((section: any) => section.courseId === course.id);
        const hasASection = courseSections.some((section: Section) => section.name === 'A');
        const hasBSection = courseSections.some((section: Section) => section.name === 'B');

        console.log(`Course ${course.name}: has A=${hasASection}, has B=${hasBSection}`);

        // Crear sección A si no existe
    if (!hasASection) {
          const sectionA = {
            id: crypto.randomUUID(),
            uniqueCode: EducationCodeGenerator.generateSectionCode(),
            name: 'A',
            courseId: course.id,
            studentCount: 0,
      maxStudents: 45,
            subjects: [],
            createdAt: new Date(),
            updatedAt: new Date(),
            academicYear: (course as any).academicYear ?? LocalStorageManager.getActiveAcademicYear()
          };
          newSections.push(sectionA);
          createdCount++;
          console.log(`FORCE CREATED section A for ${course.name}`);
        }

        // Crear sección B si no existe
        if (!hasBSection) {
          const sectionB = {
            id: crypto.randomUUID(),
            uniqueCode: EducationCodeGenerator.generateSectionCode(),
            name: 'B',
            courseId: course.id,
            studentCount: 0,
      maxStudents: 45,
            subjects: [],
            createdAt: new Date(),
            updatedAt: new Date(),
            academicYear: (course as any).academicYear ?? LocalStorageManager.getActiveAcademicYear()
          };
          newSections.push(sectionB);
          createdCount++;
          console.log(`FORCE CREATED section B for ${course.name}`);
        }
      }

      console.log(`FORCE MODE - Total sections to create: ${newSections.length}`);

      // Guardar las nuevas secciones
      if (newSections.length > 0) {
        const allSections = [...existingSections, ...newSections];
        LocalStorageManager.setSections(allSections);
        console.log('FORCE MODE - Sections saved to localStorage');
        try { window.dispatchEvent(new Event('sectionsChanged')); } catch {}
      }

      return {
        success: true,
        created: createdCount,
        message: translate ? 
          `${translate('forcedMode') || 'FORZADO'}: ${translate('sectionsCreatedCount') || 'Se crearon {{count}} secciones para {{courses}} cursos'}`
            .replace('{{count}}', createdCount.toString())
            .replace('{{courses}}', courses.length.toString()) :
          `FORZADO: Se crearon ${createdCount} secciones para ${courses.length} cursos`
      };

    } catch (error: any) {
      console.error('Error in forceCreateSectionsForAllCourses:', error);
      return {
        success: false,
        created: 0,
        message: translate ? (translate('errorInForcedMode') || 'Error en modo forzado') : 'Error en modo forzado'
      };
    }
  }
  static createStandardSections(translate?: (key: string) => string): { success: boolean; created: number; message: string } {
    try {
      const courses = LocalStorageManager.getCourses();
      const existingSections = LocalStorageManager.getSections();
      const newSections = [];
      let createdCount = 0;

      console.log('Total courses found:', courses.length);
      console.log('Existing sections:', existingSections.length);

      // Filtrar cursos de básica y media SOLO del año activo
      const activeYear = LocalStorageManager.getActiveAcademicYear();
      const basicaMediaCourses = courses.filter((course: Course) => {
        const isBasicaMedia = course.level === 'basica' || course.level === 'media';
        if (!isBasicaMedia) return false;
        const cAny: any = course as any;
        const courseYear = typeof cAny?.academicYear === 'number'
          ? cAny.academicYear
          : (cAny?.createdAt ? new Date(cAny.createdAt).getFullYear() : undefined);
        return courseYear === activeYear;
      });

      console.log('Basica/Media courses:', basicaMediaCourses.length);
      console.log('Courses:', basicaMediaCourses.map((c: Course) => ({ name: c.name, level: c.level })));

      for (const course of basicaMediaCourses) {
        // Verificar si ya existen secciones A y B para este curso
        const courseSections = existingSections.filter((section: any) => section.courseId === course.id);
        const hasASection = courseSections.some((section: Section) => section.name === 'A');
        const hasBSection = courseSections.some((section: Section) => section.name === 'B');

        console.log(`Course ${course.name}: has A=${hasASection}, has B=${hasBSection}`);

        // Crear sección A si no existe
        if (!hasASection) {
          const sectionA = {
            id: crypto.randomUUID(),
            uniqueCode: EducationCodeGenerator.generateSectionCode(),
            name: 'A',
            courseId: course.id,
            studentCount: 0,
      maxStudents: 45,
            subjects: [],
            createdAt: new Date(),
            updatedAt: new Date(),
            academicYear: (course as any).academicYear ?? LocalStorageManager.getActiveAcademicYear()
          };
          newSections.push(sectionA);
          createdCount++;
          console.log(`Created section A for ${course.name}`);
        }

        // Crear sección B si no existe
        if (!hasBSection) {
          const sectionB = {
            id: crypto.randomUUID(),
            uniqueCode: EducationCodeGenerator.generateSectionCode(),
            name: 'B',
            courseId: course.id,
            studentCount: 0,
      maxStudents: 45,
            subjects: [],
            createdAt: new Date(),
            updatedAt: new Date(),
            academicYear: (course as any).academicYear ?? LocalStorageManager.getActiveAcademicYear()
          };
          newSections.push(sectionB);
          createdCount++;
          console.log(`Created section B for ${course.name}`);
        }
      }

      console.log(`Total sections to create: ${newSections.length}`);

      // Guardar las nuevas secciones
      if (newSections.length > 0) {
        const allSections = [...existingSections, ...newSections];
        LocalStorageManager.setSections(allSections);
        try { window.dispatchEvent(new Event('sectionsChanged')); } catch {}
      }

      return {
        success: true,
        created: createdCount,
        message: translate ? 
          (translate('sectionsCreatedForCourses') || 'Se crearon {{count}} secciones para {{courses}} cursos')
            .replace('{{count}}', createdCount.toString())
            .replace('{{courses}}', basicaMediaCourses.length.toString()) :
          `Se crearon ${createdCount} secciones para ${basicaMediaCourses.length} cursos`
      };

    } catch (error: any) {
      console.error('Error creating standard sections:', error);
      return {
        success: false,
        created: 0,
        message: translate ? (translate('errorCreatingAutomaticSections') || 'Error al crear las secciones automáticas') : 'Error al crear las secciones automáticas'
      };
    }
  }

  /**
   * Obtener estadísticas de secciones por curso
   */
  static getSectionStats(): { courseId: string; courseName: string; sectionsCount: number; hasAB: boolean }[] {
    const courses = LocalStorageManager.getCourses();
    const sections = LocalStorageManager.getSections();

    return courses.map((course: Course) => {
      const courseSections = sections.filter((section: Section) => section.courseId === course.id);
      const hasA = courseSections.some((section: Section) => section.name === 'A');
      const hasB = courseSections.some((section: Section) => section.name === 'B');

      return {
        courseId: course.id,
        courseName: course.name,
        sectionsCount: courseSections.length,
        hasAB: hasA && hasB
      };
    });
  }

  /**
   * Crear cursos estándar del sistema educativo chileno
   */
  static createStandardCourses(translate?: (key: string) => string): { success: boolean; created: number; message: string } {
    try {
      const existingCourses = LocalStorageManager.getCourses();
      const newCourses = [];
  const activeYear = LocalStorageManager.getActiveAcademicYear();

      // Cursos de Educación Básica
      const basicaCourses = [
        '1ro Básico', '2do Básico', '3ro Básico', '4to Básico',
        '5to Básico', '6to Básico', '7mo Básico', '8vo Básico'
      ];

      // Cursos de Educación Media
      const mediaCourses = [
        '1ro Medio', '2do Medio', '3ro Medio', '4to Medio'
      ];

      // Crear cursos de básica
      for (const courseName of basicaCourses) {
        const exists = existingCourses.some((course: Course) => {
          const cAny: any = course as any;
          const courseYear = typeof cAny?.academicYear === 'number'
            ? cAny.academicYear
            : (cAny?.createdAt ? new Date(cAny.createdAt).getFullYear() : undefined);
          return course.name === courseName && courseYear === activeYear;
        });
        if (!exists) {
          const newCourse = {
            id: crypto.randomUUID(),
            uniqueCode: EducationCodeGenerator.generateCourseCode(),
            name: courseName,
            level: 'basica' as const,
            description: '',
            sections: [],
            subjects: [],
            createdAt: new Date(),
            updatedAt: new Date(),
            academicYear: activeYear
          };
          newCourses.push(newCourse);
        }
      }

      // Crear cursos de media
      for (const courseName of mediaCourses) {
        const exists = existingCourses.some((course: Course) => {
          const cAny: any = course as any;
          const courseYear = typeof cAny?.academicYear === 'number'
            ? cAny.academicYear
            : (cAny?.createdAt ? new Date(cAny.createdAt).getFullYear() : undefined);
          return course.name === courseName && courseYear === activeYear;
        });
        if (!exists) {
          const newCourse = {
            id: crypto.randomUUID(),
            uniqueCode: EducationCodeGenerator.generateCourseCode(),
            name: courseName,
            level: 'media' as const,
            description: '',
            sections: [],
            subjects: [],
            createdAt: new Date(),
            updatedAt: new Date(),
            academicYear: activeYear
          };
          newCourses.push(newCourse);
        }
      }

      // Guardar los nuevos cursos
      if (newCourses.length > 0) {
        const allCourses = [...existingCourses, ...newCourses];
        LocalStorageManager.setCourses(allCourses);
        try { window.dispatchEvent(new Event('coursesChanged')); } catch {}
      }

      return {
        success: true,
        created: newCourses.length,
        message: translate ? 
          (translate('standardCoursesCreated') || 'Se crearon {{count}} cursos estándar')
            .replace('{{count}}', newCourses.length.toString()) :
          `Se crearon ${newCourses.length} cursos estándar`
      };

    } catch (error) {
      console.error('Error creating standard courses:', error);
      return {
        success: false,
        created: 0,
        message: translate ? (translate('errorCreatingStandardCourses') || 'Error al crear los cursos estándar') : 'Error al crear los cursos estándar'
      };
    }
  }

  /**
   * Recalcula los contadores de estudiantes en todas las secciones
   */
  static recalculateSectionCounts(translate?: (key: string) => string): { success: boolean; message: string; updated: number } {
    try {
  const activeYear = LocalStorageManager.getActiveAcademicYear();
  const studentsAll = LocalStorageManager.getStudents();
  const sectionsAll = LocalStorageManager.getSections();

  // Filtrar por año cuando exista metadata
  const sections = LocalStorageManager.filterByYear(sectionsAll, activeYear);
  const students = LocalStorageManager.filterByYear(studentsAll, activeYear);

      // Resetear todos los contadores a 0
  const updatedSections = sections.map((section: any) => ({
        ...section,
        studentCount: 0
      }));

      // Contar estudiantes por sección
      students.forEach((student: any) => {
        if (student.sectionId) {
          const sectionIndex = updatedSections.findIndex((s: any) => s.id === student.sectionId);
          if (sectionIndex !== -1) {
            updatedSections[sectionIndex].studentCount++;
          }
        }
      });

      // Guardar solo las secciones actualizadas, manteniendo otras de otros años
      const merged = sectionsAll.map((s: any) => {
        const idx = updatedSections.findIndex((u: any) => u.id === s.id);
        return idx !== -1 ? updatedSections[idx] : s;
      });
      LocalStorageManager.setSections(merged);

      return {
        success: true,
        updated: updatedSections.length,
        message: translate ? 
          (translate('countersRecalculated') || 'Se recalcularon los contadores de {{count}} secciones')
            .replace('{{count}}', updatedSections.length.toString()) :
          `Se recalcularon los contadores de ${updatedSections.length} secciones`
      };

    } catch (error) {
      console.error('Error recalculating section counts:', error);
      return {
        success: false,
        updated: 0,
        message: translate ? (translate('errorRecalculatingCounters') || 'Error al recalcular los contadores') : 'Error al recalcular los contadores'
      };
    }
  }
}
