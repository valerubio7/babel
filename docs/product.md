# Babel — Producto

## La idea

Babel es un registro personal de tus libros y tus lecturas: un lugar propio donde anotar qué libros tenés, cuáles estás leyendo, cuáles terminaste y cuáles esperan su turno. Funciona como un diario de lector, pero ordenado por libro.

Nace de una necesidad personal y se despliega en internet para que cualquiera a quien le interese pueda registrarse y llevar su propio registro.

## Cómo se ve

El registro se muestra con las portadas. Cada libro aparece con su tapa en una grilla de filas justificadas, donde cada tarjeta conserva la proporción real de la tapa y los libros se leen en orden de fecha, de izquierda a derecha. Es la forma de presentar el registro, no el producto en sí: lo que importa es que el registro esté completo, sea rápido de llevar y sea tuyo.

## Principios

1. **Registrar tiene que ser rápido.** Buscás por título o ISBN, elegís la edición y listo. Si la búsqueda no la encuentra, subís la imagen de la tapa desde tu disco.
2. **El estado de lectura es lo que más cambia.** Pasar un libro de `pending` a `reading` o a `finished` es una acción de un clic.
3. **Es personal.** Cada cuenta es un registro privado. No hay feeds, seguidores, metas ni rachas.
4. **Las portadas conservan su forma.** Una tapa nunca se recorta ni se fuerza a una proporción fija.

## Para quién es

- **Principal:** una persona que quiere llevar el registro de los libros que tiene, físicos y digitales, y de lo que va leyendo.
- **Secundario:** otras personas que encuentran Babel y se registran. Cada cuenta es un registro separado y privado.

## Qué es un libro

| Campo | Valores | Notas |
| --- | --- | --- |
| Título | texto | Obligatorio. |
| Autores | uno o más, ordenados | "Good Omens" tiene dos autores, y el orden importa. Al escribir uno (alta y edición) se sugieren tus autores ya cargados con nombre igual o parecido (sin distinguir mayúsculas ni tildes, y con tolerancia a errores de tipeo), para no duplicar a la misma persona. |
| Portada | imagen | Obligatoria. Se guardan ancho y alto para que la grilla conozca la proporción antes de que cargue la imagen. |
| Estado de lectura | `pending` · `reading` · `finished` | Por defecto `pending`. |
| Formato | `physical` · `digital` | Obligatorio. |
| Fecha de registro | fecha | Cuándo se agregó el libro a Babel. Se completa sola. |

## Flujos principales (MVP)

1. **Registrarse / iniciar sesión.** Email y contraseña.
2. **Ver el registro.** Las portadas en filas justificadas, las más recientes primero, con botones − y + para achicarlas o agrandarlas (cada navegador recuerda su tamaño). Filtros por estado y formato.
3. **Agregar un libro.** Se abre siempre en una ventana flotante sobre la biblioteca (como el detalle de un libro), también con una carga directa, un refresco o una pestaña nueva de `/library/new`: no hay páginas completas. Cerrar la ventana deja en `/library`.
   1. Escribís un título o un ISBN.
   2. Babel muestra las ediciones que encuentra en Open Library, con sus portadas.
   3. Elegís una, ajustás título o autores si hace falta, elegís estado y formato, y guardás.
   4. Si ninguna edición coincide, o la portada no es la correcta, cargás la imagen desde tu disco.
4. **Abrir un libro.** Ves la portada en grande, con título, autores, estado, formato y fecha de registro. Cambiás el estado con un clic. Editás; el borrado está solo dentro de la edición.

## Fuera de alcance (por ahora)

Calificaciones y reseñas, progreso de lectura (páginas, porcentaje), metas de lectura, funciones sociales (seguir, feeds, likes), perfiles públicos, préstamos, importación masiva desde Goodreads o StoryGraph, etiquetas y estantes, apps móviles.

Cada una puede llegar más adelante como una decisión propia. Ninguna pertenece a la primera versión.

## Candidatas después del MVP

- **Exportar** el registro como JSON o CSV.
- **Compartir públicamente.** Un link de solo lectura a tu registro.

## Preguntas de producto abiertas

- **Fechas de lectura.** Decidido: el registro guarda solo el estado actual y la fecha de registro; sin fechas de inicio y fin ni relecturas por ahora.
- **Duplicados.** Dos ejemplares del mismo libro (una edición física y una digital) son dos libros distintos. Es la regla más simple, y coincide con "los libros que tenés".
