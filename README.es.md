# Wavefront: lanzado no es lo mismo que entregado

[English](README.md) · [Русский](README.ru.md) · **Español**

![tests](https://github.com/nurready-cmyk/Codegeist-2026-Atlassian/actions/workflows/test.yml/badge.svg)

**Jurado, empiece aquí →** [▶ Ver el video de demostración](https://youtu.be/PHHf7ky84dg) · [Pruébalo en 5 minutos](#pruébalo-en-5-minutos) · [Cómo funciona](#cómo-funciona) · [Seguridad y privacidad](#seguridad-y-privacidad)

> **Una y otra vez la oficina central decide algo: un menú nuevo, precios nuevos, una nueva
> exhibición, una norma de seguridad. Y luego espera que se cumpla. Wavefront cambia esa
> esperanza por pruebas.** Es una app de Jira que muestra, local por local, si una decisión se
> cumplió de verdad, qué frena al resto y quién debe actuar ahora.

Atlassian Codegeist 2026 · Specialized Industries (cadenas de retail y hostelería) · agente Rovo

| | |
|---|---|
| **Para** | Cadenas de tiendas, cafeterías, restaurantes, farmacias, sucursales bancarias, puntos de servicio |
| **Funciona en** | Jira Cloud. El personal de los locales **no necesita cuenta de Jira, ni app, ni formación**: un enlace, un teléfono |
| **Pruébalo** | [Enlace de instalación](#pruébalo-en-5-minutos) → **Cargar datos de demostración** → un despliegue completo en menos de un minuto |
| **Por qué** | El autor lleva años trabajando en el retail de cafeterías y ha visto esta brecha en los lanzamientos de menús nuevos: mientras un local muestra el menú viejo, los clientes no pueden comprar las bebidas nuevas |
| **Estado** | App funcionando en Atlassian Forge, desplegada en producción, 56 pruebas automáticas |

![Panel de Wavefront: 3 de 12 locales lo lograron, el siguiente paso y el coste estimado del retraso](docs/screenshots/1-dashboard.png)

---

## El problema: las decisiones mueren entre la oficina central y la tienda

La oficina central sabe decidir. Lo que pasa después, casi no lo ve.

No es el problema de una sola cadena. En un estudio de POPAI y Quri de 2015, con más de 5.000
observaciones en tiendas, solo cerca de la mitad de las tiendas tenía la exhibición planificada
bien montada ([Consumer Goods Technology](https://consumergoods.com/secrets-revealed-effective-store-displays)).

1. **"Hecho" se acepta por fe.** Un encargado escribe "listo" en un chat. Nadie lo comprueba.
   "88% hecho" en una hoja de cálculo suele significar "respondió el 88% de los encargados".
2. **El estado vive en chats y llamadas.** Un coordinador pasa días preguntando lo mismo a cada
   local y copiando respuestas a una tabla que ya está desactualizada.
3. **Los bloqueos van al lugar equivocado.** Diez tiendas no pueden actualizar precios porque no
   llegó la actualización de la caja. La oficina ve diez excusas distintas, no un fallo único, y
   el equipo que lo arreglaría en una hora nunca se entera.
4. **Nadie sabe cuánto cuesta el retraso.** Sin una cifra, un local atrasado es una molestia, no
   una prioridad.
5. **Nadie comprueba si se mantiene.** La nueva exhibición está el lunes y el viernes ya no.

**Qué provoca:**

- **Ingresos perdidos.** Una promoción que no está en el mostrador no vende. Cada día de retraso
  en cada local es dinero que la decisión debía traer.
- **Precios erróneos y riesgo de cumplimiento.** Precios viejos en caja, una norma de seguridad
  sin aplicar, una retirada de producto sin ejecutar: multas y quejas, no solo retrasos.
- **Una marca distinta en cada local.** El cliente ve una cadena diferente en cada calle.
- **Tiempo de la oficina central perdido persiguiendo locales.** Personas cualificadas trabajan
  como mensajeros.
- **Decisiones juzgadas con datos malos.** Si una campaña "no funcionó", nadie sabe si la idea
  era mala o si simplemente no llegó a la mitad de los locales.

## La solución: cada decisión se convierte en una ola medible

Wavefront convierte una decisión de la oficina central en trabajo de Jira que cada local debe
**demostrar**, no solo confirmar.

| Paso | Qué pasa | Quién |
|---|---|---|
| 1. Decidir | Crear una campaña: la decisión, un plazo, una lista de 3–5 puntos, una foto de referencia de "cómo debe verse" y el efecto esperado por día. Wavefront crea un epic de Jira y una tarea por local. | Oficina central |
| 2. Llegar | Cada local recibe un enlace personal que caduca. Un botón **Recordar** abre una página para llamar, enviar SMS, WhatsApp o email al local con el mensaje listo. | Oficina central |
| 3. Demostrar | El personal abre el enlace en cualquier teléfono: ve la referencia, marca la lista, indica el motivo si algo falta y hace una **foto nueva con la cámara**. Sin iniciar sesión. | Local |
| 4. Verificar | El revisor ve la prueba junto a la referencia y la acepta o la devuelve con un motivo. El local ve ese motivo en el mismo enlace. | Oficina central |
| 5. Desbloquear | Las causas se enrutan. "No llegó la actualización de caja" desde muchas tiendas se convierte en **una tarea de la oficina central** para el equipo que puede arreglarlo. Las causas del local quedan en su tarea. | Wavefront |
| 6. Mantenerlo honesto | Un 25% aleatorio de los locales aceptados se vuelve a revisar a los 7 días. Una foto reutilizada se marca. | Wavefront |
| 7. Preguntar | "¿Cómo va el despliegue? ¿Qué arreglamos primero?" El agente de Rovo **Wavefront Analyst** responde con las mismas cifras. | Cualquiera con acceso |

### Qué lo hace diferente

- **Prueba, no estado.** Un local cuenta solo cuando una persona de la oficina central aceptó su
  foto. Lo llamamos tasa de ejecución verificada. Nunca la declara el propio local.
- **La ola del despliegue.** Toda la red en una imagen: cada local es un punto, los de dentro de
  la línea están verificados, un anillo por día.

  ![La ola: cada punto es un local, dentro de la línea significa prueba verificada](docs/screenshots/2-rollout-wave.png)

- **Revisión contra una referencia.** El revisor compara cada foto con "cómo debe verse", lado a
  lado, con la lista y el motivo ya en la tarjeta.

  ![Revisión: la referencia junto a las pruebas de los locales con sus listas y causas](docs/screenshots/3-proof-review.png)

- **Coste de adopción cero en los locales.** El personal recibe una página web, no una cuenta. Por
  eso un piloto de 12 locales y un despliegue de 1.200 cuestan el mismo esfuerzo.

  | El local abre su enlace | y responde en tres pasos |
  |---|---|
  | ![Formulario en el móvil con la nota de la oficina central y la referencia](docs/screenshots/4-phone-form-reference.png) | ![Formulario en el móvil: lista, motivo, foto](docs/screenshots/5-phone-form-checklist.png) |

- **Contactar con cualquier local en un toque.** El botón **Recordar** abre una página para llamar,
  enviar SMS, WhatsApp o email, con el mensaje y el enlace listos. Los contactos demo son ficticios.

  ![Página de contacto: llamada, SMS, WhatsApp, email](docs/screenshots/7-contact-page.png)

- **Los bloqueos encuentran a su responsable.** Los fallos sistémicos de la oficina central se
  agrupan en una tarea de Jira por causa: se arregla una vez en lugar de explicarse doce.
- **El coste del retraso es visible.** Días de retraso × el efecto por día que indicó la oficina
  central. Siempre como rango y siempre marcado como estimación, nunca como pérdida real.
- **"Hecho" en Jira se contrasta con la realidad.** Vincula una campaña a la incidencia de Jira
  que lanzó el cambio (un release, una actualización de precios). Si alguien la pasa a **Hecho**
  mientras los locales no lo han demostrado, Wavefront comenta en la incidencia, añade la
  etiqueta `wavefront-not-delivered` y muestra una línea roja en el panel y en la incidencia.
  Cuando se verifica el último local, la etiqueta desaparece. Jira conserva su flujo: Wavefront
  nunca lo bloquea ni lo reabre.

  ![La incidencia del release está en Hecho, pero solo 4 de 12 locales lo han demostrado](docs/screenshots/8-done-guard.png)

- **Un agente de Rovo que conoce el despliegue y puede actuar.** Da el mismo siguiente paso
  que el panel, con dos acciones de lectura. Su única acción de escritura publica el estado del
  despliegue como comentario en la incidencia del release. Rovo pide confirmación a la persona
  primero, y el comentario se escribe en su nombre, así que se aplican los permisos de Jira.
- **Las mismas respuestas para otras herramientas de IA (MCP).** Las dos acciones de lectura
  también se exponen como herramientas MCP (`rovo:mcp`, Preview): otros agentes de Rovo y los
  clientes de IA que permita un administrador pueden preguntar a Wavefront cómo va un despliegue.
  Cada llamada usa los permisos de Jira de quien pregunta. La acción de escritura no se expone:
  publicar en Jira sigue detrás de la confirmación del agente.

  ![Rovo pide confirmar antes de que el agente publique el estado en WV-1](docs/screenshots/9-agent-confirm.png)

  ![Wavefront Analyst en Rovo: 5 de 12 verificados, el siguiente paso y la tarea a desbloquear](docs/screenshots/6-rovo-agent.png)

- **Hecho para redes reales.** Interfaz en inglés, ruso y español; el texto de la campaña queda
  en el idioma de los locales; USD, EUR, GBP o KZT; funciona con Jira en cualquier idioma.

### ¿Por qué no una herramienta de ejecución en tienda ya existente?

Existen suites de ejecución en tienda (por ejemplo YOOBIC, Zenput de CrunchTime, GoSpotCheck).
Son buenas para auditorías y checklists, pero son plataformas aparte con sus propias apps y
accesos. Wavefront cubre otra brecha: quienes **arreglan** los bloqueos (TI, precios,
suministro, formación) ya trabajan en Jira, y el propio release es una incidencia de Jira.

| | Suite de ejecución aparte | Wavefront |
|---|---|---|
| Dónde trabaja la sede | Otra plataforma | Jira, donde ya están los equipos que arreglan |
| Personal del local | Una app o cuenta que desplegar | Un enlace en cualquier móvil, sin cuenta |
| Un bloqueo en muchos locales | Informes que leer | Una tarea de Jira para el equipo responsable |
| "Hecho" en el release | Sin conexión | Contrastado con los locales demostrados |
| "¿Qué arreglamos primero?" | Paneles | Agente de Rovo con las mismas cifras |

Wavefront no intenta sustituir una suite de auditoría completa. Cierra la brecha entre "lanzado
en Jira" y "entregado en la tienda".

### Por qué importa al negocio

Una estimación sencilla. **Es una suposición, no un resultado medido.**

Una red de 50 locales hace 4 despliegues al mes. Si un coordinador dedica unos 10 minutos por
local y despliegue a perseguir y registrar el estado, son 50 × 4 × 10 min ≈ **33 horas al mes**
de la oficina central. Wavefront sustituye la mayor parte por un enlace y un clic de revisión.
La ganancia mayor no la calculamos por ti: despliegues que terminan días antes y una oficina
central que por fin sabe qué decisiones funcionaron.

## Pruébalo en 5 minutos

Necesitas un sitio de Jira Cloud donde seas administrador de Jira y cualquier proyecto de Jira
(sirve un proyecto Kanban o Scrum nuevo).

1. **Instala:** [enlace de instalación de Wavefront](https://developer.atlassian.com/console/install/c85ff784-bb64-4611-bee8-4cab99d72f50?signature=AYABeBSkLQPriVLBG7Rq0s6AtTQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBCktXCtNDTQCYljkChQH6tAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDHFmcAwpxw7g56uMngIBEIA7Jqds3iNvACdD8tgxgAqrkPGq2yxvK9HPuUaTo0ogUd4n7NNiyR6E9smA38Myf4RMOWs3B1ntNDL7wP0AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEXjLBJ5%2B35YTHRik%2Fqq3L7AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMRJ0F6s%2FcZr3pMAvtAgEQgDsYQOvsd8o4rjvDRO4D8BUrNixAL45U44ecog6BMybDICGZ5bodTaC%2FVaeaVWfNzwlOf0kcJQsI8N2SPQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAdJSqs%2FtTkiDwsqevoS5oLAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyH%2FIqzW8NnpxkZEOgCARCAO9jgZe62lH9T8Cd0MsPx4GQLHvug%2FDvuN6Qhe9PIj8c4ICdzOOv%2FpEkAASkpfE9Zd%2B2aLP71XuuzMxwUAgAAAAAMAAAQAAAAAAAAAAAAAAAAAKIWR4dA2zBSq3BB8k%2FACPb%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI0TX3yRB4nK4KOQgxSW7WaD4vuYxpdjg5pzsWGE%2F3t6%2FT%2FpQvmAalc1Ym1pNlcsmKhPp1B3w6sR5DpH4nY0chMAvA%3D&product=jira), elige tu sitio, abre
   **Apps → Wavefront** y permite el acceso si Jira lo pide.
2. **Carga la demo:** elige idioma (EN / RU / ES), escribe la clave del proyecto y pulsa
   **Cargar datos de demostración**. En menos de un minuto tendrás una campaña de 12 locales en todos los
   estados: verificado, pendiente de revisión, bloqueado, en silencio, re-auditoría fallida.
   Crea incidencias reales de Jira en ese proyecto, todas marcadas DEMO.
3. **Revisa:** en **Pruebas por revisar**, compara una foto con la referencia, acepta una y
   devuelve otra con un motivo. La ola y los contadores se actualizan.
4. **Desbloquea:** en **Para hoy**, pulsa **Abrir tarea**: una tarea de Jira por causa sistémica.
5. **Sé el local:** en **Enlaces de los locales**, abre un enlace en tu móvil, marca la lista y
   haz una foto. Aparece en la lista de revisión y como adjunto en la tarea del local.
6. **Comprueba "Hecho":** abre la incidencia del release (**Implantación de …** arriba del panel)
   y pásala a **Hecho**. En segundos recibe un comentario de Wavefront y la etiqueta
   `wavefront-not-delivered`. Devuélvela para quitarla.
7. **Pregunta a Rovo:** abre el chat de Rovo, elige **Wavefront Analyst** y pregunta
   *"¿Cómo va la campaña actual? ¿Qué arreglamos primero?"*
   (El agente aparece donde Rovo está activado en el sitio. Todo lo demás funciona sin él.)
8. **Tu propia red:** pulsa **Nueva campaña** e importa tus locales como
   `Nombre; Región; teléfono y/o email` (el contacto es opcional).

**Re-verificar ahora** ejecuta el mismo trabajo que la programación diaria. Solo toma las
re-auditorías que ya vencieron (7 días después de aceptar), así que en una instalación nueva
suele mostrar 0.

## Cómo funciona

```mermaid
flowchart LR
  HQ["Oficina central<br/>usuario de Jira"] -->|campaña, revisión| UI["Panel de Wavefront<br/>página de Jira"]
  UI -->|invoke| R["Resolvers<br/>control de permisos"]
  R <--> KVS[("Almacenamiento Forge<br/>campañas, enlaces, pruebas")]
  R -->|epic, tareas, tareas de la oficina,<br/>comentarios, fotos| JIRA[("Jira<br/>tu sitio")]
  LOC["Personal del local<br/>cualquier móvil, sin sesión"] -->|enlace personal| WT["Web trigger<br/>formulario de prueba"]
  WT <--> KVS
  WT -->|foto como adjunto| JIRA
  SCH["Programación diaria"] -->|muestra de re-auditoría| KVS
  ROVO["Rovo: Wavefront Analyst"] -->|2 acciones de lectura + 1 de escritura confirmada| R
  ISSUE["Incidencia que lanzó<br/>el cambio"] -->|panel: hasta dónde llegó| UI
```

- **Jira es el sistema de registro.** Cada local es una incidencia, cada bloqueo sistémico es una
  incidencia con responsable, cada foto es un adjunto con historial.
- **El almacenamiento de Forge** guarda campañas, asignaciones, enlaces y datos de pruebas en la
  plataforma de Atlassian.
- **Sin servidores externos.** La app no declara hosts externos ni hace llamadas de IA de pago.

| Parte | Tecnología |
|---|---|
| Panel y panel de incidencia | Forge Custom UI (JS puro, esbuild) con los tokens de diseño de Atlassian, aspecto nativo de Jira |
| Backend | Funciones de Forge (Node.js), `@forge/resolver`, `@forge/api` |
| Formulario público y página de contacto | Forge web trigger con HTML generado en el servidor |
| Datos | Forge KVS + Jira REST API v3 |
| Programación | Forge scheduled trigger (re-auditoría diaria) |
| IA | Agente de Rovo con 2 acciones que comparten el código de cálculo del panel |
| Pruebas | `node --test`, 56 pruebas con una simulación en memoria de Forge y Jira; CI en GitHub Actions |

## Seguridad y privacidad

- **Mínimo privilegio:** solo `read:jira-work`, `write:jira-work` y `storage:app`.
- **Los permisos vienen de la propia Jira** y ante cualquier error se deniega. Ver requiere
  acceso al proyecto; revisar y los enlaces, administrador del proyecto; importar y la demo,
  administrador de Jira.
- **Los enlaces de los locales** son tokens aleatorios de 40 caracteres que caducan en 30 días, se
  revocan al instante y tienen límite de peticiones. Los tokens mal formados se rechazan antes de
  tocar el almacenamiento.
- **Cabeceras estrictas** en cada página pública: Content-Security-Policy, sin incrustación, sin
  referrer, sin caché, sin indexación.
- **Los contactos nunca viajan en una URL.** La página de contacto los lee en el servidor con una
  clave que caduca en 15 minutos, y solo la abren administradores del proyecto.
- **El agente de Rovo solo lee, salvo una acción confirmada** (comentar el estado en nombre
  del usuario). Nunca recibe contactos, tokens de enlaces ni comentarios.
- **Las fotos se quedan en tu Jira** como adjuntos, leídas con los permisos de quien mira.

Detalles: [SECURITY.md](SECURITY.md) · [PRIVACY.md](PRIVACY.md)

## Velocidad y fiabilidad

Medido en el sitio demo con una campaña de 12 locales y 7 fotos, en caliente:

| | Antes de optimizar | Ahora |
|---|---|---|
| Panel en pantalla | ~7,7 s | ~4,1–4,5 s |
| Todas las fotos cargadas | ~14,2 s | ~6,8–7,2 s |
| Se abre el formulario público | ~1 s | ~1 s |

Cómo: una sola petición trae la lista de campañas y el panel, las lecturas de almacenamiento van
en paralelo, las fotos cargan de tres en tres y la foto de referencia nunca bloquea la página.
Cuando Jira responde "demasiadas peticiones" (429), la app espera y reintenta hasta dos veces. El
flujo demo pasó tres ejecuciones seguidas en un sitio real.

## Cómo usamos la IA

- **Para construirla:** la app la diseñó un desarrollador en solitario con asistentes de
  programación con IA. El primer esqueleto se hizo con **Kiro** (se ve en el historial de Git); todo
  lo demás (plan, código, pruebas, revisión de seguridad y esta documentación) con **Claude Code**
  (Anthropic). Cada función se comprobó en un sitio real de Jira, no solo en
  pruebas.
- **Dentro del producto:** el agente de Rovo **Wavefront Analyst**. Responde en el idioma del
  usuario y solo con las cifras de Wavefront (dos acciones de lectura), puede publicar el estado
  en la incidencia del release tras la confirmación del usuario, y trata todo texto devuelto como
  datos, nunca como instrucciones.
- **Lo que decidimos no hacer:** ninguna IA decide si se acepta una prueba. Lo decide una persona.
  La detección de foto reutilizada es una huella determinista, no un modelo.

## Compilar y desplegar

Requiere Node.js 22 o 24 y Forge CLI.

```bash
npm install -g @forge/cli
```

```bash
npm install
```

```bash
npm test
```

```bash
npm run build
```

Para ejecutar tu propia copia, inicia sesión con `forge login`, crea tu propio id de app con
`forge register` (cambia el id en `manifest.yml`) y después:

```bash
forge deploy
```

```bash
forge install --site YOUR-SITE.atlassian.net --product jira
```

Ejecuta `npm run build` antes de cada despliegue que cambie `static/`.

| Ruta | Qué es |
|---|---|
| `src/resolver.js` | backend del panel |
| `src/webtrigger.js`, `src/proofPage.js`, `src/contactPage.js` | formulario público y página de contacto |
| `src/campaign.js`, `src/overview.js`, `src/reaudit.js` | lógica del dominio |
| `src/photoMatch.js` | aviso de foto reutilizada |
| `src/rovo.js`, `prompts/` | acciones e instrucciones del agente de Rovo |
| `static/ui.js`, `static/app/index.html` | panel |
| `static/panel.js`, `static/panel/` | panel de incidencia |
| `tests/` | pruebas automáticas |

## Límites honestos

- Aún no hay un piloto con un cliente real. Todo lo anterior se probó con datos demo en un sitio
  real de Jira.
- El aviso de foto reutilizada detecta la misma imagen, recomprimida o redimensionada. Una foto
  repetida o recortada no se detecta, y el aviso nunca rechaza nada por sí solo.
- Los resultados de re-auditoría se muestran solo para la muestra y no se extrapolan a la red.
- La "exposición estimada" es días de retraso × el efecto por día indicado. No es una pérdida.
- Los mensajes a los locales los envía una persona desde su propio teléfono o correo. Wavefront
  no envía SMS ni WhatsApp automáticamente.
- Todavía no se puede eliminar un local ni su contacto desde la app. Las incidencias de Jira y
  las fotos adjuntas se eliminan en Jira; ver [PRIVACY.md](PRIVACY.md).

## Próximos pasos

- Recordatorios automáticos programados a los locales en silencio.
- Más idiomas para los locales, empezando por el kazajo.
- Integraciones con sistemas de punto de venta, para comprobar "precios actualizados" con datos y
  no solo con una foto.
- Publicación en Atlassian Marketplace.
- Un conector de Teamwork Graph, para que el estado del despliegue de cada local aparezca en
  la búsqueda y el chat de Rovo en toda la empresa.

## Licencia

[MIT](LICENSE)
