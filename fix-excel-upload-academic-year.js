// Script para reparar el problema específico de academicYear undefined en assignments.tsx
// Este script debe ejecutarse en la consola del navegador

console.log('🔧 REPARACIÓN: academicYear undefined en carga masiva Excel');

// Función para asegurar que todos los datos tengan academicYear definido
function ensureAcademicYearInAllData() {
    try {
        const currentYear = new Date().getFullYear();
        const targetYear = parseInt(localStorage.getItem('admin-last-bulk-year')) || currentYear;
        
        console.log(`📅 Año objetivo: ${targetYear}`);
        
        // 1. Reparar smart-student-users
        const users = JSON.parse(localStorage.getItem('smart-student-users') || '[]');
        let usersModified = 0;
        const updatedUsers = users.map(user => {
            if (!user.academicYear || (typeof user.academicYear !== 'number' && typeof user.academicYear !== 'string')) {
                usersModified++;
                return {
                    ...user,
                    academicYear: targetYear,
                    updatedAt: new Date().toISOString()
                };
            }
            // Normalizar academicYear como número
            if (typeof user.academicYear === 'string') {
                const yearNum = parseInt(user.academicYear, 10);
                if (!isNaN(yearNum)) {
                    return { ...user, academicYear: yearNum };
                }
            }
            return user;
        });
        
        // 2. Reparar smart-student-teachers
        const teachers = JSON.parse(localStorage.getItem('smart-student-teachers') || '[]');
        let teachersModified = 0;
        const updatedTeachers = teachers.map(teacher => {
            if (!teacher.academicYear || (typeof teacher.academicYear !== 'number' && typeof teacher.academicYear !== 'string')) {
                teachersModified++;
                return {
                    ...teacher,
                    academicYear: targetYear,
                    updatedAt: new Date().toISOString()
                };
            }
            // Normalizar academicYear como número
            if (typeof teacher.academicYear === 'string') {
                const yearNum = parseInt(teacher.academicYear, 10);
                if (!isNaN(yearNum)) {
                    return { ...teacher, academicYear: yearNum };
                }
            }
            return teacher;
        });
        
        // 3. Reparar smart-student-teacher-assignments
        const assignments = JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]');
        let assignmentsModified = 0;
        const updatedAssignments = assignments.map(assignment => {
            if (!assignment.academicYear || (typeof assignment.academicYear !== 'number' && typeof assignment.academicYear !== 'string')) {
                assignmentsModified++;
                return {
                    ...assignment,
                    academicYear: targetYear,
                    assignedAt: assignment.assignedAt || new Date().toISOString()
                };
            }
            // Normalizar academicYear como número
            if (typeof assignment.academicYear === 'string') {
                const yearNum = parseInt(assignment.academicYear, 10);
                if (!isNaN(yearNum)) {
                    return { ...assignment, academicYear: yearNum };
                }
            }
            return assignment;
        });
        
        // 4. Reparar smart-student-courses
        const courses = JSON.parse(localStorage.getItem('smart-student-courses') || '[]');
        let coursesModified = 0;
        const updatedCourses = courses.map(course => {
            if (!course.academicYear || (typeof course.academicYear !== 'number' && typeof course.academicYear !== 'string')) {
                coursesModified++;
                return {
                    ...course,
                    academicYear: targetYear,
                    updatedAt: new Date().toISOString()
                };
            }
            // Normalizar academicYear como número
            if (typeof course.academicYear === 'string') {
                const yearNum = parseInt(course.academicYear, 10);
                if (!isNaN(yearNum)) {
                    return { ...course, academicYear: yearNum };
                }
            }
            return course;
        });
        
        // 5. Reparar smart-student-sections
        const sections = JSON.parse(localStorage.getItem('smart-student-sections') || '[]');
        let sectionsModified = 0;
        const updatedSections = sections.map(section => {
            if (!section.academicYear || (typeof section.academicYear !== 'number' && typeof section.academicYear !== 'string')) {
                sectionsModified++;
                return {
                    ...section,
                    academicYear: targetYear,
                    updatedAt: new Date().toISOString()
                };
            }
            // Normalizar academicYear como número
            if (typeof section.academicYear === 'string') {
                const yearNum = parseInt(section.academicYear, 10);
                if (!isNaN(yearNum)) {
                    return { ...section, academicYear: yearNum };
                }
            }
            return section;
        });
        
        // Guardar todos los cambios
        localStorage.setItem('smart-student-users', JSON.stringify(updatedUsers));
        localStorage.setItem('smart-student-teachers', JSON.stringify(updatedTeachers));
        localStorage.setItem('smart-student-teacher-assignments', JSON.stringify(updatedAssignments));
        localStorage.setItem('smart-student-courses', JSON.stringify(updatedCourses));
        localStorage.setItem('smart-student-sections', JSON.stringify(updatedSections));
        
        // Establecer el año activo
        localStorage.setItem('admin-last-bulk-year', String(targetYear));
        
        console.log('✅ Reparación completada:');
        console.log(`📊 Registros modificados:`);
        console.log(`- Users: ${usersModified}`);
        console.log(`- Teachers: ${teachersModified}`);
        console.log(`- Assignments: ${assignmentsModified}`);
        console.log(`- Courses: ${coursesModified}`);
        console.log(`- Sections: ${sectionsModified}`);
        console.log(`📅 Año establecido: ${targetYear}`);
        
        return {
            success: true,
            modified: {
                users: usersModified,
                teachers: teachersModified,
                assignments: assignmentsModified,
                courses: coursesModified,
                sections: sectionsModified
            },
            targetYear
        };
        
    } catch (error) {
        console.error('❌ Error en ensureAcademicYearInAllData:', error);
        return { success: false, error: error.message };
    }
}

