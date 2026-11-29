# BIIN — Plataforma Inteligente para Viajes y Rutas Intermunicipales de Yucatán


## ¿Qué es BIIN?

Una **aplicación web progresiva (PWA)** para planear viajes entre municipios de Yucatán. Reúne en un solo lugar:

- **Transporte en combi**: rutas, paradas, puntos de abordaje, horarios, tarifas aproximadas y regreso.
- **Experiencias locales**: gastronomía, eventos culturales y lugares turísticos.
- **Asistente de IA** que recomienda en lenguaje cotidiano **usando solo los datos registrados en BIIN** (nunca inventa tarifas, horarios ni recorridos).
- **Consulta sin conexión** de rutas e itinerarios descargados, mostrando la fecha de actualización.

**Objetivo del MVP:** que un viajero pueda descubrir sitios, eventos y comida local, planear su visita y consultar cómo trasladarse en combi con información validada por el equipo.

## Equipo

| Integrante | Usuario Notion | Pareja |
|---|---|---|
| Luis David Cat Canche | @David Canche | David – Andrey |
| Jossemyr Andrey Canul Poot | @Jossemyr Andrey Canul Poot | David – Andrey |
| Melanie Grissel Baas Aguilar | @Melanie Baas águilar | Melanie – Aaron |
| Aaron Isais Caamal Martinez | @aaron caamal | Melanie – Aaron |

- **Product Owner:** Aaron
- **Scrum Master:** rotativo
- Cada actividad la lleva una pareja; las fases de planeación, validación, integración, pruebas y cierre son de todo el equipo.

## Estado actual (actualizar en cada sprint)

| | |
|---|---|
| **Etapa** | Programación del MVP completo — **entrega funcionando el 3 dic 2026** (las fechas de sprints de Notion son de Estructura de Datos) |
| **Hecho** | Esquema SQL (31 tablas, triggers, catálogos) · backend por capas con registro de viajeros **confirmado por código al correo**, login JWT, roles y administración de usuarios · **backend de catálogos, negocios, eventos, lugares y explorar (12), itinerarios (13) y administración de contenidos con bitácora (17.1)**, probado contra PostgreSQL · frontend con rutas, sesión y mapa |
| **Hitos cerrados** | H1 Planeación · H2 Investigación de usuario · H3 Diagramas UML · H4 Prototipo de alta fidelidad |
| **Próximos** | H5 Validación con stakeholders (20 nov 2026) · H6 Modelo de BD aprobado (9 dic 2026) · **H7 Arquitectura y repositorio (16 dic 2026), al cierre del Sprint 1** |
| **Última actualización** | 25 nov 2026 |

## Cómo ejecutar

**Requisitos:** .NET SDK 10+, Node.js 22+, PostgreSQL 16+.

Sigue la guía paso a paso desde cero (configuración local, base de datos con datos demo, creación de usuario, backend, frontend y pruebas) en **[docs/proyecto/EJECUTAR.md](docs/proyecto/EJECUTAR.md)**.

## Documentación

La documentación vigente vive en [`docs/proyecto/`](docs/proyecto/) y las notas de prototipos anteriores en [`docs/historico/`](docs/historico/) (ver índice en [docs/README.md](docs/README.md)).

| Archivo | Para qué sirve |
|---|---|
| [docs/proyecto/EJECUTAR.md](docs/proyecto/EJECUTAR.md) | Guía paso a paso para configurar y ejecutar el proyecto en local desde cero |
| [docs/proyecto/ARQUITECTURA.md](docs/proyecto/ARQUITECTURA.md) | Stack, capas, estructura de carpetas y **modelo de base de datos (31 tablas)** con sus reglas |
| [docs/proyecto/REQUERIMIENTOS.md](docs/proyecto/REQUERIMIENTOS.md) | RF01–RF12, RNF01–RNF08, HU01–HU12, CU-01–CU-14, trazabilidad, alcance del MVP, restricciones y supuestos |
| [docs/proyecto/PLAN_Y_SPRINTS.md](docs/proyecto/PLAN_Y_SPRINTS.md) | Metodología Cascada + Scrum, EDT, 15 hitos, 9 sprints, **responsables y MoSCoW por actividad** y Definición de Terminado |
| [docs/proyecto/CONVENCIONES.md](docs/proyecto/CONVENCIONES.md) | Git, código, pruebas, checklist de tarea y **reglas para asistentes de IA** |
| [docs/proyecto/FRONTEND_DINAMICO_API.md](docs/proyecto/FRONTEND_DINAMICO_API.md) | Contratos y flujo vigente del frontend conectado a la API |

**¿Por dónde empiezo?**
- ¿Vas a ejecutarlo en local? → `docs/proyecto/EJECUTAR.md`
- ¿Vas a programar? → `docs/proyecto/ARQUITECTURA.md` + `docs/proyecto/CONVENCIONES.md`
- ¿Vas a tomar una tarea? → `docs/proyecto/PLAN_Y_SPRINTS.md` para ubicarla y `docs/proyecto/REQUERIMIENTOS.md` para saber qué RF/CU cumple.
- ¿Eres una IA? → lee **todo** `docs/proyecto/CONVENCIONES.md` antes de escribir código.

## Fuentes oficiales

Estos archivos son un resumen. Si algo no coincide, manda la fuente original:

- **Notion — Planificación y Arquitectura** (cronograma Gantt interactivo, EDT, responsables por tarea, entregables):
  https://www.notion.so/3feb291ff55e81c6a26dc0f455233a5a
- **FigJam — Tablero del proyecto** (investigación, modelo de BD, UML, casos de uso, flujos, wireframes, identidad visual y prototipo):
  https://www.figma.com/board/JlCOzpHk4Sk7duTgNv9kSA/BIIN
- **Prototipo navegable (alta fidelidad):** https://melaniebaasaguilar-web.github.io/BIIN-Yucatan/biin_iniciar_sesi_n/code.html
