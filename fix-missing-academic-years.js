// Script para corregir datos sin academicYear basándose en admin-last-bulk-year
// Ejecutar en la consola del navegador

function fixMissingAcademicYears() {
  console.log("=== CORRECCIÓN: Asignando academicYear faltante ===");
  
  const bulkYear = localStorage.getItem('admin-last-bulk-year');
  if (!bulkYear) {
    console.log("No se encontró admin-last-bulk-year. No se puede determinar el año.");
    return;
  }
  
  const year = parseInt(bulkYear, 10);
  console.log("Año de referencia:", year);
  
  let updated = false;
  
  // Corregir estudiantes
  const students = JSON.parse(localStorage.getItem('students') || '[]');
  const studentsUpdated = students.map(s => {
    if (!s.academicYear) {
      console.log(`Corrigiendo estudiante ${s.name || s.username}: asignando año ${year}`);
      s.academicYear = year;
      updated = true;
    }
    return s;
  });
  if (students.length !== studentsUpdated.length || updated) {
    localStorage.setItem('students', JSON.stringify(studentsUpdated));
    console.log(`Estudiantes actualizados: ${studentsUpdated.length}`);
  }
  
  // Corregir usuarios
  const users = JSON.parse(localStorage.getItem('users') || '[]');
  const usersUpdated = users.map(u => {
    if (!u.academicYear) {
      console.log(`Corrigiendo usuario ${u.name || u.username} (${u.role}): asignando año ${year}`);
      u.academicYear = year;
      updated = true;
    }
    return u;
  });
  if (users.length !== usersUpdated.length || updated) {
    localStorage.setItem('users', JSON.stringify(usersUpdated));
    console.log(`Usuarios actualizados: ${usersUpdated.length}`);
  }
  
  // Corregir profesores
  const teachers = JSON.parse(localStorage.getItem('teachers') || '[]');
  const teachersUpdated = teachers.map(t => {
    if (!t.academicYear) {
      console.log(`Corrigiendo profesor ${t.name || t.username}: asignando año ${year}`);
      t.academicYear = year;
      updated = true;
    }
    return t;
  });
  if (teachers.length !== teachersUpdated.length || updated) {
    localStorage.setItem('teachers', JSON.stringify(teachersUpdated));
    console.log(`Profesores actualizados: ${teachersUpdated.length}`);
  }
  
  // Corregir cursos
  const courses = JSON.parse(localStorage.getItem('courses') || '[]');
  const coursesUpdated = courses.map(c => {
    if (!c.academicYear) {
      console.log(`Corrigiendo curso ${c.name}: asignando año ${year}`);
      c.academicYear = year;
      updated = true;
    }
    return c;
  });
  if (courses.length !== coursesUpdated.length || updated) {
    localStorage.setItem('courses', JSON.stringify(coursesUpdated));
    console.log(`Cursos actualizados: ${coursesUpdated.length}`);
  }
  
  // Corregir secciones
  const sections = JSON.parse(localStorage.getItem('sections') || '[]');
  const sectionsUpdated = sections.map(s => {
    if (!s.academicYear) {
      console.log(`Corrigiendo sección ${s.name}: asignando año ${year}`);
      s.academicYear = year;
      updated = true;
    }
    return s;
  });
  if (sections.length !== sectionsUpdated.length || updated) {
    localStorage.setItem('sections', JSON.stringify(sectionsUpdated));
    console.log(`Secciones actualizadas: ${sectionsUpdated.length}`);
  }
  
  if (updated) {
    console.log("✅ Datos corregidos. Actualiza la página para ver los cambios.");
    // Disparar evento para que las vistas se actualicen
    window.dispatchEvent(new CustomEvent('usersUpdated'));
    window.dispatchEvent(new CustomEvent('coursesChanged'));
    window.dispatchEvent(new CustomEvent('sectionsChanged'));
  } else {
    console.log("✅ No se encontraron datos que corregir.");
  }
  
  console.log("=== FIN CORRECCIÓN ===");
}

// Ejecutar
fixMissingAcademicYears();