// Función para limpiar asignaciones huérfanas (sin profesor válido)
function cleanOrphanedAssignments() {
    try {
        console.log('🧹 Limpiando asignaciones huérfanas...');
        
        const users = JSON.parse(localStorage.getItem('smart-student-users') || '[]');
        const teachers = JSON.parse(localStorage.getItem('smart-student-teachers') || '[]');
        const assignments = JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]');
        
        // Obtener todos los IDs de profesores válidos
        const validTeacherIds = new Set([
            ...teachers.map(t => t.id),
            ...users.filter(u => u.role === 'teacher').map(u => u.id)
        ]);
        
        // Filtrar asignaciones válidas
        const validAssignments = assignments.filter(assignment => {
            return validTeacherIds.has(assignment.teacherId);
        });
        
        const removedCount = assignments.length - validAssignments.length;
        
        if (removedCount > 0) {
            localStorage.setItem('smart-student-teacher-assignments', JSON.stringify(validAssignments));
            console.log(`🗑️ Eliminadas ${removedCount} asignaciones huérfanas`);
        } else {
            console.log('✅ No se encontraron asignaciones huérfanas');
        }
        
        return { removed: removedCount, valid: validAssignments.length };
        
    } catch (error) {
        console.error('❌ Error en cleanOrphanedAssignments:', error);
        return null;
    }
}

// Función para forzar actualización de la interfaz
function forceUIUpdate() {
    try {
        console.log('🔄 Forzando actualización de la interfaz...');
        
        // Disparar todos los eventos relevantes
        const events = [
            'usersUpdated',
            'teacherAssignmentsChanged',
            'coursesChanged',
            'sectionsChanged',
            'bulkImportCompleted',
            'excelImportCompleted',
            'forceRefreshAssignments',
            'assignmentsDataChanged',
            'dataRefreshRequired'
        ];
        
        events.forEach(eventName => {
            try {
                window.dispatchEvent(new CustomEvent(eventName, {
                    detail: {
                        action: 'repair-academic-year',
                        timestamp: new Date().toISOString(),
                        source: 'manual-repair'
                    }
                }));
            } catch (e) {
                console.warn(`⚠️ No se pudo disparar evento ${eventName}:`, e.message);
            }
        });
        
        console.log('📡 Eventos de actualización disparados');
        
        // Forzar recarga de la página si estamos en el módulo admin
        if (window.location.pathname.includes('/admin')) {
            setTimeout(() => {
                console.log('🔄 Recargando página para aplicar cambios...');
                window.location.reload();
            }, 2000);
        }
        
    } catch (error) {
        console.error('❌ Error en forceUIUpdate:', error);
    }
}

// Función principal de reparación
function repairExcelUploadIssue() {
    console.log('🚀 INICIANDO reparación completa del error de carga Excel...\n');
    
    // Paso 1: Asegurar academicYear en todos los datos
    const repairResult = ensureAcademicYearInAllData();
    
    if (!repairResult.success) {
        console.error('❌ La reparación falló:', repairResult.error);
        return false;
    }
    
    // Paso 2: Limpiar asignaciones huérfanas
    cleanOrphanedAssignments();
    
    // Paso 3: Forzar actualización de la interfaz
    forceUIUpdate();
    
    console.log('\n✅ Reparación completada exitosamente');
    console.log('💡 Ahora puedes intentar cargar el Excel nuevamente');
    console.log('🔄 La página se recargará automáticamente en unos segundos...');
    
    return true;
}

// Función específica para crear profesores con año académico correcto
function createSampleTeachersWithYear(year = 2024) {
    try {
        console.log(`👨‍🏫 Creando profesores de muestra para el año ${year}...`);
        
        const sampleTeachers = [
            {
                id: `teacher-${year}-001`,
                uniqueCode: `TCH-${year}-001`,
                username: `profesor_${year}_1`,
                name: `Profesor Ejemplo ${year}`,
                email: `profesor1@year${year}.com`,
                role: 'teacher',
                isActive: true,
                academicYear: year,
                selectedSubjects: ['Matemáticas', 'Ciencias Naturales'],
                assignedSections: [],
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            }
        ];
        
        // Añadir a users
        const users = JSON.parse(localStorage.getItem('smart-student-users') || '[]');
        const updatedUsers = [...users, ...sampleTeachers];
        localStorage.setItem('smart-student-users', JSON.stringify(updatedUsers));
        
        // Añadir a teachers
        const teachers = JSON.parse(localStorage.getItem('smart-student-teachers') || '[]');
        const updatedTeachers = [...teachers, ...sampleTeachers];
        localStorage.setItem('smart-student-teachers', JSON.stringify(updatedTeachers));
        
        console.log(`✅ Creados ${sampleTeachers.length} profesores de muestra para ${year}`);
        
        return sampleTeachers;
        
    } catch (error) {
        console.error('❌ Error creando profesores de muestra:', error);
        return [];
    }
}

// Exponer funciones globalmente para uso manual
window.excelUploadRepair = {
    ensureAcademicYearInAllData,
    cleanOrphanedAssignments,
    forceUIUpdate,
    repairExcelUploadIssue,
    createSampleTeachersWithYear
};

// Ejecutar la reparación automáticamente
console.log('🔧 Ejecutando reparación automática...');
repairExcelUploadIssue();
