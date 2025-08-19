import { NextResponse } from 'next/server';
import { ai } from '@/ai/genkit';
import { z } from 'zod';

// Esquema para validar la entrada
const GenerateSlidesInputSchema = z.object({
  topic: z.string().min(1, 'El tema es requerido'),
  subject: z.string().min(1, 'La asignatura es requerida'),
  slideCount: z.number().min(1).max(30, 'El número de diapositivas debe estar entre 1 y 30'),
  language: z.enum(['es', 'en']).default('es'),
});

// Esquema para la respuesta de la IA
const SlideSchema = z.object({
  title: z.string().describe('Título de la diapositiva'),
  content: z.array(z.string()).describe('Lista de puntos clave para la diapositiva (3-5 puntos)'),
  imageSearchQuery: z.string().optional().describe('Consulta breve en inglés para buscar una imagen ilustrativa de la diapositiva')
});

const SlidesResponseSchema = z.object({
  slides: z.array(SlideSchema).describe('Array de diapositivas generadas')
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { topic, subject, slideCount, language } = GenerateSlidesInputSchema.parse(body);

    console.log('🎯 Generating slides:', { topic, subject, slideCount, language });

  // Verificar si existe alguna API key válida para Gemini
  const geminiKey = process.env.GOOGLE_AI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
  if (!geminiKey || geminiKey === 'your_google_api_key_here') {
      console.log('⚠️ Using mock slides generation - API key not available');
      // Helper simple para construir una query de imagen en inglés (aprox.)
      const buildQuery = (t: string, s: string, i: number) => {
        const base = `${t} ${s}`.trim();
        return `${base} educational slide illustration, high quality, ${i}`.replace(/\s+/g, ' ');
      };
      // Generar diapositivas mock para desarrollo
      const mockSlides = Array.from({ length: slideCount }, (_, i) => ({
        title: language === 'es' 
          ? `${topic} - Aspecto ${i + 1}` 
          : `${topic} - Aspect ${i + 1}`,
        content: language === 'es' ? [
          `Punto clave ${i + 1} sobre ${topic}`,
          `Ejemplo práctico relacionado con ${subject}`,
          `Concepto importante número ${i + 1}`,
          `Aplicación en el contexto de ${subject}`
        ] : [
          `Key point ${i + 1} about ${topic}`,
          `Practical example related to ${subject}`,
          `Important concept number ${i + 1}`,
          `Application in the context of ${subject}`
        ],
        imageSearchQuery: buildQuery(topic, subject, i + 1)
      }));

      // Resolver imágenes por diapositiva (sin requerir API keys, usando fallback robusto)
      const slidesWithImages = await attachImagesToSlides(mockSlides, topic, subject);

      return NextResponse.json({ 
        slides: slidesWithImages,
        generated: true,
        source: 'mock'
      });
    }

    // Generar con IA real
    const prompt = language === 'es' ? 
   `Genera el contenido para una presentación educativa de ${slideCount} diapositivas sobre el tema "${topic}" para la asignatura de "${subject}".

Cada diapositiva debe tener:
- Un título claro y específico
- Entre 3 y 5 puntos clave bien estructurados
- Contenido educativo apropiado para el nivel de la asignatura
- Información precisa y relevante
 - Un campo "imageSearchQuery" con una consulta corta en inglés para buscar una imagen ilustrativa de la diapositiva (palabras clave simples, sin comillas)

No incluyas diapositiva de título principal ni de conclusión/gracias. Solo las ${slideCount} diapositivas de contenido educativo.
El contenido debe ser informativo, bien organizado y adecuado para estudiantes.` :
   `Generate content for an educational presentation of ${slideCount} slides about "${topic}" for the subject "${subject}".

Each slide should have:
- A clear and specific title
- Between 3 and 5 well-structured key points
- Educational content appropriate for the subject level
- Accurate and relevant information
 - An "imageSearchQuery" field with a short query in English to search an illustrative image for the slide (simple keywords, no quotes)

Do not include a main title slide or conclusion/thanks slide. Only the ${slideCount} educational content slides.
The content should be informative, well-organized and suitable for students.`;

    // Helper: espera
    const sleep = (ms: number) => new Promise(res => setTimeout(res, ms));
    // Llamada a IA con timeout
    const callAI = async () => {
      const timeoutMs = 15000;
      return await Promise.race([
        ai.generate({
          model: 'googleai/gemini-2.0-flash',
          prompt,
          config: { temperature: 0.7, maxOutputTokens: 2048 },
          output: { schema: SlidesResponseSchema },
        }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('ai-timeout')), timeoutMs))
      ]);
    };

    // Reintentos ligeros para 503/429/timeout
    let result: any;
    let aiFailed = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        result = await callAI();
        aiFailed = false;
        break;
      } catch (err: any) {
        const msg = String(err?.message || err || '');
        const retryable = /503|429|overloaded|timeout|ai-timeout|ECONNRESET|ENOTFOUND/i.test(msg);
        console.log(`⚠️ AI call failed (attempt ${attempt + 1}/3):`, msg);
        if (attempt < 2 && retryable) { await sleep(600 * Math.pow(2, attempt)); continue; }
        aiFailed = true;
        break;
      }
    }

    if (aiFailed) {
      console.log('⚠️ Falling back to mock slides due to AI unavailability.');
      const buildQuery = (t: string, s: string, i: number) => {
        const base = `${t} ${s}`.trim();
        return `${base} educational slide illustration, high quality, ${i}`.replace(/\s+/g, ' ');
      };
      const mockSlides = Array.from({ length: slideCount }, (_, i) => ({
        title: language === 'es' ? `${topic} - Aspecto ${i + 1}` : `${topic} - Aspect ${i + 1}`,
        content: language === 'es' ? [
          `Punto clave ${i + 1} sobre ${topic}`,
          `Ejemplo práctico relacionado con ${subject}`,
          `Concepto importante número ${i + 1}`,
          `Aplicación en el contexto de ${subject}`
        ] : [
          `Key point ${i + 1} about ${topic}`,
          `Practical example related to ${subject}`,
          `Important concept number ${i + 1}`,
          `Application in the context of ${subject}`
        ],
        imageSearchQuery: buildQuery(topic, subject, i + 1)
      }));

      const slidesWithImages = await attachImagesToSlides(mockSlides, topic, subject);
      return NextResponse.json({ slides: slidesWithImages, generated: true, source: 'mock-fallback' });
    }

    console.log('🔍 Raw result from AI:', result);

    // Intentar acceder a los datos de diferentes maneras
  let slides;
    try {
      slides = result.output;
    } catch (error) {
      console.log('Error accessing result.output:', error);
      if (result.data) {
        slides = result.data;
      } else if (result.text) {
        // Si es texto plano, intentar parsearlo
        try {
          slides = JSON.parse(result.text);
        } catch {
          console.error('Could not parse result text as JSON');
          slides = null;
        }
      } else {
        console.error('Unknown result format:', result);
        slides = null;
      }
    }

    console.log('📋 Processed slides:', slides);

    if (!slides || !slides.slides || slides.slides.length === 0) {
      throw new Error('La IA no pudo generar diapositivas válidas');
    }

    console.log('✅ Slides generated successfully:', slides.slides.length);

    // Adjuntar imágenes por slide (usa proveedores si hay API keys o fallback si no)
    const slidesWithImages = await attachImagesToSlides(slides.slides, topic, subject);

    return NextResponse.json({
      slides: slidesWithImages,
      generated: true,
      source: 'ai'
    });

  } catch (error) {
    console.error('❌ Error generating slides:', error);
    
    return NextResponse.json(
      { 
        error: 'Error al generar las diapositivas',
        details: error instanceof Error ? error.message : 'Error desconocido'
      },
      { status: 500 }
    );
  }
}

