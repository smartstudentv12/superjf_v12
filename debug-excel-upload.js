// Script para debuggear el error de carga masiva de Excel
// Error: ReferenceError: academicYear is not defined

console.log('🔍 DEBUGGER: Carga masiva de Excel - Error academicYear');

// 1. Verificar el año almacenado en localStorage
function debugAcademicYear() {
    try {
        console.log('\n=== DEBUG ACADEMIC YEAR ===');
        
        // Verificar admin-last-bulk-year
        const lastBulkYear = localStorage.getItem('admin-last-bulk-year');
        console.log('📅 admin-last-bulk-year:', lastBulkYear);
        
        // Verificar años disponibles en los datos
        const teachers = JSON.parse(localStorage.getItem('smart-student-teachers') || '[]');
        const users = JSON.parse(localStorage.getItem('smart-student-users') || '[]');
        const teacherAssignments = JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]');
        
        console.log('\n📊 Estadísticas de datos:');
        console.log(`- Teachers: ${teachers.length}`);
        console.log(`- Users: ${users.length}`);
        console.log(`- Teacher Assignments: ${teacherAssignments.length}`);
        
        // Verificar años en teachers
        const teacherYears = [...new Set(teachers.map(t => t.academicYear).filter(y => typeof y === 'number'))];
        console.log('📚 Años en teachers:', teacherYears);
        
        // Verificar años en users
        const userYears = [...new Set(users.map(u => u.academicYear).filter(y => typeof y === 'number'))];
        console.log('👥 Años en users:', userYears);
        
        // Verificar años en assignments
        const assignmentYears = [...new Set(teacherAssignments.map(a => a.academicYear).filter(y => typeof y === 'number'))];
        console.log('📋 Años en assignments:', assignmentYears);
        
        // Verificar si hay datos sin año académico
        const teachersWithoutYear = teachers.filter(t => typeof t.academicYear !== 'number');
        const usersWithoutYear = users.filter(u => typeof u.academicYear !== 'number');
        const assignmentsWithoutYear = teacherAssignments.filter(a => typeof a.academicYear !== 'number');
        
        console.log('\n⚠️ Datos sin año académico:');
        console.log(`- Teachers sin año: ${teachersWithoutYear.length}`);
        console.log(`- Users sin año: ${usersWithoutYear.length}`);
        console.log(`- Assignments sin año: ${assignmentsWithoutYear.length}`);
        
        if (teachersWithoutYear.length > 0) {
            console.log('👨‍🏫 Profesores sin año:', teachersWithoutYear.map(t => ({ username: t.username, id: t.id })));
        }
        
        if (assignmentsWithoutYear.length > 0) {
            console.log('📋 Asignaciones sin año:', assignmentsWithoutYear.slice(0, 5).map(a => ({ teacherId: a.teacherId, sectionId: a.sectionId })));
        }
        
        return {
            lastBulkYear,
            teacherYears,
            userYears,
            assignmentYears,
            dataWithoutYear: {
                teachers: teachersWithoutYear.length,
                users: usersWithoutYear.length,
                assignments: assignmentsWithoutYear.length
            }
        };
        
    } catch (error) {
        console.error('❌ Error en debugAcademicYear:', error);
        return null;
    }
}

// 2. Función para reparar datos sin año académico
function repairMissingAcademicYears(targetYear = 2024) {
    try {
        console.log(`\n🔧 REPARANDO datos sin año académico - Asignando año: ${targetYear}`);
        
        // Reparar teachers
        const teachers = JSON.parse(localStorage.getItem('smart-student-teachers') || '[]');
        let teachersRepaired = 0;
        const updatedTeachers = teachers.map(teacher => {
            if (typeof teacher.academicYear !== 'number') {
                teachersRepaired++;
                return { ...teacher, academicYear: targetYear, updatedAt: new Date().toISOString() };
            }
            return teacher;
        });
        
        // Reparar users (profesores)
        const users = JSON.parse(localStorage.getItem('smart-student-users') || '[]');
        let usersRepaired = 0;
        const updatedUsers = users.map(user => {
            if (user.role === 'teacher' && typeof user.academicYear !== 'number') {
                usersRepaired++;
                return { ...user, academicYear: targetYear, updatedAt: new Date().toISOString() };
            }
            return user;
        });
        
        // Reparar teacher assignments
        const teacherAssignments = JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]');
        let assignmentsRepaired = 0;
        const updatedAssignments = teacherAssignments.map(assignment => {
            if (typeof assignment.academicYear !== 'number') {
                assignmentsRepaired++;
                return { ...assignment, academicYear: targetYear, assignedAt: assignment.assignedAt || new Date().toISOString() };
            }
            return assignment;
        });
        
        // Guardar cambios
        localStorage.setItem('smart-student-teachers', JSON.stringify(updatedTeachers));
        localStorage.setItem('smart-student-users', JSON.stringify(updatedUsers));
        localStorage.setItem('smart-student-teacher-assignments', JSON.stringify(updatedAssignments));
        
        // Establecer año activo
        localStorage.setItem('admin-last-bulk-year', String(targetYear));
        
        console.log('✅ Reparación completada:');
        console.log(`- Teachers reparados: ${teachersRepaired}`);
        console.log(`- Users reparados: ${usersRepaired}`);
        console.log(`- Assignments reparados: ${assignmentsRepaired}`);
        console.log(`- Año activo establecido: ${targetYear}`);
        
        // Disparar eventos para actualizar la UI
        try {
            window.dispatchEvent(new CustomEvent('usersUpdated', { detail: { action: 'repair-academic-year', year: targetYear } }));
            window.dispatchEvent(new CustomEvent('teacherAssignmentsChanged', { detail: { action: 'repair-academic-year', year: targetYear } }));
            console.log('📡 Eventos disparados para actualizar la UI');
        } catch (e) {
            console.warn('⚠️ No se pudieron disparar eventos:', e);
        }
        
        return {
            teachersRepaired,
            usersRepaired,
            assignmentsRepaired,
            targetYear
        };
        
    } catch (error) {
        console.error('❌ Error en repairMissingAcademicYears:', error);
        return null;
    }
}

