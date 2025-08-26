/**
 * Tipos para el sistema educativo
 */

export interface Course {
  id: string;
  uniqueCode: string;
  name: string;
  level: 'basica' | 'media';
  // Año académico al que pertenece el curso
  academicYear?: number;
  description?: string;
  sections: Section[];
  subjects: Subject[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Section {
  id: string;
  uniqueCode: string;
  name: string;
  courseId: string;
  // Año académico al que pertenece la sección
  academicYear?: number;
  studentCount: number;
  maxStudents?: number;
  subjects: SubjectSection[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Subject {
  id: string;
  uniqueCode: string;
  name: string;
  abbreviation?: string;
  description?: string;
  courseId: string;
  // Año académico de la asignatura (derivado del curso)
  academicYear?: number;
  color?: string;
  bgColor?: string;
  textColor?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SubjectSection {
  subjectId: string;
  sectionId: string;
  teacherId?: string;
  isActive: boolean;
}

export interface Student {
  id: string;
  uniqueCode: string;
  username: string;
  name: string;
  email: string;
  rut?: string;
  courseId?: string;
  sectionId?: string;
  // Año académico del registro (cuando aplica)
  academicYear?: number;
  role: 'student';
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Teacher {
  id: string;
  uniqueCode: string;
  username: string;
  name: string;
  email: string;
  rut?: string;
  role: 'teacher';
  // Año académico del registro (cuando aplica)
  academicYear?: number;
  isActive: boolean;
  assignedSections: TeacherAssignment[];
  // Campos adicionales para el formulario
  preferredCourseId?: string; // Para almacenar el curso preferido
  selectedSubjects?: string[]; // Para almacenar las asignaturas seleccionadas
  createdAt: Date;
  updatedAt: Date;
}

export interface TeacherAssignment {
  teacherId: string;
  sectionId: string;
  subjectId: string;
  isActive: boolean;
  assignedAt: Date;
}

export interface UserFormData {
  username: string;
  name: string;
  email: string;
  rut: string;
  password: string;
  confirmPassword: string;
  role: 'student' | 'teacher' | 'admin';
  courseId?: string;
  sectionId?: string;
}

export interface AssignmentData {
  type: 'student' | 'teacher';
  userId: string;
  courseId?: string;
  sectionId?: string;
  subjectIds?: string[];
}

export interface SystemConfig {
  allowMultipleTeachersPerSubject: boolean;
  maxStudentsPerSection: number;
  autoGenerateUsernames: boolean;
  defaultPasswordLength: number;
  // Configuración global de calificaciones
  grading?: {
    mode: 'percent' | 'numeric';
    min: number;
    max: number;
    // Umbral de aprobación expresado en porcentaje (0-100)
    passPercent?: number;
    // Etiqueta opcional (ej. "1–7" o "%")
    label?: string;
  };
}
