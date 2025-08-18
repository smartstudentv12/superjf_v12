import { NextResponse } from 'next/server';
import { ai } from '@/ai/genkit';
import { z } from 'zod';

// Esquema para validar la entrada
const GenerateSlidesInputSchema = z.object({
  topic: z.string().min(1, 'El tema es requerido'),
  subject: z.string().min(1, 'La asignatura es requerida'),
  slideCount: z.number().min(1).max(20, 'El número de diapositivas debe estar entre 1 y 20'),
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

    // Verificar si la API key está configurada
    if (!process.env.GOOGLE_API_KEY || process.env.GOOGLE_API_KEY === 'your_google_api_key_here') {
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

      return NextResponse.json({ 
        slides: mockSlides,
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

    const result = await ai.generate({
      model: 'googleai/gemini-2.0-flash',
      prompt,
      config: {
        temperature: 0.7,
        maxOutputTokens: 2048,
      },
      output: {
        schema: SlidesResponseSchema,
      }
    });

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

    return NextResponse.json({
      slides: slides.slides,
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
