# Babel — Producto

> Una biblioteca que se siente como una colección curada, no como una planilla.

## La idea

Babel es una aplicación web para registrar los libros que tenés. La mayoría de las apps para seguir libros son listas: filas, columnas, estrellas, barras de progreso. Babel va por el otro lado. **Las portadas son la interfaz.** Viven en una grilla masonry donde cada tarjeta conserva la proporción real de su tapa, así que un libro de bolsillo, una edición de tapa dura alta y un libro de arte cuadrado quedan uno al lado del otro como en un estante de verdad. La página se lee como una doble página editorial.

Babel nace como una herramienta personal, pero se despliega públicamente para que cualquiera a quien le interese pueda registrarse y llevar su propia biblioteca.

## Principios

1. **Primero las portadas.** Cada pantalla le da a la portada más espacio que a cualquier control. Los metadatos quedan en segundo plano hasta que los pedís.
2. **Proporciones reales.** Una portada nunca se recorta ni se fuerza a una proporción fija. Si no sabemos su proporción, el libro todavía no terminó de agregarse.
3. **Curar, no medir.** Nada de rachas, metas, porcentajes ni feeds sociales. La biblioteca es una colección para mirar, no un tablero al que rendirle cuentas.
4. **Agregar rápido.** Buscás por título o ISBN, elegís la edición correcta y listo. Subís tu propia foto solo cuando la búsqueda falla.
5. **Tus datos son tuyos.** Privados por defecto.

## Para quién es

- **Principal:** una persona lectora con una colección física y digital que quiere *verla*, y que sabe qué edición tiene en su estante.
- **Secundario:** otras personas que encuentran Babel y se registran. Cada cuenta es una biblioteca separada y privada.

## Qué es un libro

| Campo | Valores | Notas |
| --- | --- | --- |
| Título | texto | Obligatorio. |
| Autores | uno o más, ordenados | "Good Omens" tiene dos autores, y el orden importa. |
| Portada | imagen | Obligatoria. Se guardan ancho y alto para que la grilla conozca la proporción antes de que cargue la imagen. |
| Estado de lectura | `pending` · `reading` · `finished` | Por defecto `pending`. |
| Formato | `physical` · `digital` | Obligatorio. |
| Fecha de registro | fecha | Cuándo se agregó el libro a Babel. Se completa sola. |

## Flujos principales (MVP)

1. **Registrarse / iniciar sesión.** Email y contraseña.
2. **Ver la biblioteca.** Grilla masonry de portadas, las más recientes primero. Filtros por estado y formato. La grilla se reacomoda con movimiento cuando cambian los filtros.
3. **Agregar un libro.**
   1. Escribís un título o un ISBN.
   2. Babel muestra las ediciones que coinciden, con sus portadas (primero Open Library, Google Books como respaldo).
   3. Elegís una, ajustás título o autores si hace falta, elegís estado y formato, y guardás.
   4. Si ninguna edición coincide, o la portada no es la correcta, subís tu propia imagen.
4. **Abrir un libro.** Ves la portada en grande, con título, autores, estado, formato y fecha de registro. Cambiás el estado con un clic. Editás o borrás.

## Fuera de alcance (por ahora)

Calificaciones y reseñas, progreso de lectura (páginas, porcentaje), metas de lectura, funciones sociales (seguir, feeds, likes), perfiles públicos, préstamos, importación masiva desde Goodreads o StoryGraph, etiquetas y estantes, apps móviles.

Cada una puede llegar más adelante como una decisión propia. Ninguna pertenece a la primera versión.

## Candidatas después del MVP

- **Exportar** la biblioteca como JSON o CSV.
- **Iniciar sesión con Google.**
- **Compartir públicamente.** Un link público de solo lectura a tu biblioteca encaja con la idea de "colección".

## Preguntas de producto abiertas

- **Duplicados.** Dos ejemplares del mismo libro (una edición física y una digital) son dos libros distintos. Es la regla más simple, y coincide con "los libros que tenés".
