"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { useLanguage } from "@/contexts/language-context";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Download, Pencil, Share2, Trash2, FileSpreadsheet, X, Check, Play, Loader2, FileText, Presentation, Palette, Brain, Sparkles, Clock, Eye, Plus, ChevronLeft, ChevronRight } from "lucide-react";

type SlideItem = {
  id: string;
  title: string;
  createdAt: number;
  courseId?: string;
  subjectId?: string;
  subjectName?: string;
  topic?: string;
  slideCount?: number;
  ownerId?: string;
  ownerUsername?: string;
  shared?: boolean;
  slides?: SlideData[];
  designTheme?: string;
};

type SlideData = {
  title: string;
  content: string[];
  // Metadatos visuales opcionales
  imageSearchQuery?: string;
  imageUrl?: string; // data URL o URL remota pre-resuelta
};

type DesignTheme = {
  name: string;
  description: string;
  primary: string;
  // UI (Tailwind) helpers
  bg: string;
  title: string;
  content: string;
  accent: string;
  gradient: string;
  // PPTX helpers (hex colors)
  bgHex?: string;
  titleHex?: string;
  contentHex?: string;
};

// Imagen temática por materia/tópico (URLs públicas). Se usan para ilustrar cada diapositiva.
// Nota: esta función devuelve una imagen estática aproximada por tema; úsala solo como último recurso.
const resolveIllustrationStaticUrl = (topic?: string, subjectName?: string, slideTitle?: string) => {
  const txt = `${topic || ''} ${subjectName || ''} ${slideTitle || ''}`.toLowerCase();
  // Ciencia / Naturaleza / Biología
  if (/(ecosistema|biolog|natur|ciencias?\s*natur|ecolog|medio\s*ambiente|ambiente)/.test(txt)) {
    return 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?q=80&w=1200&auto=format&fit=crop';
  }
  // Matemáticas
  if (/(mate|álgebra|algebra|geometr|aritm|cálculo|calculo|función|funcion|probabilidad|estat)/.test(txt)) {
    return 'https://images.unsplash.com/photo-1516321497487-e288fb19713f?q=80&w=1200&auto=format&fit=crop';
  }
  // Historia / Sociales
  if (/(historia|sociales|civiliz|revoluc|independenc|edad\s*media|antigua)/.test(txt)) {
    return 'https://images.unsplash.com/photo-1548585742-1df49e7532a6?q=80&w=1200&auto=format&fit=crop';
  }
  // Lenguaje / Literatura
  if (/(lengua|literat|comunicaci|lectura|escritura|idioma|gramática|gramatica)/.test(txt)) {
    return 'https://images.unsplash.com/photo-1519681393784-d120267933ba?q=80&w=1200&auto=format&fit=crop';
  }
  // Tecnología / Computación
  if (/(tecnolog|comput|program|informát|informat|robot|ia|inteligencia)/.test(txt)) {
    return 'https://images.unsplash.com/photo-1518779578993-ec3579fee39f?q=80&w=1200&auto=format&fit=crop';
  }
  // Geografía / Física de la tierra
  if (/(geograf|mapa|planeta|tierra|geolog|clima)/.test(txt)) {
    return 'https://images.unsplash.com/photo-1502920917128-1aa500764cbd?q=80&w=1200&auto=format&fit=crop';
  }
  // Predeterminado educativo
  return 'https://images.unsplash.com/photo-1509062522246-3755977927d7?q=80&w=1200&auto=format&fit=crop';
};

// Construye palabras clave para búsqueda de imágenes temáticas
const buildImageKeywords = (topic?: string, subjectName?: string, slideTitle?: string) => {
  const base = `${topic || ''} ${subjectName || ''} ${slideTitle || ''}`.trim();
  return encodeURIComponent(
    base || 'education learning classroom'
  );
};

// Para obtener imágenes distintas por diapositiva usando Unsplash Featured con una firma variable.
const resolveIllustrationUrlByIndex = (
  index: number,
  topic?: string,
  subjectName?: string,
  slideTitle?: string
) => {
  const q = buildImageKeywords(topic, subjectName, slideTitle);
  // Endpoint de Unsplash con firma (sig) para variar la imagen por índice
  return `https://source.unsplash.com/featured/800x600/?${q}&sig=${index}`;
};

// Fallback secundario pero manteniendo unicidad por índice (consulta más genérica)
const resolveSecondaryUrlByIndex = (
  index: number,
  topic?: string,
  subjectName?: string
) => {
  const q = buildImageKeywords(topic || 'education', subjectName || 'class', undefined);
  return `https://source.unsplash.com/featured/800x600/?${q},education,learning&sig=${index}`;
};

const BASE_KEY = "smart-student-slides";
const getKey = (username?: string | null) => (username ? `${BASE_KEY}_${String(username).toLowerCase()}` : BASE_KEY);

// Temas de diseño disponibles mejorados
const designThemes: Record<string, DesignTheme> = {
  professional: {
  name: 'Profesional',
  description: 'Diseño corporativo y elegante',
    primary: '#3b82f6',
    bg: 'bg-gradient-to-br from-slate-50 to-slate-100',
    title: 'text-slate-800',
    content: 'text-slate-600',
    accent: 'border-l-4 border-blue-500',
  gradient: 'from-blue-500 to-indigo-600',
  bgHex: '#F8FAFC',
  titleHex: '#1F2937',
  contentHex: '#374151'
  },
  modern: {
  name: 'Moderno',
  description: 'Estilo contemporáneo y vibrante',
    primary: '#8b5cf6',
    bg: 'bg-gradient-to-br from-indigo-50 to-purple-50',
    title: 'text-indigo-800',
    content: 'text-indigo-600',
    accent: 'border-l-4 border-indigo-500',
  gradient: 'from-indigo-500 to-purple-600',
  bgHex: '#F5F3FF',
  titleHex: '#3730A3',
  contentHex: '#4F46E5'
  },
  warm: {
  name: 'Cálido',
  description: 'Tonos acogedores y energéticos',
    primary: '#f97316',
    bg: 'bg-gradient-to-br from-orange-50 to-red-50',
    title: 'text-orange-800',
    content: 'text-orange-600',
    accent: 'border-l-4 border-orange-500',
  gradient: 'from-orange-500 to-red-500',
  bgHex: '#FFF7ED',
  titleHex: '#9A3412',
  contentHex: '#7C2D12'
  },
  nature: {
  name: 'Naturaleza',
  description: 'Inspirado en la naturaleza',
    primary: '#10b981',
    bg: 'bg-gradient-to-br from-green-50 to-emerald-50',
    title: 'text-green-800',
    content: 'text-green-600',
    accent: 'border-l-4 border-green-500',
  gradient: 'from-green-500 to-emerald-600',
  bgHex: '#ECFDF5',
  titleHex: '#065F46',
  contentHex: '#065F46'
  },
  elegant: {
  name: 'Elegante',
  description: 'Sofisticado y refinado',
    primary: '#a855f7',
    bg: 'bg-gradient-to-br from-purple-50 to-pink-50',
    title: 'text-purple-800',
    content: 'text-purple-600',
    accent: 'border-l-4 border-purple-500',
  gradient: 'from-purple-500 to-pink-500',
  bgHex: '#FAF5FF',
  titleHex: '#6B21A8',
  contentHex: '#6B21A8'
  }
};

