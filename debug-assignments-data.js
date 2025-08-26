// Script de depuración para verificar los datos cargados por año
// Ejecutar en la consola del navegador

function debugAssignmentsData() {
  console.log("=== DEBUG: Verificando datos de asignaciones ===");
  
  // Verificar el año seleccionado
  const selectedYear = localStorage.getItem('admin-last-bulk-year');
  console.log("Año seleccionado:", selectedYear);
  
  // Verificar estudiantes
  const students = JSON.parse(localStorage.getItem('students') || '[]');
  console.log("\n--- ESTUDIANTES ---");
  console.log("Total estudiantes:", students.length);
  
  const studentsByYear = {};
  students.forEach(s => {
    const year = s.academicYear || 'sin año';
    if (!studentsByYear[year]) studentsByYear[year] = 0;
    studentsByYear[year]++;
  });
  console.log("Estudiantes por año:", studentsByYear);
  
  // Verificar usuarios (pueden tener estudiantes también)
  const users = JSON.parse(localStorage.getItem('users') || '[]');
  console.log("\n--- USUARIOS ---");
  console.log("Total usuarios:", users.length);
  
  const usersByRole = {};
  const usersByYear = {};
  users.forEach(u => {
    const role = u.role || 'sin rol';
    const year = u.academicYear || 'sin año';
    
    if (!usersByRole[role]) usersByRole[role] = 0;
    usersByRole[role]++;
    
    if (!usersByYear[year]) usersByYear[year] = 0;
    usersByYear[year]++;
  });
  console.log("Usuarios por rol:", usersByRole);
  console.log("Usuarios por año:", usersByYear);
  
  // Verificar profesores específicamente
  const teachers = JSON.parse(localStorage.getItem('teachers') || '[]');
  console.log("\n--- PROFESORES ---");
  console.log("Total profesores:", teachers.length);
  
  const teachersByYear = {};
  teachers.forEach(t => {
    const year = t.academicYear || 'sin año';
    if (!teachersByYear[year]) teachersByYear[year] = 0;
    teachersByYear[year]++;
  });
  console.log("Profesores por año:", teachersByYear);
  
  // Verificar cursos
  const courses = JSON.parse(localStorage.getItem('courses') || '[]');
  console.log("\n--- CURSOS ---");
  console.log("Total cursos:", courses.length);
  
  const coursesByYear = {};
  courses.forEach(c => {
    const year = c.academicYear || 'sin año';
    if (!coursesByYear[year]) coursesByYear[year] = 0;
    coursesByYear[year]++;
  });
  console.log("Cursos por año:", coursesByYear);
  
  // Verificar secciones
  const sections = JSON.parse(localStorage.getItem('sections') || '[]');
  console.log("\n--- SECCIONES ---");
  console.log("Total secciones:", sections.length);
  
  const sectionsByYear = {};
  sections.forEach(s => {
    const year = s.academicYear || 'sin año';
    if (!sectionsByYear[year]) sectionsByYear[year] = 0;
    sectionsByYear[year]++;
  });
  console.log("Secciones por año:", sectionsByYear);
  
  console.log("\n=== FIN DEBUG ===");
}

// Ejecutar
debugAssignmentsData();
