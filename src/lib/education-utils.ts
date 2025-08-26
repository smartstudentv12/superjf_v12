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
    STUDENTS: 'smart-student-students',
    TEACHERS: 'smart-student-teachers',
    ASSIGNMENTS: 'smart-student-assignments',
    CONFIG: 'smart-student-config',
    TEACHER_ASSIGNMENTS: 'smart-student-teacher-assignments',
    STUDENT_ASSIGNMENTS: 'smart-student-student-assignments'
  };

  // Year-key helpers
  private static yearToString(year?: number): string | null {
    if (!year || !Number.isFinite(year)) return null;
    return String(year);
  }

  private static keyWithYear(baseKey: string, year?: number): string {
    const y = this.yearToString(year);
    return y ? `${baseKey}-${y}` : baseKey;
  }

  // Discover existing years from known keys
  static listYears(): number[] {
    const years = new Set<number>();
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i) || '';
        const m = key.match(/smart-student-(?:courses|sections|subjects|students|teachers|teacher-assignments|student-assignments)-(\d{4})$/);
        if (m) {
          const y = parseInt(m[1], 10);
          if (y >= 2000 && y <= 2100) years.add(y);
        }
      }
    } catch {}
    if (years.size === 0) years.add(new Date().getFullYear());
    return Array.from(years).sort((a, b) => b - a);
  }

  // Bootstrap a year: optionally clone structure from another year
  static bootstrapYear(targetYear: number, fromYear?: number) {
    const dst = (k: string) => this.keyWithYear(k, targetYear);
    const src = (k: string) => this.keyWithYear(k, fromYear);

    const cloneArray = (key: string, mapFn?: (x: any) => any) => {
      const base = fromYear ? JSON.parse(localStorage.getItem(src(key)) || '[]') : [];
      const data = mapFn ? base.map(mapFn) : base;
      localStorage.setItem(dst(key), JSON.stringify(data));
    };

    // Clone courses/sections/subjects from previous year if provided; reset counters
    cloneArray(this.KEYS.COURSES);
    cloneArray(this.KEYS.SECTIONS, (s: any) => ({ ...s, studentCount: 0, updatedAt: new Date() }));
    cloneArray(this.KEYS.SUBJECTS);

    // Empty collections for users and assignments (will be loaded per año)
    localStorage.setItem(dst(this.KEYS.STUDENTS), '[]');
    localStorage.setItem(dst(this.KEYS.TEACHERS), '[]');
    localStorage.setItem(dst(this.KEYS.TEACHER_ASSIGNMENTS), '[]');
    localStorage.setItem(dst(this.KEYS.STUDENT_ASSIGNMENTS), '[]');

    return { success: true, year: targetYear };
  }

  static getCourses() {
    return JSON.parse(localStorage.getItem(this.KEYS.COURSES) || '[]');
  }

  static setCourses(courses: any[]) {
    localStorage.setItem(this.KEYS.COURSES, JSON.stringify(courses));
  }

  static getCoursesForYear(year: number) {
    const key = this.keyWithYear(this.KEYS.COURSES, year);
    // fallback: if not found, try non-suffixed
    const raw = localStorage.getItem(key) ?? localStorage.getItem(this.KEYS.COURSES);
    return JSON.parse(raw || '[]');
  }

  static setCoursesForYear(year: number, courses: any[]) {
    const key = this.keyWithYear(this.KEYS.COURSES, year);
    localStorage.setItem(key, JSON.stringify(courses));
  }

  static getSections() {
    return JSON.parse(localStorage.getItem(this.KEYS.SECTIONS) || '[]');
  }

  static setSections(sections: any[]) {
    localStorage.setItem(this.KEYS.SECTIONS, JSON.stringify(sections));
  }

  static getSectionsForYear(year: number) {
    const key = this.keyWithYear(this.KEYS.SECTIONS, year);
    const raw = localStorage.getItem(key) ?? localStorage.getItem(this.KEYS.SECTIONS);
    return JSON.parse(raw || '[]');
  }

  static setSectionsForYear(year: number, sections: any[]) {
    const key = this.keyWithYear(this.KEYS.SECTIONS, year);
    localStorage.setItem(key, JSON.stringify(sections));
  }

  static getSubjects() {
    return JSON.parse(localStorage.getItem(this.KEYS.SUBJECTS) || '[]');
  }

  static setSubjects(subjects: any[]) {
    localStorage.setItem(this.KEYS.SUBJECTS, JSON.stringify(subjects));
  }

  static getSubjectsForYear(year: number) {
    const key = this.keyWithYear(this.KEYS.SUBJECTS, year);
    const raw = localStorage.getItem(key) ?? localStorage.getItem(this.KEYS.SUBJECTS);
    return JSON.parse(raw || '[]');
  }

  static setSubjectsForYear(year: number, subjects: any[]) {
    const key = this.keyWithYear(this.KEYS.SUBJECTS, year);
    localStorage.setItem(key, JSON.stringify(subjects));
  }

  static getStudents() {
    return JSON.parse(localStorage.getItem(this.KEYS.STUDENTS) || '[]');
  }

  static setStudents(students: any[]) {
    localStorage.setItem(this.KEYS.STUDENTS, JSON.stringify(students));
  }

  static getStudentsForYear(year: number) {
    const key = this.keyWithYear(this.KEYS.STUDENTS, year);
    const raw = localStorage.getItem(key) ?? localStorage.getItem(this.KEYS.STUDENTS);
    return JSON.parse(raw || '[]');
  }

  static setStudentsForYear(year: number, students: any[]) {
    const key = this.keyWithYear(this.KEYS.STUDENTS, year);
    localStorage.setItem(key, JSON.stringify(students));
  }

  static getTeachers() {
    return JSON.parse(localStorage.getItem(this.KEYS.TEACHERS) || '[]');
  }

  static setTeachers(teachers: any[]) {
    localStorage.setItem(this.KEYS.TEACHERS, JSON.stringify(teachers));
  }

  static getTeachersForYear(year: number) {
    const key = this.keyWithYear(this.KEYS.TEACHERS, year);
    const raw = localStorage.getItem(key) ?? localStorage.getItem(this.KEYS.TEACHERS);
    return JSON.parse(raw || '[]');
  }

  static setTeachersForYear(year: number, teachers: any[]) {
    const key = this.keyWithYear(this.KEYS.TEACHERS, year);
    localStorage.setItem(key, JSON.stringify(teachers));
  }

  static getAssignments() {
    return JSON.parse(localStorage.getItem(this.KEYS.ASSIGNMENTS) || '[]');
  }

  static setAssignments(assignments: any[]) {
    localStorage.setItem(this.KEYS.ASSIGNMENTS, JSON.stringify(assignments));
  }

  static getTeacherAssignmentsForYear(year: number) {
    const key = this.keyWithYear(this.KEYS.TEACHER_ASSIGNMENTS, year);
    const raw = localStorage.getItem(key) ?? localStorage.getItem(this.KEYS.TEACHER_ASSIGNMENTS);
    return JSON.parse(raw || '[]');
  }

  static setTeacherAssignmentsForYear(year: number, assignments: any[]) {
    const key = this.keyWithYear(this.KEYS.TEACHER_ASSIGNMENTS, year);
    localStorage.setItem(key, JSON.stringify(assignments));
  }

  static getStudentAssignmentsForYear(year: number) {
    const key = this.keyWithYear(this.KEYS.STUDENT_ASSIGNMENTS, year);
    const raw = localStorage.getItem(key) ?? localStorage.getItem(this.KEYS.STUDENT_ASSIGNMENTS);
    return JSON.parse(raw || '[]');
  }

  static setStudentAssignmentsForYear(year: number, assignments: any[]) {
    const key = this.keyWithYear(this.KEYS.STUDENT_ASSIGNMENTS, year);
    localStorage.setItem(key, JSON.stringify(assignments));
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
   * Sanea vínculos estudiante->curso/sección cuando los IDs ya no existen
   * - Elimina asignaciones de estudiantes con sectionId inválido
   * - Quita courseId/sectionId de estudiantes con referencias rotas
   */
  static sanitizeStudentLinks(year?: number): { detached: number; removedAssignments: number } {
    try {
      const courses = year ? LocalStorageManager.getCoursesForYear(year) : LocalStorageManager.getCourses();
      const sections = year ? LocalStorageManager.getSectionsForYear(year) : LocalStorageManager.getSections();
      const students = year ? LocalStorageManager.getStudentsForYear(year) : LocalStorageManager.getStudents();
      const assignments = year ? LocalStorageManager.getStudentAssignmentsForYear(year) : [];

      const validCourseIds = new Set((courses || []).map((c: any) => c.id));
      const validSectionIds = new Set((sections || []).map((s: any) => s.id));
      const validStudentIds = new Set((students || []).map((u: any) => u.id));

      // 1) Limpiar asignaciones que apuntan a secciones o estudiantes inexistentes
      let removedAssignments = 0;
      if (Array.isArray(assignments) && year) {
        const filtered = assignments.filter((a: any) => validSectionIds.has(a.sectionId) && validStudentIds.has(a.studentId));
        removedAssignments = assignments.length - filtered.length;
        if (removedAssignments > 0) LocalStorageManager.setStudentAssignmentsForYear(year, filtered);
      }

      // 2) Desasignar estudiantes con referencias rotas
      let detached = 0;
      const sanitizedStudents = (students || []).map((s: any) => {
        const hasBadCourse = s.courseId && !validCourseIds.has(s.courseId);
        const hasBadSection = s.sectionId && !validSectionIds.has(s.sectionId);
        if (hasBadCourse || hasBadSection) {
          detached++;
          return { ...s, courseId: undefined, sectionId: undefined };
        }
        return s;
      });

      if (year) LocalStorageManager.setStudentsForYear(year, sanitizedStudents);
      else LocalStorageManager.setStudents(sanitizedStudents);

      return { detached, removedAssignments };
    } catch {
      return { detached: 0, removedAssignments: 0 };
    }
  }

  /**
   * Reasigna estudiantes a secciones actuales cuando se recrearon cursos/secciones
   * Usa smart-student-users.activeCourses[0] como nombre de curso y la letra 'section' si existe; si no, usa 'A'.
   */
  static reassignStudentsToExistingSections(year?: number): { reassigned: number } {
    try {
      const y = year;
      const courses = y ? LocalStorageManager.getCoursesForYear(y) : LocalStorageManager.getCourses();
      const sections = y ? LocalStorageManager.getSectionsForYear(y) : LocalStorageManager.getSections();
      const students = y ? LocalStorageManager.getStudentsForYear(y) : LocalStorageManager.getStudents();

      const allUsers: any[] = JSON.parse(localStorage.getItem('smart-student-users') || '[]');
      const byId = new Map<string, any>();
      const byUsername = new Map<string, any>();
      for (const u of allUsers) {
        if (u?.id) byId.set(String(u.id), u);
        if (u?.username) byUsername.set(String(u.username).toLowerCase(), u);
      }

      const nameToCourse = new Map<string, any>();
      for (const c of courses || []) nameToCourse.set(String(c.name), c);

      let reassigned = 0;
      const updatedStudents = (students || []).map((s: any) => {
        // Si ya tiene sectionId válido, no tocar
        if (s?.sectionId && (sections || []).some((sec: any) => sec.id === s.sectionId)) return s;

        // Determinar nombre de curso desde smart-student-users
        const candidate = (s?.id && byId.get(String(s.id))) || (s?.username && byUsername.get(String(s.username).toLowerCase()));
        const courseName = Array.isArray(candidate?.activeCourses) && candidate.activeCourses.length > 0 
          ? candidate.activeCourses[0] 
          : undefined;
        const course = courseName ? nameToCourse.get(courseName) : undefined;
        if (!course) return s; // sin referencia de curso no podemos reasignar

        // Determinar letra de sección preferida
        const preferredLetter = (typeof s?.section === 'string' && s.section.trim()) ? String(s.section).trim() : 'A';
        const options = (sections || []).filter((sec: any) => sec.courseId === course.id);
        if (options.length === 0) return s;
        const byLetter = options.find((sec: any) => String(sec.name).toUpperCase() === preferredLetter.toUpperCase());
        const target = byLetter || options.find((sec: any) => String(sec.name).toUpperCase() === 'A') || options[0];
        if (!target) return s;

        reassigned++;
        return { ...s, courseId: course.id, sectionId: target.id };
      });

      if (y) LocalStorageManager.setStudentsForYear(y, updatedStudents);
      else LocalStorageManager.setStudents(updatedStudents);

      // Asegurar registros en student-assignments para los reasignados
      if (y) {
        const existing: any[] = LocalStorageManager.getStudentAssignmentsForYear(y);
        const keySet = new Set(existing.map(a => `${a.studentId}:${a.sectionId}`));
        const toAdd: any[] = [];
        for (const s of updatedStudents) {
          if (!s?.id || !s?.sectionId) continue;
          const key = `${s.id}:${s.sectionId}`;
          if (!keySet.has(key)) {
            toAdd.push({
              id: `sa-${s.id}-${s.sectionId}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
              studentId: s.id,
              courseId: s.courseId,
              sectionId: s.sectionId,
              isActive: true,
              assignedAt: new Date().toISOString(),
              source: 'auto-reassign'
            });
            keySet.add(key);
          }
        }
        if (toAdd.length > 0) LocalStorageManager.setStudentAssignmentsForYear(y, [...existing, ...toAdd]);
      }

      return { reassigned };
    } catch {
      return { reassigned: 0 };
    }
  }
  /**
   * Crear secciones A y B para TODOS los cursos (versión de corrección)
   */
  static forceCreateSectionsForAllCourses(translate?: (key: string) => string, year?: number): { success: boolean; created: number; message: string } {
    try {
      const courses = year ? LocalStorageManager.getCoursesForYear(year) : LocalStorageManager.getCourses();
      const existingSections = year ? LocalStorageManager.getSectionsForYear(year) : LocalStorageManager.getSections();
      const newSections = [];
      let createdCount = 0;

      console.log('FORCE MODE - Total courses found:', courses.length);
      console.log('FORCE MODE - Existing sections:', existingSections.length);

      // Procesar TODOS los cursos sin filtrar por nivel
      for (const course of courses) {
        console.log(`Processing course: ${course.name}, level: ${course.level}`);
        
        // Verificar si ya existen secciones A y B para este curso
        const courseSections = existingSections.filter((section: Section) => section.courseId === course.id);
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
            updatedAt: new Date()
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
            updatedAt: new Date()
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
        year ? LocalStorageManager.setSectionsForYear(year, allSections) : LocalStorageManager.setSections(allSections);
        console.log('FORCE MODE - Sections saved to localStorage');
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
  static createStandardSections(translate?: (key: string) => string, year?: number): { success: boolean; created: number; message: string } {
    try {
      const courses = year ? LocalStorageManager.getCoursesForYear(year) : LocalStorageManager.getCourses();
      const existingSections = year ? LocalStorageManager.getSectionsForYear(year) : LocalStorageManager.getSections();
      const newSections = [];
      let createdCount = 0;

      console.log('Total courses found:', courses.length);
      console.log('Existing sections:', existingSections.length);

      // Filtrar cursos de básica y media
      const basicaMediaCourses = courses.filter((course: Course) => 
        course.level === 'basica' || course.level === 'media'
      );

      console.log('Basica/Media courses:', basicaMediaCourses.length);
      console.log('Courses:', basicaMediaCourses.map((c: Course) => ({ name: c.name, level: c.level })));

      for (const course of basicaMediaCourses) {
        // Verificar si ya existen secciones A y B para este curso
        const courseSections = existingSections.filter((section: Section) => section.courseId === course.id);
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
            updatedAt: new Date()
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
            updatedAt: new Date()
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
        year ? LocalStorageManager.setSectionsForYear(year, allSections) : LocalStorageManager.setSections(allSections);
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
  static getSectionStats(year?: number): { courseId: string; courseName: string; sectionsCount: number; hasAB: boolean }[] {
    const courses = year ? LocalStorageManager.getCoursesForYear(year) : LocalStorageManager.getCourses();
    const sections = year ? LocalStorageManager.getSectionsForYear(year) : LocalStorageManager.getSections();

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
  static createStandardCourses(translate?: (key: string) => string, year?: number): { success: boolean; created: number; message: string } {
    try {
      const existingCourses = year ? LocalStorageManager.getCoursesForYear(year) : LocalStorageManager.getCourses();
      const newCourses = [];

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
        const exists = existingCourses.some((course: Course) => course.name === courseName);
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
            updatedAt: new Date()
          };
          newCourses.push(newCourse);
        }
      }

      // Crear cursos de media
      for (const courseName of mediaCourses) {
        const exists = existingCourses.some((course: Course) => course.name === courseName);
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
            updatedAt: new Date()
          };
          newCourses.push(newCourse);
        }
      }

      // Guardar los nuevos cursos
      if (newCourses.length > 0) {
        const allCourses = [...existingCourses, ...newCourses];
        year ? LocalStorageManager.setCoursesForYear(year, allCourses) : LocalStorageManager.setCourses(allCourses);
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
  static recalculateSectionCounts(translate?: (key: string) => string, year?: number): { success: boolean; message: string; updated: number } {
    try {
  // Primero: sanear vínculos rotos si recrearon cursos/secciones
  try { this.sanitizeStudentLinks(year); } catch {}

  // Segundo: intentar reasignar estudiantes a secciones actuales usando nombres
  try { this.reassignStudentsToExistingSections(year); } catch {}

      // 1) Cargar secciones del año (o global legacy)
      const sections = (year ? LocalStorageManager.getSectionsForYear(year) : LocalStorageManager.getSections()).map((section: any) => ({ ...section }));

      // 2) Fuente primaria: asignaciones de estudiantes por año (garantiza consistencia)
      const assignments = year ? LocalStorageManager.getStudentAssignmentsForYear(year) : [];

      // 3) Fuente secundaria: colección anual de estudiantes
      const studentsYear = year ? LocalStorageManager.getStudentsForYear(year) : LocalStorageManager.getStudents();

      // 4) Fallback final: usuarios globales (legacy) con role=student
      const globalUsersRaw = JSON.parse(localStorage.getItem('smart-student-users') || '[]');
      const fallbackStudents = Array.isArray(globalUsersRaw)
        ? globalUsersRaw.filter((u: any) => (u.role === 'student') && (u.sectionId || u.section))
        : [];

      // Resetear todos los contadores a 0
      const updatedSections = sections.map((section: any) => ({
        ...section,
        studentCount: 0
      }));

      // Contar estudiantes por sección
      if (Array.isArray(assignments) && assignments.length > 0) {
        // Usar asignaciones (studentId, sectionId) garantizadas
        const bySection = new Map<string, Set<string>>();
        for (const a of assignments) {
          if (!a?.sectionId || !a?.studentId) continue;
          if (!bySection.has(a.sectionId)) bySection.set(a.sectionId, new Set());
          bySection.get(a.sectionId)!.add(a.studentId);
        }
        for (const [sectionId, set] of bySection.entries()) {
          const idx = updatedSections.findIndex((s: any) => s.id === sectionId);
          if (idx !== -1) updatedSections[idx].studentCount = set.size;
        }
      } else if (Array.isArray(studentsYear) && studentsYear.length > 0) {
        // Usar estudiantes del año (sectionId en el registro)
        studentsYear.forEach((student: any) => {
          const sid = student.sectionId || student.section; // tolerar campo legacy
          if (sid) {
            const sectionIndex = updatedSections.findIndex((s: any) => s.id === sid);
            if (sectionIndex !== -1) {
              updatedSections[sectionIndex].studentCount++;
            }
          }
        });
      } else if (fallbackStudents.length > 0) {
        // Fallback final a usuarios globales (legacy)
        fallbackStudents.forEach((student: any) => {
          const sid = student.sectionId || student.section;
          if (sid) {
            const sectionIndex = updatedSections.findIndex((s: any) => s.id === sid);
            if (sectionIndex !== -1) {
              updatedSections[sectionIndex].studentCount++;
            }
          }
        });
      }

      // Guardar las secciones actualizadas
  year ? LocalStorageManager.setSectionsForYear(year, updatedSections) : LocalStorageManager.setSections(updatedSections);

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