export default function SlidesPage() {
  const { user } = useAuth();
  const { translate, language } = useLanguage();
  // Helper: traducción segura con fallback ES/EN si la clave no existe o retorna el propio key
  const tr = (key: string, esFallback: string, enFallback?: string) => {
    try {
      const v = translate(key);
      if (!v || v === key) return language === 'en' ? (enFallback || esFallback) : esFallback;
      return v;
    } catch {
      return language === 'en' ? (enFallback || esFallback) : esFallback;
    }
  };
  const [items, setItems] = useState<SlideItem[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [draft, setDraft] = useState<any>({ slideCount: 10, designTheme: 'professional' });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [assignedCourses, setAssignedCourses] = useState<any[]>([]);
  const [assignedSubjectsByCourse, setAssignedSubjectsByCourse] = useState<Record<string, Array<{ id: string; name: string }>>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [previewSlides, setPreviewSlides] = useState<SlideData[]>([]);
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [showPreview, setShowPreview] = useState(false);
  const [previewMeta, setPreviewMeta] = useState<{ topic?: string; subjectName?: string }>({});
  const [previewTheme, setPreviewTheme] = useState<string>('professional');
  const [pptxStepReveal] = useState(false);
  const [showDetailedReport, setShowDetailedReport] = useState(false);

  useEffect(() => {
    try {
      setCourses(JSON.parse(localStorage.getItem('smart-student-courses') || '[]'));
      setSubjects(JSON.parse(localStorage.getItem('smart-student-subjects') || '[]'));
    } catch {}
    try {
      const key = getKey(user?.username);
      const raw = localStorage.getItem(key);
      setItems(raw ? JSON.parse(raw) : []);
    } catch { setItems([]); }
    const onStorage = (e: StorageEvent) => {
      if (!e.key) return;
      const key = getKey(user?.username);
      if (e.key === key) setItems(JSON.parse(e.newValue || '[]'));
      if (
        e.key === 'smart-student-teacher-assignments' ||
        e.key === 'smart-student-courses' ||
        e.key === 'smart-student-sections' ||
        e.key === 'smart-student-subjects' ||
        e.key === 'smart-student-admin-courses' ||
        e.key === 'smart-student-admin-sections'
      ) {
        computeTeacherAssignments();
      }
    };
    // Calcular asignaciones reales del profesor
    computeTeacherAssignments();

    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [user?.username]);

  const computeTeacherAssignments = () => {
    try {
  if (!user || user.role !== 'teacher') { setAssignedCourses([]); setAssignedSubjectsByCourse({}); return; }
      const users = JSON.parse(localStorage.getItem('smart-student-users') || '[]');
      const fullUser = users.find((u: any) => u.username === user.username || u.id === user.id);
      const assignments = JSON.parse(localStorage.getItem('smart-student-teacher-assignments') || '[]');
      const sections = JSON.parse(localStorage.getItem('smart-student-sections') || '[]');
      const coursesAll = JSON.parse(localStorage.getItem('smart-student-courses') || '[]');

      const my = (assignments || []).filter((a: any) => a && (a.teacherId === fullUser?.id || a.teacherUsername === user.username));
      const courseIds = new Set<string>();
      const subsByCourse: Record<string, Array<{ id: string; name: string }>> = {};
      const subsCat = JSON.parse(localStorage.getItem('smart-student-subjects') || '[]');

      const getSubj = (sid?: any, sname?: any) => {
        const byId = subsCat.find((s: any) => String(s.id) === String(sid));
        if (byId) return { id: String(byId.id), name: String(byId.name || byId.id) };
        const byName = subsCat.find((s: any) => String(s.name) === String(sname));
        if (byName) return { id: String(byName.id || byName.name), name: String(byName.name || byName.id) };
        const n = String(sname || sid || '');
        return n ? { id: n, name: n } : undefined;
      };

      my.forEach((a: any) => {
        const sec = sections.find((s: any) => s.id === a.sectionId);
        const courseId = String(sec?.courseId || a.courseId || '');
        if (!courseId) return;
        courseIds.add(courseId);
        const subj = getSubj(a.subjectId, a.subjectName);
        if (!subj) return;
        if (!subsByCourse[courseId]) subsByCourse[courseId] = [];
        if (!subsByCourse[courseId].some(x => x.id === subj.id || x.name === subj.name)) subsByCourse[courseId].push(subj);
      });

      const ac = coursesAll.filter((c: any) => courseIds.has(String(c.id)));
      setAssignedCourses(ac);
      setAssignedSubjectsByCourse(subsByCourse);
    } catch (e) {
      console.error('[Slides] computeTeacherAssignments error', e);
      setAssignedCourses([]); setAssignedSubjectsByCourse({});
    }
  };

  const save = (list: SlideItem[]) => {
    const key = getKey(user?.username);
    setItems(list);
    localStorage.setItem(key, JSON.stringify(list));
    window.dispatchEvent(new StorageEvent('storage', { key, newValue: JSON.stringify(list) }));
  };

  const resolveSubjectName = (id?: string | null) => {
    try {
      const subj = subjects.find((s: any) => String(s.id) === String(id)) || subjects.find((s: any) => String(s.name) === String(id));
      return subj?.name || (id ? String(id) : '');
    } catch { return id ? String(id) : ''; }
  };

  const resolveCourseLabel = (courseId?: string | null) => {
    try {
      const course = courses.find((c: any) => String(c.id) === String(courseId));
      return course?.name || '';
    } catch { return ''; }
  };

  const formatDateTime = (ts?: number) => {
    if (!ts) return '-';
    const d = new Date(ts);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
  };

  const handleCreate = async () => {
    if (!user) { alert('Usuario no autenticado'); return; }
    if (!draft.courseId || !draft.subjectId || !(String(draft.topic||'').trim())) {
      alert(translate('slidesSelectAllBeforeCreate') || translate('testsSelectAllBeforeCreate') || 'Complete curso, asignatura y tema.');
      return;
    }

    setIsGenerating(true);
    setGenerationProgress(0);
    
    try {
      console.log('🎯 Starting slide generation with data:', {
        topic: draft.topic,
        subject: resolveSubjectName(draft.subjectId),
        slideCount: Number(draft.slideCount || 10),
        courseId: draft.courseId,
        subjectId: draft.subjectId
      });

      // Simular progreso durante la generación
      const progressInterval = setInterval(() => {
        setGenerationProgress(prev => {
          if (prev < 90) return prev + Math.random() * 15;
          return prev;
        });
      }, 500);

      // Llamar a la API para generar diapositivas con IA
    const response = await fetch('/api/generate-slides', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: draft.topic,
          subject: resolveSubjectName(draft.subjectId),
          slideCount: Number(draft.slideCount || 10),
      // Generar en el idioma activo (es/en)
      language: (language === 'en' ? 'en' : 'es')
        })
      });

      clearInterval(progressInterval);
      setGenerationProgress(100);

      console.log('📡 API response status:', response.status, response.statusText);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ API Error Response:', errorText);
        throw new Error(`Error ${response.status}: ${response.statusText} - ${errorText}`);
      }

  const result = await response.json();
      console.log('✅ API result received:', result);
      
      if (result.error) {
        console.error('❌ API returned error:', result);
        throw new Error(result.details || result.error);
      }

      const now = Date.now();
      const subjName = resolveSubjectName(draft.subjectId);
  const item: SlideItem = {
        id: `slide_${now}`,
        title: draft.topic || translate('slidesUntitled') || 'Presentación',
        createdAt: now,
        courseId: draft.courseId,
        subjectId: draft.subjectId,
        subjectName: subjName,
        topic: draft.topic,
        slideCount: Number(draft.slideCount || 10),
        ownerId: user.id,
        ownerUsername: user.username,
        shared: false,
        slides: (result.slides || []).map((s: SlideData, idx: number) => ({
          ...s,
          imageSearchQuery: s?.imageSearchQuery || `${draft.topic || ''} ${resolveSubjectName(draft.subjectId) || ''} ${s?.title || ''}`.trim() || undefined,
          // No persistimos imageUrl pesado; se resolverá en preview/export según índice
        })),
        designTheme: draft.designTheme || 'professional'
      };
      
      save([item, ...items]);
      setDraft({ slideCount: 10, designTheme: 'professional' });
      
      // Mostrar preview
    setPreviewSlides(result.slides || []);
      setCurrentSlideIndex(0);
      setShowPreview(true);
  setPreviewMeta({ topic: draft.topic, subjectName: subjName });
    setPreviewTheme(String(draft.designTheme || 'professional'));
      
    } catch (error) {
      console.error('Error generating slides:', error);
      alert(`Error al generar diapositivas: ${error instanceof Error ? error.message : 'Error desconocido'}`);
    } finally {
      setIsGenerating(false);
      setGenerationProgress(0);
    }
  };  const handleDelete = (id: string) => {
  if (!confirm(translate('slidesConfirmDelete') ?? '¿Eliminar presentación?')) return;
    save(items.filter(i => i.id !== id));
  };

  const handleShare = (it: SlideItem) => {
    try {
      const commKey = 'smart-student-communications';
      const all = JSON.parse(localStorage.getItem(commKey) || '[]');
      const entry = {
        id: `comm_${Date.now()}`,
        type: 'course',
        title: `${translate('slidesShareTitle') || 'Presentación compartida'}: ${it.topic || it.title}`,
        content: translate('slidesShareMessage') || 'El profesor ha compartido una presentación de clase.',
  targetCourse: it.courseId,
  targetSection: undefined,
  targetCourseName: (courses.find((c:any)=>String(c.id)===String(it.courseId))?.name)||'',
  targetSectionName: undefined,
        createdAt: Date.now(),
        readBy: [],
        attachment: { type: 'slide', slideId: it.id },
        sender: user?.id,
        senderName: user?.displayName || user?.username,
      };
      const next = [entry, ...all];
      localStorage.setItem(commKey, JSON.stringify(next));
      window.dispatchEvent(new StorageEvent('storage', { key: commKey, newValue: JSON.stringify(next) }));
      save(items.map(s => s.id === it.id ? { ...s, shared: true } : s));
      alert(translate('slidesSharedSuccess') || 'Presentación compartida con la sección');
    } catch (e) {
      console.error('[Slides] share error', e);
    }
  };

  const handleDownload = async (it: SlideItem, format: 'pptx' | 'pdf' = 'pptx') => {
    try {
      if (format === 'pptx') {
        const mod: any = await import('pptxgenjs');
        const PptxGen = mod.default || mod;
        const pptx = new PptxGen();
        pptx.company = 'Smart Student';
        pptx.author = user?.displayName || user?.username || 'Teacher';
        
        // Utilidad: descargar imagen y convertir a DataURL (para navegador)
        const cache = new Map<string, string>();
        const toDataUrl = async (url: string): Promise<string | null> => {
          try {
            if (cache.has(url)) return cache.get(url)!;
            const res = await fetch(url);
            if (!res.ok) return null;
            const blob = await res.blob();
            const dataUrl: string = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(String(reader.result || ''));
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });
            cache.set(url, dataUrl);
            return dataUrl;
          } catch {
            return null;
          }
        };
        // Helper que intenta múltiples URLs manteniendo unicidad por índice
        const getImageDataUrl = async (index: number, topic?: string, subjectName?: string, slideTitle?: string) => {
          // 1) Búsqueda específica por índice
          const primary = resolveIllustrationUrlByIndex(index, topic, subjectName, slideTitle);
          let dataUrl = await toDataUrl(primary);
          if (dataUrl) return dataUrl;
          // 2) Búsqueda secundaria genérica pero única
          const secondary = resolveSecondaryUrlByIndex(index, topic, subjectName);
          dataUrl = await toDataUrl(secondary);
          if (dataUrl) return dataUrl;
          // 3) Último recurso: imagen estática aproximada (no garantiza variedad)
          const staticUrl = resolveIllustrationStaticUrl(topic, subjectName, slideTitle);
          return await toDataUrl(staticUrl);
        };
        
  const title = it.topic || it.title;
        const theme = designThemes[it.designTheme || 'professional'];
        const titleColor = theme.titleHex || '1E40AF';
        const contentColor = theme.contentHex || '374151';
        const bgColor = theme.bgHex || 'FFFFFF';
        
        // Slide de título
        const slide0 = pptx.addSlide();
        slide0.background = { fill: bgColor } as any;
        slide0.addText(title, { 
          x: 0.5, y: 1.0, w: 9, h: 1,
          fontSize: 28, bold: true, color: titleColor 
        });
        slide0.addText(`${translate('slidesLabelSubject')}: ${it.subjectName || ''}`, { 
          x: 0.5, y: 2.0, w: 9, h: 0.5,
          fontSize: 18, color: contentColor 
        });
        slide0.addText(`${translate('slidesLabelCourse') || 'Curso'}: ${resolveCourseLabel(it.courseId)}`, { 
          x: 0.5, y: 2.6, w: 9, h: 0.5,
          fontSize: 16, color: contentColor 
        });
        slide0.addText(`${translate('slidesCreatedAt')}: ${formatDateTime(it.createdAt)}`, { 
          x: 0.5, y: 3.2, w: 9, h: 0.5,
          fontSize: 12, color: contentColor 
        });
        // Imagen decorativa del título (si disponible)
        try {
          const dataUrl = await getImageDataUrl(0, it.topic, it.subjectName, title);
          if (dataUrl) {
            slide0.addImage({ data: dataUrl as any, x: 6.8, y: 0.8, w: 3.0, h: 2.2 } as any);
          }
        } catch {}
        
        // Slides de contenido generado por IA
        if (it.slides && it.slides.length > 0) {
          for (let idx = 0; idx < it.slides.length; idx++) {
            const slide = it.slides[idx];
            const s = pptx.addSlide();
            s.background = { fill: bgColor } as any;
            s.addText(slide.title, { 
              x: 0.6, y: 0.5, w: 9, h: 1,
              fontSize: 26, bold: true, color: titleColor 
            });

            // Imagen temática a la derecha (distinta por índice)
            try {
              const dataUrl = await getImageDataUrl(idx + 1, it.topic, it.subjectName, slide.title);
              if (dataUrl) {
                try { s.addImage({ data: dataUrl as any, x: 6.8, y: 1.2, w: 2.8, h: 3.8 } as any); } catch {}
              }
            } catch {}
            
            // Viñetas: si se habilita "revelar por pasos", dividimos en bloques separados
            if (pptxStepReveal) {
              const startY = 1.5;
              const lineH = 0.6; // altura aproximada por línea
              slide.content.forEach((point, i) => {
                const y = startY + i * lineH;
                s.addText([{ text: point, options: { fontSize: 18, color: contentColor, bullet: { type: 'bullet' } as any } } ] as any, {
                  x: 0.6, y, w: 5.8, h: 0.5,
                  lineSpacing: 28
                } as any);
              });
            } else {
              const bulletPoints = slide.content.map(point => ({
                text: point,
                options: { fontSize: 18, color: contentColor, bullet: { type: 'bullet' } as any }
              }));
              s.addText(bulletPoints as any, {
                x: 0.6, y: 1.5, w: 5.8, h: 4.2,
                lineSpacing: 28
              } as any);
            }
          }
        } else {
          // Fallback si no hay slides generadas
          const count = Math.max(1, Number(it.slideCount || 10));
          for (let i = 0; i < count - 1; i++) {
            const s = pptx.addSlide();
            s.background = { fill: bgColor } as any;
            s.addText(`${title} — ${translate('slidesBulletKeyPoint')} ${i + 1}`, { 
              x: 0.6, y: 0.5, w: 9, h: 1,
              fontSize: 26, bold: true, color: titleColor 
            });
            try {
              const dataUrl = await getImageDataUrl(i + 1, it.topic, it.subjectName, `${title} ${i+1}`);
              if (dataUrl) s.addImage({ data: dataUrl as any, x: 6.8, y: 1.2, w: 2.8, h: 3.8 } as any);
            } catch {}
            s.addText([
              { text: `${translate('slidesBulletKeyPoint')} #${i + 1}`, options: { fontSize: 18, color: contentColor, bullet: { type: 'bullet' } as any }},
              { text: `${translate('slidesBulletExample')} ${i + 1}`, options: { fontSize: 18, color: contentColor, bullet: { type: 'bullet' } as any }},
              { text: `${translate('slidesBulletSummary')}`, options: { fontSize: 18, color: contentColor, bullet: { type: 'bullet' } as any }},
            ] as any, { x: 0.6, y: 1.5, w: 5.8, h: 4.2, lineSpacing: 28 } as any);
          }
        }
        
        const fileName = `${(title || 'presentacion').replace(/[^a-z0-9\-_]+/gi,'_')}.pptx`;
        await pptx.writeFile({ fileName });
        
      } else if (format === 'pdf') {
        // Ruta PDF deshabilitada en UI. Mantener por ahora para futuras necesidades.
        // Generar PDF usando jsPDF
        const { jsPDF } = await import('jspdf');
        const doc = new jsPDF();
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        
        const title = it.topic || it.title;
        
        // Página de título
        doc.setFontSize(24);
        doc.text(title, pageWidth / 2, 50, { align: 'center' });
        doc.setFontSize(16);
        doc.text(`${translate('slidesLabelSubject')}: ${it.subjectName || ''}`, pageWidth / 2, 80, { align: 'center' });
        doc.text(`${translate('slidesLabelCourse') || 'Curso'}: ${resolveCourseLabel(it.courseId)}`, pageWidth / 2, 100, { align: 'center' });
        doc.setFontSize(12);
        doc.text(`${translate('slidesCreatedAt')}: ${formatDateTime(it.createdAt)}`, pageWidth / 2, 120, { align: 'center' });
        // Imagen del título (única por índice 0)
        try {
          // Reutilizamos una versión simple de toDataUrl aquí
          const toDataUrl = async (url: string): Promise<string | null> => {
            try {
              const res = await fetch(url);
              if (!res.ok) return null;
              const blob = await res.blob();
              return await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(String(reader.result || ''));
                reader.onerror = reject;
                reader.readAsDataURL(blob);
              });
            } catch { return null; }
          };
          const primary = resolveIllustrationUrlByIndex(0, it.topic, it.subjectName, title);
          let dataUrl = await toDataUrl(primary);
          if (!dataUrl) {
            const secondary = resolveSecondaryUrlByIndex(0, it.topic, it.subjectName);
            dataUrl = await toDataUrl(secondary);
          }
          if (!dataUrl) {
            const fallback = resolveIllustrationStaticUrl(it.topic, it.subjectName, title);
            dataUrl = await toDataUrl(fallback);
          }
          if (dataUrl) {
            const imgW = pageWidth * 0.35;
            const imgH = imgW * 0.66;
            doc.addImage(dataUrl, 'JPEG', pageWidth - imgW - 20, 30, imgW, imgH);
          }
        } catch {}
        
        // Slides de contenido
        if (it.slides && it.slides.length > 0) {
          for (let index = 0; index < it.slides.length; index++) {
            const slide = it.slides[index];
            doc.addPage();
            doc.setFontSize(18);
            doc.text(slide.title, 20, 30);
            
            // Imagen temática única por índice
            try {
              const primary = resolveIllustrationUrlByIndex(index + 1, it.topic, it.subjectName, slide.title);
              let dataUrl = await (async () => {
                try { const res = await fetch(primary); if (!res.ok) return null; const blob = await res.blob(); return await new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onloadend = () => resolve(String(r.result || '')); r.onerror = reject; r.readAsDataURL(blob); }); } catch { return null; }
              })();
              if (!dataUrl) {
                const secondary = resolveSecondaryUrlByIndex(index + 1, it.topic, it.subjectName);
                dataUrl = await (async () => {
                  try { const res = await fetch(secondary); if (!res.ok) return null; const blob = await res.blob(); return await new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onloadend = () => resolve(String(r.result || '')); r.onerror = reject; r.readAsDataURL(blob); }); } catch { return null; }
                })();
              }
              if (!dataUrl) {
                const fallback = resolveIllustrationStaticUrl(it.topic, it.subjectName, slide.title);
                dataUrl = await (async () => {
                  try { const res = await fetch(fallback); if (!res.ok) return null; const blob = await res.blob(); return await new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onloadend = () => resolve(String(r.result || '')); r.onerror = reject; r.readAsDataURL(blob); }); } catch { return null; }
                })();
              }
              if (dataUrl) {
                const imgW = pageWidth * 0.35;
                const imgH = imgW * 0.66;
                doc.addImage(dataUrl, 'JPEG', pageWidth - imgW - 20, 40, imgW, imgH);
              }
            } catch {}
            
            doc.setFontSize(12);
            let yPosition = 60;
            slide.content.forEach((point, pointIndex) => {
              doc.text(`• ${point}`, 20, yPosition);
              yPosition += 20;
            });
          }
        } else {
          // Fallback si no hay slides generadas
          const count = Math.max(1, Number(it.slideCount || 10));
          for (let i = 0; i < count - 1; i++) {
            doc.addPage();
            doc.setFontSize(18);
            doc.text(`${title} — Punto ${i + 1}`, 20, 30);
            
            // Imagen temática única por índice
            try {
              const primary = resolveIllustrationUrlByIndex(i + 1, it.topic, it.subjectName, `${title} ${i+1}`);
              let dataUrl = await (async () => {
                try { const res = await fetch(primary); if (!res.ok) return null; const blob = await res.blob(); return await new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onloadend = () => resolve(String(r.result || '')); r.onerror = reject; r.readAsDataURL(blob); }); } catch { return null; }
              })();
              if (!dataUrl) {
                const secondary = resolveSecondaryUrlByIndex(i + 1, it.topic, it.subjectName);
                dataUrl = await (async () => {
                  try { const res = await fetch(secondary); if (!res.ok) return null; const blob = await res.blob(); return await new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onloadend = () => resolve(String(r.result || '')); r.onerror = reject; r.readAsDataURL(blob); }); } catch { return null; }
                })();
              }
              if (!dataUrl) {
                const fallback = resolveIllustrationStaticUrl(it.topic, it.subjectName, `${title} ${i+1}`);
                dataUrl = await (async () => {
                  try { const res = await fetch(fallback); if (!res.ok) return null; const blob = await res.blob(); return await new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onloadend = () => resolve(String(r.result || '')); r.onerror = reject; r.readAsDataURL(blob); }); } catch { return null; }
                })();
              }
              if (dataUrl) {
                const imgW = pageWidth * 0.35;
                const imgH = imgW * 0.66;
                doc.addImage(dataUrl, 'JPEG', pageWidth - imgW - 20, 40, imgW, imgH);
              }
            } catch {}
            
            doc.setFontSize(12);
            doc.text(`• Punto clave #${i + 1}`, 20, 60);
            doc.text(`• Ejemplo ${i + 1}`, 20, 80);
            doc.text(`• Resumen conceptual`, 20, 100);
          }
        }
        
        const fileName = `${(title || 'presentacion').replace(/[^a-z0-9\-_]+/gi,'_')}.pdf`;
        doc.save(fileName);
      }
      
    } catch (e) {
      console.error('[Slides] download error', e);
      alert(`No se pudo generar ${format.toUpperCase()}. Error: ${e instanceof Error ? e.message : 'Error desconocido'}`);
    }
  };

  // Generar informe detallado de las slides en formato DOCX
  const generateDetailedReport = async (slides: SlideData[], meta: { topic?: string; subjectName?: string }) => {
    try {
      // Mostrar modal de carga mientras se genera el informe
      setShowDetailedReport(true);

      // Importar la biblioteca para generar DOCX
      const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, BorderStyle, Table, TableRow, TableCell, WidthType } = await import('docx');
      
      const isEn = language === 'en';
      const locale = isEn ? 'en-US' : 'es-ES';
      const subject = meta.subjectName || (isEn ? 'Not specified' : 'No especificada');
      const slidesLen = slides.length;

      // Diccionario bilingüe para textos del informe
      const S = {
        docTitle: isEn ? `Detailed Report - ${meta.topic || 'Presentation'}` : `Informe Detallado - ${meta.topic || 'Presentación'}`,
        docDesc: isEn ? 'Automatically generated detailed pedagogical report' : 'Informe pedagógico detallado generado automáticamente',
        coverTitle: isEn ? 'DETAILED PEDAGOGICAL REPORT' : 'INFORME PEDAGÓGICO DETALLADO',
        subjectLabel: isEn ? 'Subject:' : 'Asignatura:',
        totalSlidesLabel: isEn ? 'Total Slides:' : 'Total de Diapositivas:',
        generationDateLabel: isEn ? 'Generation Date:' : 'Fecha de Generación:',
        execSummaryTitle: isEn ? 'EXECUTIVE SUMMARY' : 'RESUMEN EJECUTIVO',
        execSummaryText: (topic?: string, len?: number) => isEn
          ? `This presentation on "${topic}" is designed to provide a comprehensive understanding of the subject through ${len} pedagogically structured slides. Each slide addresses specific aspects of the content, building knowledge progressively and systematically.`
          : `Esta presentación sobre "${topic}" está diseñada para proporcionar una comprensión integral del tema a través de ${len} diapositivas estructuradas pedagógicamente. Cada diapositiva aborda aspectos específicos del contenido, construyendo conocimiento de manera progresiva y sistemática.`,
        objectivesTitle: isEn ? 'LEARNING OBJECTIVES' : 'OBJETIVOS DE APRENDIZAJE',
        objectivesLead: isEn
          ? 'By the end of this presentation, students will be able to:'
          : 'Al finalizar esta presentación, los estudiantes serán capaces de:',
        objectiveItem: (slideTitle: string) => isEn
          ? `Understand and explain concepts related to: ${slideTitle.toLowerCase()}`
          : `Comprender y explicar conceptos relacionados con: ${slideTitle.toLowerCase()}`,
        moreTopics: (n: number) => isEn
          ? `... and other ${n} additional topics covered in the presentation.`
          : `... y otros ${n} temas adicionales cubiertos en la presentación.`,
        analysisTitle: isEn ? 'DETAILED ANALYSIS PER SLIDE' : 'ANÁLISIS DETALLADO POR DIAPOSITIVA',
        slideHeadingPrefix: isEn ? 'Slide' : 'Diapositiva',
        contextHeading: isEn ? '📋 Context and Theoretical Foundations:' : '📋 Contexto y Fundamentación Teórica:',
        contextParagraph: (slideTitle: string, i: number, total: number, topic?: string, subjectName?: string) => {
          if (isEn) {
            if (i === 0) return `This introductory slide "${slideTitle}" establishes the fundamental conceptual bases that will support the subsequent development of the content. Its function is to contextualize learning within the curricular framework of ${subjectName || 'the subject'}.`;
            if (i === total - 1) return `This closing slide "${slideTitle}" aims to consolidate and synthesize all the concepts developed previously, facilitating the construction of an integral and coherent understanding of ${topic}.`;
            return `This slide specifically develops aspects related to "${slideTitle}", deepening theoretical and practical elements that broaden the understanding of the central topic. It connects directly with prior knowledge established in previous slides.`;
          } else {
            if (i === 0) return `Esta diapositiva introduce el tema principal "${slideTitle}" estableciendo las bases conceptuales fundamentales que servirán como cimiento para el desarrollo posterior del contenido. Su función es contextualizar el aprendizaje dentro del marco curricular de ${subjectName || 'la asignatura'}.`;
            if (i === total - 1) return `Esta diapositiva de cierre "${slideTitle}" tiene como propósito consolidar y sintetizar todos los conceptos desarrollados previamente, facilitando la construcción de un conocimiento integral y coherente sobre ${topic}.`;
            return `Esta diapositiva desarrolla específicamente aspectos relacionados con "${slideTitle}", profundizando en elementos teóricos y prácticos que amplían la comprensión del tema central. Se conecta directamente con los conocimientos previos establecidos en las diapositivas anteriores.`;
          }
        },
        perPointHeading: isEn ? '📝 Detailed Analysis of Each Point:' : '📝 Análisis Detallado de Cada Punto:',
        pointPrefix: isEn ? 'Point' : 'Punto',
        explanationHeading: isEn ? '🔍 Explanation and Rationale:' : '🔍 Explicación y Fundamentos:',
        explanationParagraph: (slideTitle: string, point: string, subjectName?: string) => isEn
          ? `This point addresses a fundamental aspect of the topic "${slideTitle}". ${point} represents a key concept that must be deeply understood to achieve effective content assimilation. Its importance lies in its direct connection to the learning objectives established for ${subjectName || 'the subject'}.`
          : `Este punto aborda un aspecto fundamental del tema "${slideTitle}". ${point} representa un concepto clave que debe ser comprendido en profundidad para lograr una asimilación efectiva del contenido. La importancia de este elemento radica en su conexión directa con los objetivos de aprendizaje establecidos para ${subjectName || 'la materia'}.`,
        baseHeading: isEn ? '📚 Theoretical and Curricular Basis:' : '📚 Base Teórica y Curricular:',
        baseParagraph: (pointIdx: number, i: number, total: number) => {
          const stage = pointIdx === 0 ? (isEn ? 'basic principles and essential definitions of the topic' : 'los principios básicos y definiciones esenciales del tema')
            : pointIdx === 1 ? (isEn ? 'the development of intermediate analysis and comprehension skills' : 'el desarrollo de habilidades de análisis y comprensión intermedia')
            : pointIdx === 2 ? (isEn ? 'practical application and synthesis of knowledge' : 'la aplicación práctica y síntesis de conocimientos')
            : (isEn ? 'the integration and evaluation of complex concepts' : 'la integración y evaluación de conceptos complejos');
          const purpose = i < total / 3 ? (isEn ? 'establish solid knowledge foundations' : 'establecer bases sólidas de conocimiento')
            : i < (total * 2) / 3 ? (isEn ? 'develop specific and applicable competencies' : 'desarrollar competencias específicas y aplicables')
            : (isEn ? 'consolidate learning and foster critical thinking' : 'consolidar aprendizajes y fomentar el pensamiento crítico');
          return isEn
            ? `From a pedagogical standpoint, this concept is grounded in ${stage}. Its inclusion in the curriculum responds to the need to ${purpose}.`
            : `Desde el punto de vista pedagógico, este concepto se fundamenta en ${stage}. Su inclusión en el currículo responde a la necesidad de ${purpose}.`;
        },
        specificObjectivesHeading: isEn ? '🎯 Specific Learning Objectives:' : '🎯 Objetivos Específicos de Aprendizaje:',
        specificObjectivesParagraph: (pointIdx: number, i: number, total: number) => {
          const c1 = pointIdx < 2 ? (isEn ? 'identify and define fundamental concepts' : 'identificar y definir conceptos fundamentales') : (isEn ? 'analyze and evaluate complex information' : 'analizar y evaluar información compleja');
          const c2 = pointIdx === 0 ? (isEn ? 'establish basic relationships between concepts' : 'establecer relaciones básicas entre conceptos')
            : pointIdx === 1 ? (isEn ? 'apply knowledge in specific contexts' : 'aplicar conocimientos en contextos específicos')
            : (isEn ? 'synthesize information and generate well-founded conclusions' : 'sintetizar información y generar conclusiones fundamentadas');
          const c3 = i < total / 2 ? (isEn ? 'build a solid foundation for subsequent learning' : 'construir una base sólida para aprendizajes posteriores') : (isEn ? 'integrate prior knowledge with new specialized information' : 'integrar conocimientos previos con nueva información especializada');
          return isEn
            ? `By studying this point, the student will develop the ability to: (1) ${c1}, (2) ${c2}, and (3) ${c3}.`
            : `Al estudiar este punto, el estudiante desarrollará la capacidad de: (1) ${c1}, (2) ${c2}, y (3) ${c3}.`;
        },
        strategiesHeading: isEn ? '💡 Recommended Teaching Strategies:' : '💡 Estrategias de Enseñanza Recomendadas:',
        strategiesParagraph: (pointIdx: number, i: number, total: number) => {
          const strat = pointIdx === 0 ? (isEn ? 'use concrete and familiar examples that facilitate initial understanding, followed by guided exploration activities' : 'utilizar ejemplos concretos y familiares que faciliten la comprensión inicial, seguidos de actividades de exploración guiada')
            : pointIdx === 1 ? (isEn ? 'implement practical exercises that allow direct application of the concept, fostering active participation' : 'implementar ejercicios prácticos que permitan la aplicación directa del concepto, fomentando la participación activa')
            : pointIdx === 2 ? (isEn ? 'promote debates and discussions that stimulate critical thinking and well-founded argumentation' : 'promover debates y discusiones que estimulen el pensamiento crítico y la argumentación fundamentada')
            : (isEn ? 'develop integrative projects that consolidate multiple aspects of learning' : 'desarrollar proyectos integradores que consoliden múltiples aspectos del aprendizaje');
          const note = i < total / 3 ? (isEn ? 'verify understanding before moving to the next level' : 'verificar la comprensión antes de avanzar al siguiente nivel') : (isEn ? 'connect this knowledge with students’ prior experiences' : 'conectar este conocimiento con experiencias previas del estudiante');
          return isEn
            ? `For effective teaching of this concept, it is recommended to ${strat}. It is essential to ${note}.`
            : `Para la enseñanza efectiva de este concepto se recomienda: ${strat}. Es fundamental ${note}.`;
        },
        connectionsHeading: isEn ? '🔗 Interdisciplinary Connections:' : '🔗 Conexiones Interdisciplinarias:',
        connectionsParagraph: (subjectName?: string) => {
          const sub = (subjectName || '').toLowerCase();
          const areas = sub.includes('ciencias') ? (isEn ? 'mathematics, technology, and environmental studies' : 'matemáticas, tecnología y estudios ambientales')
            : (sub.includes('matemát') || sub.includes('matemat')) ? (isEn ? 'natural sciences, technology, and logical thinking' : 'ciencias naturales, tecnología y pensamiento lógico')
            : (sub.includes('historia') || sub.includes('social')) ? (isEn ? 'geography, civics, and literature' : 'geografía, educación cívica y literatura')
            : (sub.includes('lengua') || sub.includes('idioma') || sub.includes('literat')) ? (isEn ? 'literature, history, and communication' : 'literatura, historia y comunicación')
            : (isEn ? 'multiple disciplines across the school curriculum' : 'múltiples disciplinas del currículo escolar');
          return isEn
            ? `This concept is significantly related to other areas of knowledge, particularly ${areas}. This interconnection enables students to develop an integral vision of knowledge and understand the cross-disciplinary applicability of the concepts learned.`
            : `Este concepto se relaciona de manera significativa con otras áreas del conocimiento, particularmente con ${areas}. Esta interconexión permite al estudiante desarrollar una visión integral del conocimiento y comprender la aplicabilidad transversal de los conceptos aprendidos.`;
        },
        assessmentHeading: isEn ? '⚡ Assessment and Feedback:' : '⚡ Evaluación y Retroalimentación:',
        assessmentParagraph: (i: number, total: number) => isEn
          ? `To assess understanding of this slide, it is recommended to implement: (1) immediate verification questions for each point presented, (2) practical application activities that demonstrate knowledge transfer, (3) connection exercises that relate new concepts to prior learning, and (4) ${i === total - 1 ? 'a comprehensive assessment that synthesizes all concepts developed throughout the presentation' : 'preparation for the concepts to be developed in subsequent slides'}.`
          : `Para evaluar la comprensión de esta diapositiva se sugiere implementar: (1) Preguntas de verificación inmediata para cada punto presentado, (2) Actividades de aplicación práctica que demuestren la transferencia del conocimiento, (3) Ejercicios de conexión que relacionen los nuevos conceptos con aprendizajes previos, y (4) ${i === total - 1 ? 'Una evaluación integral que sintetice todos los conceptos desarrollados a lo largo de la presentación' : 'Preparación para los conceptos que se desarrollarán en las siguientes diapositivas'}.`,
        conclusionsTitle: isEn ? 'CONCLUSIONS AND RECOMMENDATIONS' : 'CONCLUSIONES Y RECOMENDACIONES',
        conclusionParagraph: (topic?: string, len?: number, subjectName?: string) => isEn
          ? `This presentation on "${topic}" offers a solid pedagogical structure that enables the progressive development of knowledge. The sequence of ${len} slides is designed to maximize understanding and retention of key concepts in ${subjectName || 'the corresponding subject'}.`
          : `Esta presentación sobre "${topic}" ofrece una estructura pedagógica sólida que permite el desarrollo progresivo del conocimiento. La secuencia de ${len} diapositivas está diseñada para maximizar la comprensión y retención de conceptos clave en ${subjectName || 'la asignatura correspondiente'}.`,
        implementationNote: isEn
          ? 'Successful implementation of this presentation will depend on adapting the content to the specific classroom context and the particular needs of students.'
          : 'La implementación exitosa de esta presentación dependerá de la adaptación del contenido al contexto específico del aula y las necesidades particulares de los estudiantes.'
      } as const;

      // Crear documento con estilo profesional
      const doc = new Document({
        creator: user?.displayName || user?.username || 'Smart Student',
        title: S.docTitle,
        description: S.docDesc,
        styles: {
          default: {
            heading1: {
              run: {
                size: 32,
                bold: true,
                color: "2E86AB",
              },
              paragraph: {
                spacing: { after: 300, before: 200 },
              },
            },
            heading2: {
              run: {
                size: 26,
                bold: true,
                color: "A23B72",
              },
              paragraph: {
                spacing: { after: 200, before: 200 },
              },
            },
            heading3: {
              run: {
                size: 22,
                bold: true,
                color: "F18F01",
              },
              paragraph: {
                spacing: { after: 150, before: 150 },
              },
            },
          },
        },
        sections: [
          {
            children: [
              // Portada elegante
              new Paragraph({
                children: [
                  new TextRun({
                    text: S.coverTitle,
                    bold: true,
                    size: 36,
                    color: "2E86AB",
                  }),
                ],
                alignment: AlignmentType.CENTER,
                spacing: { after: 400 },
              }),
              
              new Paragraph({
                children: [
                  new TextRun({
                    text: meta.topic || 'Presentación Educativa',
                    bold: true,
                    size: 28,
                    color: "A23B72",
                  }),
                ],
                alignment: AlignmentType.CENTER,
                spacing: { after: 300 },
              }),

              // Información general en tabla elegante
              new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                borders: {
                  top: { style: BorderStyle.SINGLE, size: 2, color: "2E86AB" },
                  bottom: { style: BorderStyle.SINGLE, size: 2, color: "2E86AB" },
                  left: { style: BorderStyle.SINGLE, size: 2, color: "2E86AB" },
                  right: { style: BorderStyle.SINGLE, size: 2, color: "2E86AB" },
                },
                rows: [
                  new TableRow({
                    children: [
                      new TableCell({
                        children: [new Paragraph({ children: [new TextRun({ text: S.subjectLabel, bold: true, color: "2E86AB" })] })],
                        shading: { fill: "E8F4F8" },
                      }),
                      new TableCell({
                        children: [new Paragraph({ children: [new TextRun({ text: subject })] })],
                      }),
                    ],
                  }),
                  new TableRow({
                    children: [
                      new TableCell({
                        children: [new Paragraph({ children: [new TextRun({ text: S.totalSlidesLabel, bold: true, color: "2E86AB" })] })],
                        shading: { fill: "E8F4F8" },
                      }),
                      new TableCell({
                        children: [new Paragraph({ children: [new TextRun({ text: slides.length.toString() })] })],
                      }),
                    ],
                  }),
                  new TableRow({
                    children: [
                      new TableCell({
                        children: [new Paragraph({ children: [new TextRun({ text: S.generationDateLabel, bold: true, color: "2E86AB" })] })],
                        shading: { fill: "E8F4F8" },
                      }),
                      new TableCell({
                        children: [new Paragraph({ children: [new TextRun({ text: new Date().toLocaleString(locale, { 
                          year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' 
                        }) })] })],
                      }),
                    ],
                  }),
                ],
              }),

              new Paragraph({ text: "", spacing: { after: 400 } }),

              // Resumen Ejecutivo
              new Paragraph({
        children: [new TextRun({ text: S.execSummaryTitle, bold: true, size: 24, color: "2E86AB" })],
                heading: HeadingLevel.HEADING_1,
                spacing: { after: 200 },
              }),

              new Paragraph({
                children: [
                  new TextRun({
          text: S.execSummaryText(meta.topic, slidesLen),
                    size: 22,
                  }),
                ],
                spacing: { after: 300 },
                alignment: AlignmentType.JUSTIFIED,
              }),

              // Objetivos de Aprendizaje
              new Paragraph({
                children: [new TextRun({ text: S.objectivesTitle, bold: true, size: 24, color: "A23B72" })],
                heading: HeadingLevel.HEADING_1,
                spacing: { after: 200 },
              }),

              new Paragraph({
                children: [new TextRun({ text: S.objectivesLead, bold: true, size: 20 })],
                spacing: { after: 150 },
              }),

              // Lista de objetivos
              ...slides.slice(0, 5).map((slide, idx) => 
                new Paragraph({
                  children: [
                    new TextRun({ text: `${idx + 1}. `, bold: true, color: "F18F01" }),
                    new TextRun({ text: S.objectiveItem(slide.title), size: 20 }),
                  ],
                  spacing: { after: 100 },
                })
              ),

              ...(slides.length > 5 ? [
                new Paragraph({
                  children: [new TextRun({ text: S.moreTopics(slides.length - 5), italics: true, size: 18 })],
                  spacing: { after: 300 },
                })
              ] : []),

              // Análisis por diapositiva
              new Paragraph({
                children: [new TextRun({ text: S.analysisTitle, bold: true, size: 24, color: "2E86AB" })],
                heading: HeadingLevel.HEADING_1,
                spacing: { after: 200 },
              }),

              // Análisis individual de cada slide con explicación detallada de cada punto
              ...slides.flatMap((slide, i) => [
                new Paragraph({
                  children: [
                    new TextRun({ text: `${S.slideHeadingPrefix} ${i + 1}: `, bold: true, size: 22, color: "2E86AB" }),
                    new TextRun({ text: slide.title, bold: true, size: 22, color: "F18F01" }),
                  ],
                  heading: HeadingLevel.HEADING_2,
                  spacing: { after: 150, before: 200 },
                }),

                new Paragraph({
                  children: [new TextRun({ text: S.contextHeading, bold: true, size: 18, color: "2E86AB" })],
                  spacing: { after: 100 },
                }),

                new Paragraph({
                  children: [new TextRun({
                    text: S.contextParagraph(slide.title, i, slides.length, meta.topic, meta.subjectName),
                    size: 20,
                  })],
                  spacing: { after: 150 },
                  alignment: AlignmentType.JUSTIFIED,
                }),

                new Paragraph({
                  children: [new TextRun({ text: S.perPointHeading, bold: true, size: 18, color: "A23B72" })],
                  spacing: { after: 100 },
                }),

                // Análisis punto por punto con explicación detallada
                ...slide.content.flatMap((point, pointIdx) => [
                  new Paragraph({
                    children: [
                      new TextRun({ text: `${S.pointPrefix} ${pointIdx + 1}: `, bold: true, color: "F18F01", size: 18 }),
                      new TextRun({ text: point, bold: true, size: 18 }),
                    ],
                    spacing: { after: 80, before: 100 },
                  }),

                  new Paragraph({
                    children: [new TextRun({ text: S.explanationHeading, bold: true, color: "2E86AB", size: 16 })],
                    spacing: { after: 50 },
                  }),

                  new Paragraph({
                    children: [new TextRun({
                      text: S.explanationParagraph(slide.title, point, meta.subjectName),
                      size: 16,
                    })],
                    spacing: { after: 80 },
                    alignment: AlignmentType.JUSTIFIED,
                  }),

                  new Paragraph({
                    children: [new TextRun({ text: S.baseHeading, bold: true, color: "A23B72", size: 16 })],
                    spacing: { after: 50 },
                  }),

                  new Paragraph({
                    children: [new TextRun({
                      text: S.baseParagraph(pointIdx, i, slides.length),
                      size: 16,
                    })],
                    spacing: { after: 80 },
                    alignment: AlignmentType.JUSTIFIED,
                  }),

                  new Paragraph({
                    children: [new TextRun({ text: S.specificObjectivesHeading, bold: true, color: "F18F01", size: 16 })],
                    spacing: { after: 50 },
                  }),

                  new Paragraph({
                    children: [new TextRun({
                      text: S.specificObjectivesParagraph(pointIdx, i, slides.length),
                      size: 16,
                    })],
                    spacing: { after: 80 },
                    alignment: AlignmentType.JUSTIFIED,
                  }),

                  new Paragraph({
                    children: [new TextRun({ text: S.strategiesHeading, bold: true, color: "2E86AB", size: 16 })],
                    spacing: { after: 50 },
                  }),

                  new Paragraph({
                    children: [new TextRun({
                      text: S.strategiesParagraph(pointIdx, i, slides.length),
                      size: 16,
                    })],
                    spacing: { after: 80 },
                    alignment: AlignmentType.JUSTIFIED,
                  }),

                  new Paragraph({
                    children: [new TextRun({ text: S.connectionsHeading, bold: true, color: "A23B72", size: 16 })],
                    spacing: { after: 50 },
                  }),

                  new Paragraph({
                    children: [new TextRun({
                      text: S.connectionsParagraph(meta.subjectName),
                      size: 16,
                    })],
                    spacing: { after: 120 },
                    alignment: AlignmentType.JUSTIFIED,
                  }),
                ]),

                new Paragraph({
                  children: [new TextRun({ text: S.assessmentHeading, bold: true, size: 18, color: "2E86AB" })],
                  spacing: { after: 100, before: 150 },
                }),

                new Paragraph({
                  children: [new TextRun({
                    text: S.assessmentParagraph(i, slides.length),
                    size: 18,
                  })],
                  spacing: { after: 200 },
                  alignment: AlignmentType.JUSTIFIED,
                }),

                new Paragraph({ text: "─────────────────────────────────────────────", spacing: { after: 200 }, alignment: AlignmentType.CENTER }),
              ]),

              // Conclusiones
              new Paragraph({
        children: [new TextRun({ text: S.conclusionsTitle, bold: true, size: 24, color: "2E86AB" })],
                heading: HeadingLevel.HEADING_1,
                spacing: { after: 200, before: 300 },
              }),

              new Paragraph({
                children: [
                  new TextRun({
          text: S.conclusionParagraph(meta.topic, slidesLen, meta.subjectName),
                    size: 20,
                  }),
                ],
                spacing: { after: 200 },
                alignment: AlignmentType.JUSTIFIED,
              }),

              new Paragraph({
                children: [
                  new TextRun({
          text: S.implementationNote,
                    size: 20,
                    italics: true,
                  }),
                ],
                alignment: AlignmentType.JUSTIFIED,
              }),
            ],
          },
        ],
      });

      // Generar y descargar el archivo DOCX
  const buffer = await Packer.toBuffer(doc);
      const blob = new Blob([new Uint8Array(buffer)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
  const filename = `${isEn ? 'Detailed_Report' : 'Informe_Detallado'}_${meta.topic?.replace(/[^a-z0-9\-_]+/gi, '_') || (isEn ? 'Presentation' : 'Presentacion')}.docx`;
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      // Cerrar el modal después de un breve delay
      setTimeout(() => setShowDetailedReport(false), 1000);

    } catch (error) {
      console.error('Error generating detailed DOCX report:', error);
      alert('Error al generar el informe en DOCX. Asegúrese de que la biblioteca esté disponible.');
      setShowDetailedReport(false);
    }
  };

  const sorted = useMemo(() => {
    if (!user) return [] as SlideItem[];
    const list = items.filter(i => (i.ownerId === user.id) || (i.ownerUsername === user.username));
    return [...list].sort((a,b)=> b.createdAt - a.createdAt);
  }, [items, user]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
      {/* Hero Header */}
      <div className="relative overflow-hidden bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 text-white">
        <div className="absolute inset-0 bg-black/20"></div>
        <div className="relative px-6 py-12">
          <div className="flex items-center justify-center mb-4">
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-r from-yellow-400 to-orange-500 rounded-full blur-lg opacity-70 animate-pulse"></div>
              <div className="relative bg-white/20 backdrop-blur-sm rounded-full p-4">
                <Presentation className="w-12 h-12 text-white" />
              </div>
            </div>
          </div>
          <h1 className="text-4xl font-bold text-center mb-2 bg-gradient-to-r from-white to-blue-100 bg-clip-text text-transparent">
            {translate('slidesPageTitle') || 'Presentaciones Inteligentes'}
          </h1>
          <p className="text-xl text-center text-blue-100 max-w-2xl mx-auto">
            {translate('slidesPageSub') || 'Crea presentaciones profesionales con IA en segundos. Elige tu tema, diseño y ¡listo!'}
          </p>
          <div className="flex justify-center mt-6">
            <div className="flex items-center gap-4 text-sm text-blue-200">
              <div className="flex items-center gap-1">
                <Brain className="w-4 h-4" />
                <span>{translate('slidesFeatureAI') || 'Generación con IA'}</span>
              </div>
              <div className="flex items-center gap-1">
                <Download className="w-4 h-4" />
                <span>{translate('slidesFeatureDownloadPptx') || 'Descarga PPTX'}</span>
              </div>
              <div className="flex items-center gap-1">
                <Palette className="w-4 h-4" />
                <span>{translate('slidesFeatureDesign') || 'Múltiples diseños'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="px-6 py-8 space-y-8 max-w-7xl mx-auto">
        
        {/* Tarjeta de creación nueva */}
        <Card className="overflow-hidden border-0 shadow-xl bg-gradient-to-r from-white to-blue-50 dark:from-slate-800 dark:to-slate-700">
          <div className="p-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 text-white">
                  <Plus className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                    {translate('slidesNewSlideLabel') || 'Nueva Presentación'}
                  </h2>
                  <p className="text-gray-600 dark:text-gray-300">
                    {translate('slidesNewSlideSub') || 'Crea diapositivas profesionales con inteligencia artificial'}
                  </p>
                </div>
              </div>
              <Sparkles className="w-8 h-8 text-yellow-500 animate-pulse" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Selección de Curso */}
              <div className="space-y-3">
                <label className="text-sm font-medium flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                  {translate('slidesCourseLabel') || 'Curso'}
                </label>
                <div className="flex flex-wrap gap-2">
                  {(assignedCourses.length > 0 ? assignedCourses : courses).map((c:any) => {
                    const active = String(draft.courseId||'') === String(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setDraft((d:any)=> ({ ...d, courseId: c.id, subjectId: '' }))}
                        className={`px-4 py-2 rounded-xl border-2 text-sm font-medium transition-all transform hover:scale-105 ${
                          active 
                            ? 'bg-gradient-to-r from-lime-100 to-green-100 text-lime-800 border-lime-300 shadow-lg' 
                            : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selección de Asignatura */}
              {!!draft.courseId && (
                <div className="space-y-3">
                  <label className="text-sm font-medium flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                    {translate('slidesSubjectLabel') || 'Asignatura'}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(() => {
                      const list = assignedSubjectsByCourse[draft.courseId] || [];
                      const unique: Array<{ id: string; name: string }> = [];
                      const seen = new Set<string>();
                      list.forEach(s => { const k = s.id || s.name; if (k && !seen.has(k)) { seen.add(k); unique.push(s); } });
                      return unique.map((s:any) => {
                        const sid = String(s.id || s.name);
                        const active = String(draft.subjectId||'') === sid;
                        return (
                          <button
                            key={sid}
                            type="button"
                            onClick={() => setDraft((d:any)=> ({ ...d, subjectId: sid }))}
                            className={`px-4 py-2 rounded-xl border-2 text-sm font-medium transition-all transform hover:scale-105 ${
                              active 
                                ? 'bg-gradient-to-r from-purple-100 to-indigo-100 text-purple-800 border-purple-300 shadow-lg' 
                                : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-200 hover:border-gray-300'
                            }`}
                          >
                            {s.name || s.id}
                          </button>
                        );
                      });
                    })()}
                  </div>
                </div>
              )}
            </div>

            {/* Tema de la presentación */}
            <div className="space-y-3 mt-3">
              <label className="text-sm font-medium flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-orange-500"></div>
                {translate('slidesTopicLabel') || 'Tema'}
              </label>
              <input 
                className="w-full border-2 rounded-lg px-4 py-3 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all" 
                value={draft.topic || ''} 
                onChange={e=> setDraft((d:any)=> ({...d, topic: e.target.value }))} 
                placeholder={translate('slidesTopicPlaceholder') || 'Ej: Ecosistemas, Historia de México, Álgebra...'} 
              />
            </div>
            
            {/* Selección de Tema de Diseño */}
            <div className="space-y-3 mt-4">
              <label className="text-sm font-medium flex items-center gap-2">
                <Palette className="w-4 h-4 text-pink-500" />
                {translate('slidesDesignLabel') || 'Diseño / Tema Visual'}
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {Object.entries(designThemes).map(([key, theme]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDraft((d:any) => ({ ...d, designTheme: key }))}
                  className={`p-3 rounded-xl border-2 text-left transition-all transform hover:scale-105 ${
                    draft.designTheme === key 
                      ? 'border-blue-500 bg-gradient-to-r from-blue-50 to-indigo-50 shadow-lg dark:from-zinc-800 dark:to-zinc-800 dark:text-zinc-100' 
                      : 'border-gray-200 hover:border-gray-300 hover:shadow-md dark:border-zinc-700 dark:hover:border-zinc-600'
                  }`}
                  style={{ borderColor: draft.designTheme === key ? theme.primary : undefined }}
                >
                  <div className="flex items-center space-x-2 mb-2">
                    <div 
                      className={`w-4 h-4 rounded-full bg-gradient-to-r ${theme.gradient} shadow-sm`}
                    />
                    <span className="font-semibold text-sm text-gray-900 dark:text-zinc-100">{translate(`slidesTheme${key.charAt(0).toUpperCase()}${key.slice(1)}Name`) || theme.name}</span>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-zinc-300">{translate(`slidesTheme${key.charAt(0).toUpperCase()}${key.slice(1)}Desc`) || theme.description}</p>
                </button>
              ))}
            </div>
          </div>
          
          <div className="mt-4">
            <label className="text-sm font-medium block mb-2 flex items-center gap-2">
              <FileText className="w-4 h-4" />
              {translate('slidesSlidesCountLabel') || 'Cantidad de diapositivas'}
            </label>
            <select 
              className="no-chevron w-full md:w-56 lg:w-64 min-w-[12rem] border-2 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all appearance-none pr-8 bg-white text-gray-900 dark:bg-zinc-900 dark:text-zinc-100 dark:border-zinc-700 dark:[color-scheme:dark]"
              value={draft.slideCount || 10} 
              onChange={e=> setDraft((d:any)=> ({...d, slideCount: Number(e.target.value) }))}
            >
              {[5, 10, 15, 20, 25, 30].map(count => (
                <option key={count} value={count}>{count} {translate('slidesSlidesUnit') || 'diapositivas'}</option>
              ))}
            </select>
          </div>
        </div>
        {(() => {
          const canGenerate = Boolean(draft.courseId && draft.subjectId && String(draft.topic||'').trim());
          return (
            <div className="space-y-3 flex flex-col items-center">
              <Button
                onClick={handleCreate}
                disabled={!canGenerate || isGenerating}
                className={`px-6 py-3 text-base md:text-lg font-semibold rounded-lg focus-visible:outline-none focus-visible:ring-2 min-w-[200px] ${canGenerate && !isGenerating ? 'bg-lime-600 text-white hover:bg-lime-700 focus-visible:ring-lime-500' : 'bg-gray-200 text-gray-500 cursor-not-allowed focus-visible:ring-gray-300'}`}
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    {translate('slidesGeneratingLabel') || 'Generando...'}
                  </>
                ) : (
                  <>
                    <Presentation className="w-4 h-4 mr-2" />
                    {translate('slidesGenerateBtn') || 'Generar con IA'}
                  </>
                )}
              </Button>
              
              {/* Barra de progreso durante la generación */}
              {isGenerating && (
                <div className="space-y-3 w-full max-w-xl">
                  <div className="flex items-center gap-3">
                    <Brain className="h-5 w-5 animate-pulse text-blue-500" />
                    <span className="text-base font-medium text-gray-700 dark:text-zinc-200">
                      {generationProgress < 30 && (translate('slidesProgressConnecting') || 'Conectando con la IA...')}
                      {generationProgress >= 30 && generationProgress < 70 && (translate('slidesProgressGenerating') || 'Generando contenido educativo...')}
                      {generationProgress >= 70 && (translate('slidesProgressFinalizing') || 'Finalizando presentación...')}
                    </span>
                  </div>
          <div className="w-full bg-gray-200 dark:bg-zinc-800 rounded-full h-6 overflow-hidden relative">
                    <div
                      className="bg-gradient-to-r from-blue-500 to-green-500 h-full rounded-full transition-all duration-500"
                      style={{ width: `${generationProgress}%` }}
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-sm font-semibold text-white drop-shadow-sm">
                        {Math.round(generationProgress)}%
                      </span>
                    </div>
                  </div>
                </div>
              )}
              {/* Espaciador inferior para que el botón no quede pegado al borde del card */}
              <div className="h-6" aria-hidden="true" />
            </div>
          );
        })()}
      </Card>

      <Card className="p-4">
        <div className="text-sm font-medium mb-2">{translate('slidesHistoryTitle') || 'Historial de Presentaciones'}</div>
        {sorted.length === 0 ? (
          <div className="text-xs text-muted-foreground">{translate('slidesHistoryEmpty') || 'No hay presentaciones'}</div>
        ) : (
          <div className="divide-y">
            {sorted.map((it) => (
              <div key={it.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <div className="font-medium truncate">{it.title}</div>
                  <div className="text-xs text-muted-foreground truncate">{translate('slidesLabelCourse') || 'Curso'}: {resolveCourseLabel(it.courseId)}</div>
                  <div className="text-xs text-muted-foreground truncate">{translate('slidesLabelSubject')}: {it.subjectName}</div>
                  <div className="text-xs text-muted-foreground truncate">{translate('slidesCreatedAt')}: {formatDateTime(it.createdAt)}</div>
                </div>
                <div className="flex items-center gap-2">
                  {/* Preview Button */}
                  {it.slides && it.slides.length > 0 && (
                    <Button
                      variant="outline"
                      className="p-2 text-blue-600 hover:text-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500 border-blue-300 hover:border-blue-400"
                      onClick={() => {
                        setPreviewSlides(it.slides || []);
                        setCurrentSlideIndex(0);
                        setShowPreview(true);
                        setPreviewMeta({ topic: it.topic, subjectName: it.subjectName });
                        setPreviewTheme(String(it.designTheme || 'professional'));
                      }}
                      title={translate('slidesBtnPreview') || 'Vista previa'}
                      aria-label={translate('slidesBtnPreview') || 'Vista previa'}
                    >
                      <FileText className="size-4" />
                    </Button>
                  )}
                  
                  <Button
                    variant="outline"
                    className="p-2 text-lime-600 hover:text-lime-700 focus-visible:ring-2 focus-visible:ring-lime-500 border-lime-300 hover:border-lime-400"
                    onClick={() => { setDraft({
                      courseId: it.courseId, subjectId: it.subjectId, topic: it.topic, slideCount: it.slideCount, designTheme: it.designTheme || 'professional'
                    }); setEditingId(it.id); }}
                    title={translate('slidesBtnEdit') || 'Editar'}
                    aria-label={translate('slidesBtnEdit') || 'Editar'}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  
                  {/* Download PPTX button */}
                  <div className="flex">
                    <Button 
                      variant="outline" 
                      className="p-2 text-lime-600 hover:text-lime-700 focus-visible:ring-2 focus-visible:ring-lime-500 border-lime-300 hover:border-lime-400" 
                      onClick={() => handleDownload(it, 'pptx')} 
                      title="Descargar PPTX" 
                      aria-label="Descargar PPTX"
                    >
                      <Download className="size-4" />
                    </Button>
                  </div>
                  
                  <Button variant="outline" className="p-2 text-lime-600 hover:text-lime-700 focus-visible:ring-2 focus-visible:ring-lime-500 border-lime-300 hover:border-lime-400" onClick={() => handleShare(it)} title={translate('slidesBtnShare') || 'Compartir'} aria-label={translate('slidesBtnShare') || 'Compartir'}><Share2 className="size-4" /></Button>
                  <Button variant="outline" className="p-2 text-lime-600 hover:text-lime-700 focus-visible:ring-2 focus-visible:ring-lime-500 border-lime-300 hover:border-lime-400" onClick={() => handleDelete(it.id)} title={translate('slidesBtnDelete') || 'Eliminar'} aria-label={translate('slidesBtnDelete') || 'Eliminar'}><Trash2 className="size-4" /></Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {editingId && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
          <div className="bg-background rounded-md p-4 w-full max-w-2xl">
            <div className="flex items-center justify-between mb-2">
              <div className="text-lg font-semibold">{translate('slidesEditTitle') || 'Editar Presentación'}</div>
              <button onClick={() => setEditingId(null)}>✖</button>
            </div>
            <div className="text-xs text-muted-foreground mb-3">{translate('slidesEditHint') || 'Actualice los datos y guarde.'}</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
              <div>
                <label className="text-xs block mb-2">{translate('slidesCourseLabel') || 'Curso'}</label>
                <div className="flex flex-wrap gap-2">
                  {(assignedCourses.length > 0 ? assignedCourses : courses).map((c:any) => {
                    const active = String(draft.courseId||'') === String(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setDraft((d:any)=> ({ ...d, courseId: c.id, subjectId: '' }))}
                        className={`px-3 py-1 rounded-full border text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 ${active ? 'bg-lime-100 text-lime-800 border-lime-300 dark:bg-lime-900/30 dark:text-lime-200 dark:border-lime-700' : 'bg-background text-foreground border-gray-300 dark:border-gray-700'} hover:border-lime-400 hover:text-lime-700 focus-visible:ring-lime-500`}
                        aria-pressed={active}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              {!!draft.courseId && (
                <div>
                  <label className="text-xs block mb-2">{translate('slidesSubjectLabel') || 'Asignatura'}</label>
                  <div className="flex flex-wrap gap-2">
                    {(assignedSubjectsByCourse[draft.courseId] || []).map((s:any) => {
                      const sid = String(s.id || s.name);
                      const active = String(draft.subjectId||'') === sid;
                      return (
                        <button
                          key={sid}
                          type="button"
                          onClick={() => setDraft((d:any)=> ({ ...d, subjectId: sid }))}
                          className={`px-3 py-1 rounded-full border text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 ${active ? 'bg-lime-100 text-lime-800 border-lime-300 dark:bg-lime-900/30 dark:text-lime-200 dark:border-lime-700' : 'bg-background text-foreground border-gray-300 dark:border-gray-700'} hover:border-lime-400 hover:text-lime-700 focus-visible:ring-lime-500`}
                          aria-pressed={active}
                        >
                          {s.name || s.id}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <div>
                <label className="text-xs block mb-1">{translate('slidesTopicLabel') || 'Tema'}</label>
                <input className="w-full border rounded px-2 py-1 text-sm" value={draft.topic || ''} onChange={e=> setDraft((d:any)=> ({...d, topic: e.target.value }))} placeholder="Ej: Ecosistemas" />
              </div>
              <div>
                <label className="text-xs block mb-1">{translate('slidesSlidesCountLabel') || 'Cantidad de diapositivas'}</label>
                <select className="w-full md:w-40 border rounded px-2 py-1 text-sm" value={draft.slideCount || 10} onChange={e=> setDraft((d:any)=> ({...d, slideCount: Number(e.target.value) }))}>
                  {[5, 10, 15, 20, 25, 30].map(count => (
                    <option key={count} value={count}>{count} {translate('slidesSlidesUnit') || 'diapositivas'}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                className="p-2 text-lime-600 hover:text-lime-700 focus-visible:ring-2 focus-visible:ring-lime-500 border-lime-300 hover:border-lime-400"
                onClick={()=> setEditingId(null)}
                title={translate('cancelButton') || 'Cancelar'}
                aria-label={translate('cancelButton') || 'Cancelar'}
              >
                <X className="size-4" />
              </Button>
              <Button
                variant="outline"
                className="p-2 text-lime-600 hover:text-lime-700 focus-visible:ring-2 focus-visible:ring-lime-500 border-lime-300 hover:border-lime-400"
                onClick={() => {
                if (!draft.courseId || !draft.subjectId) { alert(translate('slidesSelectAllBeforeCreate') || 'Complete los campos'); return; }
                const subjName = resolveSubjectName(draft.subjectId);
                const next = items.map(it => it.id === editingId ? { ...it, courseId: draft.courseId, subjectId: draft.subjectId, subjectName: subjName, topic: draft.topic, slideCount: Number(draft.slideCount || 10) } : it);
                save(next);
                setEditingId(null);
              }}
                title={translate('updateButton') || 'Actualizar'}
                aria-label={translate('updateButton') || 'Actualizar'}
              >
                <Check className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      )}

      </div>

      {/* Preview Modal */}
      {showPreview && previewSlides.length > 0 && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-background rounded-lg max-w-4xl max-h-[90vh] w-full mx-4 flex flex-col dark:bg-zinc-950 dark:text-zinc-100">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 border-b dark:border-zinc-800">
              <h3 className="text-lg font-semibold dark:text-zinc-100">{translate('slidesPreviewTitle') || 'Vista Previa de Diapositivas'}</h3>
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-500 dark:text-zinc-400">
                  {currentSlideIndex + 1} {translate('slidesOf') || 'de'} {previewSlides.length}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowPreview(false)}
                  className="text-gray-700 border-gray-300 hover:text-gray-800 hover:border-gray-400 hover:bg-transparent focus-visible:ring-2 focus-visible:ring-gray-400 dark:text-zinc-200 dark:border-zinc-700 dark:hover:border-zinc-500 dark:hover:text-zinc-100"
                >
                  ✕
                </Button>
              </div>
            </div>
            
            {/* Modal Content */}
            <div className="flex-1 overflow-hidden flex">
              {/* Slide Content */}
              <div className="flex-1 p-6 overflow-y-auto">
                {previewSlides[currentSlideIndex] && (
                  <div className={`${designThemes[previewTheme]?.bg || 'bg-gray-50'} border rounded-lg p-6 min-h-[400px] dark:border-zinc-800`}
                  >
                    <h2 className={`text-2xl font-bold mb-4 ${designThemes[previewTheme]?.title || 'text-blue-900'}`}>
                      {previewSlides[currentSlideIndex].title}
                    </h2>
          {/* Imagen temática de vista previa */}
                    <div className="mb-4">
                      <img
                        src={previewSlides[currentSlideIndex]?.imageUrl || resolveIllustrationUrlByIndex(
                          currentSlideIndex + 1,
                          previewMeta.topic,
                          previewMeta.subjectName,
                          previewSlides[currentSlideIndex].title
                        )}
            alt={translate('slidesPreviewImageAlt') || 'Ilustración temática'}
                        className="w-full max-h-64 object-cover rounded"
                        loading="lazy"
                        onError={(e) => {
                          const t = e.currentTarget as HTMLImageElement;
                          t.onerror = null;
                          t.src = resolveIllustrationStaticUrl(
                            previewMeta.topic,
                            previewMeta.subjectName,
                            previewSlides[currentSlideIndex]?.title
                          );
                        }}
                      />
                    </div>
                    <div className="space-y-3" key={`content-${currentSlideIndex}`}>
                      {previewSlides[currentSlideIndex].content.map((point, idx) => (
                        <div key={idx} className="flex items-start ss-anim" style={{ animationDelay: `${idx * 80}ms` }}>
                          <span className="mr-2" style={{ color: designThemes[previewTheme]?.primary || '#2563eb' }}>•</span>
                          <span className={`${designThemes[previewTheme]?.content || 'text-gray-700 dark:text-zinc-200'}`}>{point}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              
              {/* Slide Navigation */}
              <div className="w-64 border-l bg-gray-50 p-4 overflow-y-auto dark:bg-zinc-900 dark:border-zinc-800">
                <h4 className="font-medium mb-3 text-sm dark:text-zinc-300">{translate('slidesSidebarTitle') || 'Diapositivas'}</h4>
                <div className="space-y-2">
                  {previewSlides.map((slide, idx) => (
                    <button
                      key={idx}
                      onClick={() => setCurrentSlideIndex(idx)}
                      className={`w-full text-left p-2 rounded text-xs border transition-colors ${
                        currentSlideIndex === idx
                          ? 'bg-lime-100 border-lime-300 text-lime-900 dark:bg-lime-950/30 dark:border-lime-700 dark:text-lime-100'
                          : 'bg-white border-gray-200 hover:bg-lime-100 dark:bg-zinc-800 dark:border-zinc-700 dark:hover:bg-lime-900/30 dark:text-zinc-100'
                      }`}
                    >
                      <div className="font-medium truncate">{slide.title}</div>
                      <div className="text-gray-500 mt-1 dark:text-zinc-400">
                        {slide.content.length} {translate('slidesPoints') || 'puntos'}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            
            {/* Modal Footer */}
            <div className="flex items-center justify-between p-4 border-t dark:border-zinc-800">
              <div className="flex items-center gap-4">
                <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentSlideIndex(Math.max(0, currentSlideIndex - 1))}
                  disabled={currentSlideIndex === 0}
                  className="text-gray-700 border-gray-300 hover:text-gray-800 hover:border-gray-400 hover:bg-transparent focus-visible:ring-2 focus-visible:ring-gray-400 disabled:opacity-50 dark:text-zinc-200 dark:border-zinc-700 dark:hover:border-zinc-500 dark:hover:text-zinc-100"
                >
                  ← {translate('slidesPrev') || 'Anterior'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentSlideIndex(Math.min(previewSlides.length - 1, currentSlideIndex + 1))}
                  disabled={currentSlideIndex === previewSlides.length - 1}
                  className="text-gray-700 border-gray-300 hover:text-gray-800 hover:border-gray-400 hover:bg-transparent focus-visible:ring-2 focus-visible:ring-gray-400 disabled:opacity-50 dark:text-zinc-200 dark:border-zinc-700 dark:hover:border-zinc-500 dark:hover:text-zinc-100"
                >
                  {translate('slidesNext') || 'Siguiente'} →
                </Button>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  onClick={() => {
                    const tempItem: SlideItem = {
                      id: `preview_${Date.now()}`,
                      title: previewMeta.topic || translate('slidesUntitled') || 'Presentación',
                      createdAt: Date.now(),
                      courseId: undefined,
                      subjectId: undefined,
                      subjectName: previewMeta.subjectName,
                      topic: previewMeta.topic,
                      slideCount: previewSlides.length,
                      ownerId: user?.id,
                      ownerUsername: user?.username,
                      shared: false,
                      slides: previewSlides,
                      designTheme: String(previewTheme || 'professional')
                    };
                    handleDownload(tempItem, 'pptx');
                  }}
                  className="bg-lime-600 text-white hover:bg-lime-700 focus-visible:ring-2 focus-visible:ring-lime-500 px-3 py-2"
                  title={translate('slidesBtnDownload') || 'Descargar PPTX'}
                  aria-label={translate('slidesBtnDownload') || 'Descargar PPTX'}
                >
                  <Download className="w-4 h-4" />
                </Button>
                <Button
                  onClick={() => generateDetailedReport(previewSlides, previewMeta)}
                  className="bg-gradient-to-r from-blue-600 via-blue-700 to-blue-800 text-white hover:from-blue-700 hover:via-blue-800 hover:to-blue-900 focus-visible:ring-2 focus-visible:ring-blue-500 px-3 py-2 shadow-lg transform transition-all duration-200 hover:scale-105 relative overflow-hidden"
                  title={tr('slidesDetailedReportBtn', 'Descargar Informe Detallado', 'Download Detailed Report')}
                  aria-label={tr('slidesDetailedReportBtn', 'Descargar Informe Detallado', 'Download Detailed Report')}
                >
                  <div className="absolute inset-0 bg-white opacity-20 transform -skew-x-12 -translate-x-full group-hover:translate-x-full transition-transform duration-700"></div>
                  <FileText className="w-4 h-4 relative z-10" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Informe Detallado */}
      {showDetailedReport && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-background rounded-lg max-w-md w-full mx-4 flex flex-col dark:bg-zinc-950 dark:text-zinc-100">
            {/* Header del modal */}
            <div className="flex items-center justify-between p-4 border-b dark:border-zinc-800">
              <h3 className="text-lg font-semibold dark:text-zinc-100">
                {tr('slidesDetailedReportTitle', 'Descargando Informe DOCX', 'Downloading DOCX Report')}
              </h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowDetailedReport(false)}
                className="text-gray-700 border-gray-300 hover:text-gray-800 hover:border-gray-400"
              >
                ✕
              </Button>
            </div>
            
            {/* Contenido del modal */}
            <div className="p-6 text-center">
              <div className="mb-4">
                <FileText className="w-16 h-16 mx-auto text-blue-600 animate-bounce" />
              </div>
              <p className="text-lg font-semibold mb-2">{tr('slidesGeneratingDetailedReport', 'Generando informe detallado...', 'Generating detailed report...')}</p>
              <p className="text-sm text-gray-600 dark:text-zinc-400">
                {tr('slidesDetailedReportDescription', 'Creando análisis profundo de cada punto de las diapositivas...', 'Creating in-depth analysis for each slide point...')}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
