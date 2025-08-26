// Script para verificar dónde están los profesores
console.log("=== BÚSQUEDA COMPLETA DE PROFESORES ===");

// Verificar todas las claves de localStorage
const allKeys = [];
for (let i = 0; i < localStorage.length; i++) {
  allKeys.push(localStorage.key(i));
}
console.log("Todas las claves en localStorage:", allKeys);

// Verificar específicamente las fuentes de profesores
const teachers = JSON.parse(localStorage.getItem('teachers') || '[]');
console.log("teachers:", teachers.length, teachers.slice(0, 2));

const users = JSON.parse(localStorage.getItem('users') || '[]');
console.log("users total:", users.length);
const teacherUsers = users.filter(u => u.role === 'teacher');
console.log("users con role=teacher:", teacherUsers.length, teacherUsers.slice(0, 2));

// Verificar también 'students' por si hay algún error de clasificación
const students = JSON.parse(localStorage.getItem('students') || '[]');
console.log("students:", students.length, "primeros:", students.slice(0, 2));

// Verificar si hay alguna clave que contenga 'teacher' o 'profesor'
const teacherRelatedKeys = allKeys.filter(k => 
  k.toLowerCase().includes('teacher') || 
  k.toLowerCase().includes('profesor') ||
  k.toLowerCase().includes('user')
);
console.log("Claves relacionadas con profesores/usuarios:", teacherRelatedKeys);

// Mostrar contenido de cada clave relacionada
teacherRelatedKeys.forEach(key => {
  try {
    const data = localStorage.getItem(key);
    if (data) {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        console.log(`${key}:`, parsed.length, "elementos, primeros:", parsed.slice(0, 2));
      } else {
        console.log(`${key}:`, typeof parsed, parsed);
      }
    }
  } catch (e) {
    console.log(`${key}: (no JSON)`, localStorage.getItem(key));
  }
});

console.log("=== FIN BÚSQUEDA ===");
