export interface ArtistaSimulado {
  id: string;
  name: string;
  genres: string[];
  followers: number;
  popularity: number;
  images: { url: string }[];
  topTracks: { id: string; name: string; album: string; durationMs: number }[];
}

type Fila = [
  name: string,
  genres: string[],
  followers: number,
  popularity: number,
  canciones: [string, string, string],
];

// Artistas y canciones inventados. No corresponden a personas ni grupos reales.
const FILAS: Fila[] = [
  ['Los Faroles de Mimbre', ['rock', 'indie'], 48200, 61, ['Tejado de cobre', 'La última cabina', 'Andén nueve y pico']],
  ['Cormorán Eléctrico', ['rock', 'blues'], 91300, 68, ['Sal en los cables', 'Motor de lluvia', 'Pájaro de turno']],
  ['Ñandú Atómico', ['rock', 'punk'], 35700, 55, ['Correr sin alas', 'Pampa nuclear', 'Botas de astronauta']],
  ['Tranvía Nebulosa', ['indie', 'pop'], 122400, 72, ['Parada en Saturno', 'Billete sencillo', 'Luz de cochera']],
  ['Marea Cobaltina', ['indie', 'folk'], 27800, 49, ['Barca de papel azul', 'Faro sin guardia', 'Espuma vieja']],
  ['Hormigón Dulce', ['punk', 'rock'], 18900, 44, ['Merienda en la obra', 'Azúcar y grava', 'Casco amarillo']],
  ['Las Tostadoras Furiosas', ['punk'], 22100, 47, ['Pan quemado', 'Salta la rebanada', 'Migas en el suelo']],
  ['Yunque Boreal', ['metal'], 87600, 66, ['Forja de invierno', 'Aurora de hierro', 'Nueve martillos']],
  ['Osario de Terciopelo', ['metal', 'hard rock'], 64300, 59, ['Cripta con moqueta', 'Réquiem acolchado', 'Hueso y seda']],
  ['Trueno Parlamentario', ['metal'], 31200, 51, ['Moción de furia', 'Escaño en llamas', 'Enmienda total']],
  ['Quinteto Alcachofa', ['jazz'], 15400, 38, ['Hoja por hoja', 'Corazón tierno', 'Vals de la huerta']],
  ['Berta Molinillo Trío', ['jazz', 'blues'], 19800, 42, ['Café de las cuatro', 'Aspas lentas', 'Grano fino']],
  ['Swing del Trastero', ['jazz', 'soul'], 12700, 35, ['Cajas sin etiqueta', 'Bombilla floja', 'El trombón perdido']],
  ['Galápago Funk Social Club', ['soul', 'funk'], 53900, 60, ['Caparazón brillante', 'Despacio pero groove', 'Isla de neón']],
  ['Dalia Quebranto', ['soul', 'r&b'], 143500, 74, ['Pétalo en la garganta', 'Media verdad', 'Cristal templado']],
  ['Terciopelo Nueve', ['r&b', 'pop'], 98700, 69, ['Piso noveno', 'Ascensor contigo', 'Llamada en espera']],
  ['Kilo de Plumas', ['hip hop'], 76400, 65, ['Pesa lo mismo', 'Almohada y acero', 'Barrio ligero']],
  ['MC Paréntesis', ['hip hop', 'rap'], 58100, 58, ['Entre comillas', 'Nota al pie', 'Punto y coma']],
  ['Rima Ultramarina', ['hip hop', 'latin'], 41600, 54, ['Tienda de la esquina', 'Conservas y versos', 'Puerto franco']],
  ['Señal Pistacho', ['electronic', 'house'], 167200, 76, ['Verde intermitente', 'Cáscara', 'Bucle salado']],
  ['Voltaje Mandarina', ['electronic', 'pop'], 134900, 73, ['Gajo a gajo', 'Enchufe naranja', 'Zumo de sábado']],
  ['Autómata Lunar', ['techno', 'electronic'], 112300, 70, ['Cráter 4x4', 'Engranaje pálido', 'Marea mecánica']],
  ['Sótano Prisma', ['techno'], 69500, 62, ['Escalera triangular', 'Humo recto', 'Seis de la mañana']],
  ['DJ Croqueta Cósmica', ['house', 'electronic'], 88800, 67, ['Bechamel espacial', 'Rebozado estelar', 'Doble fritura']],
  ['Casa Pantone Clandestina', ['house'], 47300, 56, ['Muestra 300', 'Pared recién pintada', 'Tono sobre tono']],
  ['Flamenquina del Alba', ['flamenco'], 39600, 53, ['Soleá del despertador', 'Tacón de escarcha', 'Patio sin sombra']],
  ['Niño del Semáforo', ['flamenco', 'pop'], 72900, 64, ['En ámbar', 'Bulería del cruce', 'Verde que tardas']],
  ['Tacones de Yeso', ['flamenco', 'folk'], 16500, 40, ['Cal viva', 'Tablao portátil', 'Polvo blanco']],
  ['La Reinona del Perreo Lento', ['reggaeton', 'latin'], 189400, 79, ['Sin prisa', 'Baldosa caliente', 'Hasta el piso doce']],
  ['Papi Calendario', ['reggaeton'], 156700, 75, ['Lunes contigo', 'Fecha roja', 'Bisiesto']],
  ['Guayaba Digital', ['latin', 'reggaeton'], 101800, 69, ['Pulpa en alta definición', 'Descarga dulce', 'Trópico en línea']],
  ['Coro de la Niebla Baja', ['folk'], 21300, 45, ['Pasos en el helecho', 'Ovejas grises', 'Canción del vado']],
  ['Zanfona y Tuerca', ['folk', 'electronic'], 24600, 48, ['Romería industrial', 'Manivela', 'Jota del taller']],
  ['Los Bisontes Amables', ['country', 'folk'], 29900, 50, ['Praderas de Soria', 'Sombrero prestado', 'Cerca abierta']],
  ['Maribel Espuela', ['country'], 33800, 52, ['Gasolinera a mediodía', 'Carta desde el rancho', 'Polvo en la guitarra']],
  ['Isla Paraguas', ['reggae'], 44700, 57, ['Chaparrón de verano', 'Bajo techo', 'Sol de repuesto']],
  ['Rastrillo Solar', ['reggae', 'soul'], 36100, 53, ['Jardín sin prisa', 'Buena cosecha', 'Surco']],
  ['Orquesta del Reloj Parado', ['classical'], 14200, 39, ['Suite de las tres y diez', 'Péndulo en reposo', 'Minueto oxidado']],
  ['Cuarteto Papel Secante', ['classical', 'jazz'], 11600, 34, ['Tinta fresca', 'Borrón en re menor', 'Margen izquierdo']],
  ['Chicle Magnético', ['pop', 'electronic'], 203100, 81, ['Pegados', 'Polo opuesto', 'Sabor a imán']],
];

export const ARTISTAS_SIMULADOS: ArtistaSimulado[] = FILAS.map(
  ([name, genres, followers, popularity, canciones], i) => {
    const id = `sim-${String(i + 1).padStart(2, '0')}`;
    return {
      id,
      name,
      genres,
      followers,
      popularity,
      images: [],
      topTracks: canciones.map((cancion, j) => ({
        id: `${id}-${j + 1}`,
        name: cancion,
        album: canciones[0],
        durationMs: 165_000 + ((i * 7 + j * 23) % 90) * 1000,
      })),
    };
  }
);