// ===================== Helpers de imágenes =====================

type BasicSlide = { title: string; content: string[]; imageSearchQuery?: string; imageUrl?: string };

// Normaliza cadena a ASCII básico
const normalizeAscii = (s?: string) => (s || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]+/g, '')
  .replace(/[^a-z0-9\s]/gi, ' ')
  .toLowerCase()
  .trim();

// Construye palabras clave enriquecidas en inglés (mezcla tema, asignatura y contenido)
function buildImageKeywords(topic?: string, subject?: string, slide?: BasicSlide, idx?: number) {
  const base = `${normalizeAscii(topic)} ${normalizeAscii(subject)} ${normalizeAscii(slide?.title)} ${normalizeAscii((slide?.content || []).join(' '))}`.trim();
  const tokens = base.split(/\s+/).filter(Boolean);
  const extras = ['education', 'learning', 'classroom', 'illustration'];
  const picked = Array.from(new Set([...tokens.slice(0, 10), ...extras]));
  return encodeURIComponent(picked.join(', ')) + (typeof idx === 'number' ? `&sig=${idx + 1}` : '');
}

async function tryProviders(query: string, index: number) {
  // Provider 0: Photom (o servicio compatible) mediante variables de entorno
  // Admite diferentes nombres de variables para flexibilidad: PHOTOM_API_KEY / PHOTOM_SANDBOX_KEY / SMART_API_KEY
  // y base configurable: PHOTOM_API_URL / SMART_API_URL. Si están presentes, se intenta primero.
  const photomKey = process.env.PHOTOM_API_KEY || process.env.PHOTOM_SANDBOX_KEY || process.env.SMART_API_KEY;
  const photomBase = process.env.PHOTOM_API_URL || process.env.SMART_API_URL;
  if (photomKey && photomBase) {
    try {
      const url = `${photomBase.replace(/\/$/, '')}/search?query=${encodeURIComponent(query)}&limit=1&safe=true&page=${(index % 20) + 1}`;
      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${photomKey}`,
          Accept: 'application/json'
        },
        // Evitar reutilización de caché de edge
        cache: 'no-store' as any
      });
      if (res.ok) {
        const data: any = await res.json();
        // Intentos flexibles de extracción de URL según respuestas comunes
        const candidate =
          data?.results?.[0]?.url ||
          data?.results?.[0]?.image_url ||
          data?.data?.[0]?.url ||
          data?.data?.[0]?.image_url ||
          data?.items?.[0]?.link ||
          data?.images?.[0]?.url ||
          data?.photos?.[0]?.url;
        if (typeof candidate === 'string' && candidate) return candidate as string;
      } else {
        console.log('Photom provider HTTP error:', res.status, await res.text().catch(()=>''));
      }
    } catch (e) {
      console.log('Photom provider failed:', e);
    }
  }

  // Provider 1: Pexels
  const pexelsKey = process.env.PEXELS_API_KEY;
  if (pexelsKey) {
    try {
      const res = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=1&page=${(index % 50) + 1}`, {
        headers: { Authorization: pexelsKey }
      });
      if (res.ok) {
        const data: any = await res.json();
        const url: string | undefined = data?.photos?.[0]?.src?.large || data?.photos?.[0]?.src?.landscape || data?.photos?.[0]?.src?.medium;
        if (url) return url;
      }
    } catch (e) {
      console.log('Pexels provider failed:', e);
    }
  }

  // Provider 2: Unsplash API
  const unsplashKey = process.env.UNSPLASH_ACCESS_KEY;
  if (unsplashKey) {
    try {
      const res = await fetch(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=1&page=${(index % 30) + 1}&orientation=landscape&client_id=${unsplashKey}`);
      if (res.ok) {
        const data: any = await res.json();
        const url: string | undefined = data?.results?.[0]?.urls?.regular || data?.results?.[0]?.urls?.full || data?.results?.[0]?.urls?.small;
        if (url) return url;
      }
    } catch (e) {
      console.log('Unsplash API provider failed:', e);
    }
  }

  // Provider 3: Google Custom Search (requiere GOOGLE_CSE_ID + GOOGLE_API_KEY)
  const cseId = process.env.GOOGLE_CSE_ID;
  const gKey = process.env.GOOGLE_API_KEY;
  if (cseId && gKey && gKey !== 'your_google_api_key_here') {
    try {
      const res = await fetch(`https://www.googleapis.com/customsearch/v1?q=${encodeURIComponent(query)}&cx=${cseId}&searchType=image&num=1&safe=active&imgType=photo&imgSize=large&key=${gKey}`);
      if (res.ok) {
        const data: any = await res.json();
        const url: string | undefined = data?.items?.[0]?.link;
        if (url) return url;
      }
    } catch (e) {
      console.log('Google CSE provider failed:', e);
    }
  }

  // Fallback sin API: Unsplash Featured con firma única
  const url = `https://source.unsplash.com/featured/1280x720/?${encodeURIComponent(query)}&sig=${index + 1}`;
  return url;
}

async function attachImagesToSlides(slides: BasicSlide[], topic: string, subject: string): Promise<BasicSlide[]> {
  const timeout = (ms: number) => new Promise((_res, rej) => setTimeout(() => rej(new Error('timeout')), ms));

  const promises = slides.map((s, i) => (async () => {
    const q = s.imageSearchQuery || decodeURIComponent(buildImageKeywords(topic, subject, s, i).replace(/&sig=.*$/, ''));
    try {
      const url = await Promise.race([
        tryProviders(q, i),
        timeout(4000),
      ]) as string;
      return { ...s, imageUrl: url } as BasicSlide;
    } catch {
      // Fallback final por si hubo timeout o error en proveedores
      const url = `https://source.unsplash.com/featured/1280x720/?${buildImageKeywords(topic, subject, s, i)}`;
      return { ...s, imageUrl: url } as BasicSlide;
    }
  })());

  const withImages = await Promise.all(promises);
  return withImages;
}
