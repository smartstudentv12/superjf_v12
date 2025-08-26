// Script para crear profesores de ejemplo para el año 2024
function createSampleTeachers() {
  console.log("=== CREANDO PROFESORES DE EJEMPLO ===");
  
  const sampleTeachers = [
    {
      id: 'TCH-001',
      uniqueCode: 'TCH-001',
      username: 'profesor1',
      name: 'Profesor Juan Pérez',
      email: 'juan.perez@colegio.cl',
      rut: '12345678-9',
      role: 'teacher',
      isActive: true,
      academicYear: 2024,
      assignedSections: [],
      selectedSubjects: ['Matemáticas', 'Física'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: 'TCH-002',
      uniqueCode: 'TCH-002',
      username: 'profesor2',
      name: 'Profesora María García',
      email: 'maria.garcia@colegio.cl',
      rut: '23456789-0',
      role: 'teacher',
      isActive: true,
      academicYear: 2024,
      assignedSections: [],
      selectedSubjects: ['Lenguaje y Comunicación', 'Historia'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: 'TCH-003',
      uniqueCode: 'TCH-003',
      username: 'profesor3',
      name: 'Profesor Carlos López',
      email: 'carlos.lopez@colegio.cl',
      rut: '34567890-1',
      role: 'teacher',
      isActive: true,
      academicYear: 2024,
      assignedSections: [],
      selectedSubjects: ['Ciencias Naturales'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
  ];
  
  // Guardar en la clave 'teachers'
  localStorage.setItem('teachers', JSON.stringify(sampleTeachers));
  
  // También agregarlos a 'users' para que sean detectados por ambas fuentes
  const existingUsers = JSON.parse(localStorage.getItem('users') || '[]');
  const updatedUsers = [...existingUsers, ...sampleTeachers];
  localStorage.setItem('users', JSON.stringify(updatedUsers));
  
  console.log(`✅ Creados ${sampleTeachers.length} profesores de ejemplo para 2024`);
  console.log("Actualiza la página para ver los cambios");
  
  // Disparar eventos para actualizar las vistas
  window.dispatchEvent(new CustomEvent('usersUpdated'));
  window.dispatchEvent(new CustomEvent('teacherAssignmentsChanged'));
}

// Ejecutar solo si confirmas
console.log("Para crear profesores de ejemplo, ejecuta: createSampleTeachers()");