// 3. Función para verificar la integridad de las asignaciones por año
function verifyAssignmentsByYear(year = 2024) {
    try {
        console.log(`\n🔍 VERIFICANDO asignaciones para el año: ${year}`);
        
        const teachers = JSON.parse(localStorage.getItem('smart-student-teachers') || '[]');
        const users = JSON.parse(localStorage.getItem('smart-student-users') || '[]');
        const teacherAssignments = JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]');
        const courses = JSON.parse(localStorage.getItem('smart-student-courses') || '[]');
        const sections = JSON.parse(localStorage.getItem('smart-student-sections') || '[]');
        
        // Filtrar por año
        const yearTeachers = teachers.filter(t => t.academicYear === year);
        const yearUsers = users.filter(u => u.role === 'teacher' && u.academicYear === year);
        const yearAssignments = teacherAssignments.filter(a => a.academicYear === year);
        const yearCourses = courses.filter(c => c.academicYear === year);
        const yearSections = sections.filter(s => s.academicYear === year);
        
        console.log(`📊 Datos para el año ${year}:`);
        console.log(`- Teachers: ${yearTeachers.length}`);
        console.log(`- Users (profesores): ${yearUsers.length}`);
        console.log(`- Assignments: ${yearAssignments.length}`);
        console.log(`- Courses: ${yearCourses.length}`);
        console.log(`- Sections: ${yearSections.length}`);
        
        // Verificar consistencia entre teachers y assignments
        const teacherIds = new Set([...yearTeachers.map(t => t.id), ...yearUsers.map(u => u.id)]);
        const assignmentTeacherIds = new Set(yearAssignments.map(a => a.teacherId));
        
        const teachersWithoutAssignments = [...teacherIds].filter(id => !assignmentTeacherIds.has(id));
        const assignmentsWithoutTeachers = yearAssignments.filter(a => !teacherIds.has(a.teacherId));
        
        console.log(`\n🔄 Consistencia de datos:`);
        console.log(`- Profesores sin asignaciones: ${teachersWithoutAssignments.length}`);
        console.log(`- Asignaciones sin profesor: ${assignmentsWithoutTeachers.length}`);
        
        if (teachersWithoutAssignments.length > 0) {
            console.log('👨‍🏫 Profesores sin asignaciones:', teachersWithoutAssignments);
        }
        
        if (assignmentsWithoutTeachers.length > 0) {
            console.log('📋 Asignaciones huérfanas:', assignmentsWithoutTeachers.slice(0, 3));
        }
        
        return {
            year,
            teachers: yearTeachers.length,
            users: yearUsers.length,
            assignments: yearAssignments.length,
            courses: yearCourses.length,
            sections: yearSections.length,
            inconsistencies: {
                teachersWithoutAssignments: teachersWithoutAssignments.length,
                assignmentsWithoutTeachers: assignmentsWithoutTeachers.length
            }
        };
        
    } catch (error) {
        console.error('❌ Error en verifyAssignmentsByYear:', error);
        return null;
    }
}

// 4. Función principal para ejecutar todas las verificaciones y reparaciones
function fixExcelUploadError() {
    console.log('🚀 INICIANDO solución para error de carga Excel...\n');
    
    // Paso 1: Debug inicial
    const debugResult = debugAcademicYear();
    
    // Paso 2: Reparar datos si es necesario
    if (debugResult && debugResult.dataWithoutYear.teachers > 0) {
        console.log('\n⚠️ Se detectaron datos sin año académico. Reparando...');
        repairMissingAcademicYears(2024);
    }
    
    // Paso 3: Verificar estado final
    setTimeout(() => {
        console.log('\n🔍 Estado final después de la reparación:');
        debugAcademicYear();
        verifyAssignmentsByYear(2024);
        
        console.log('\n✅ Proceso completado. Intenta cargar el Excel nuevamente.');
        console.log('💡 Si persiste el error, ejecuta: fixExcelUploadError() en la consola.');
    }, 1000);
}

// Exportar funciones para uso manual
window.debugExcelUpload = {
    debugAcademicYear,
    repairMissingAcademicYears,
    verifyAssignmentsByYear,
    fixExcelUploadError
};

// Ejecutar automáticamente
fixExcelUploadError();
