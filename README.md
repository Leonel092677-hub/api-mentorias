# api-mentorias

Servicio REST de **Sistema de Gestión de Mentorías Académicas**.
APE de la Unidad 3 — Frameworks, Instituto Superior Tecnológico Almirante
Illingworth (AITEC).

Construido con **NestJS 12**, **Prisma 7** y **PostgreSQL**.

---

## El dominio

Un estudiante agenda una mentoría con un mentor sobre un área determinada.
La mentoría nace **pendiente**, el mentor la **acepta**, y al terminar se
marca como **realizada** con sus notas. En cualquier momento antes de
realizarse se puede **cancelar**.

| Tabla | Tipo | Qué guarda |
|---|---|---|
| `usuarios` | Maestra | Estudiantes y mentores, con su rol |
| `categorias` | Maestra | Áreas sobre las que se dan mentorías |
| `mentorias` | Transaccional | Cada cita agendada y su estado |

### Por qué las mentorías no se editan ni se borran

Una mentoría registra un hecho de la agenda académica. Corregirla borraría
historial: si se agendó por error, se **cancela** y queda constancia. Por eso
el recurso no expone `PUT` ni `DELETE`, solo las tres transiciones de estado.

---

## La regla difícil: la agenda del mentor

Un mentor no puede tener dos mentorías vivas a la misma hora. Esa regla
**no** se defiende leyendo la agenda antes de escribir:

```ts
// MAL: entre la lectura y la escritura otra peticion toma el mismo hueco
const ocupado = await tx.mentoria.findFirst({ where: { mentorId, agendadaPara } });
if (ocupado) throw new ConflictException(...);
await tx.mentoria.create({ ... });
```

La defiende un **índice único** `(mentor_id, agendada_para)` que la base de
datos evalúa al insertar. Si dos peticiones simultáneas piden el mismo hueco,
una inserta y la otra falla con `P2002`; esa segunda se traduce a **409** y su
transacción se deshace entera.

```ts
try {
  return await tx.mentoria.create({ data: { ... } });
} catch (error) {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw new ConflictException('El mentor ya tiene una mentoria agendada a esa hora');
  }
  throw error;
}
```

## Las transiciones de estado

Las tres siguen el mismo patrón: **la condición viaja dentro del `UPDATE`**,
de modo que dos peticiones simultáneas no pueden aceptar o cancelar la misma
mentoría dos veces.

```ts
const { count } = await tx.mentoria.updateMany({
  where: { id, estado: EstadoMentoria.PENDIENTE },
  data:  { estado: EstadoMentoria.ACEPTADA },
});

if (count === 0) {
  // Recien ahora se lee, y solo para dar el mensaje correcto:
  // 404 si no existe, 409 si ya cambio de estado.
}
```

La lectura ocurre **únicamente cuando el `UPDATE` ya falló**, y no participa
en la decisión. Esa es la diferencia entre comprobar-y-actuar (correcto en un
solo hilo, incorrecto en un servidor) y actuar condicionalmente.

### Qué transición permite qué

| Ruta | Desde | Hacia | Si no corresponde |
|---|---|---|---|
| `PATCH /mentorias/:id/aceptar` | PENDIENTE | ACEPTADA | 409 |
| `PATCH /mentorias/:id/realizar` | ACEPTADA | REALIZADA | 409 |
| `PATCH /mentorias/:id/cancelar` | PENDIENTE o ACEPTADA | CANCELADA | 409 |

---

## Rutas

| Método | Ruta | Respuestas |
|---|---|---|
| `GET` | `/health` | 200 — comprueba también la base de datos |
| `POST` | `/usuarios` | 201, 400, 409 (correo repetido) |
| `GET` | `/usuarios` | 200 — `?page&limit&rol&search` |
| `GET` | `/usuarios/:id` | 200, 404 |
| `PATCH` | `/usuarios/:id` | 200, 404 |
| `DELETE` | `/usuarios/:id` | 200, 404, 409 (participa en mentorías) |
| `POST` | `/categorias` | 201, 400, 409 |
| `GET` | `/categorias` | 200 — `?page&limit&search` |
| `GET` | `/categorias/:id` | 200, 404 |
| `PATCH` | `/categorias/:id` | 200, 404 |
| `DELETE` | `/categorias/:id` | 200, 404, 409 (tiene mentorías) |
| `POST` | `/mentorias` | 201, 400, 404, 409 |
| `GET` | `/mentorias` | 200 — `?page&limit&estado&mentorId&estudianteId` |
| `GET` | `/mentorias/:id` | 200, 404 |
| `PATCH` | `/mentorias/:id/aceptar` | 200, 404, 409 |
| `PATCH` | `/mentorias/:id/realizar` | 200, 404, 409 |
| `PATCH` | `/mentorias/:id/cancelar` | 200, 404, 409 |

Documentación navegable en **`/docs`** (OpenAPI generada desde el código).

---

## Defensas que no dependen del código

La migración `init` escribe en la propia base las reglas que no se deben
poder violar, aunque alguien escriba por fuera de la API:

```sql
CREATE UNIQUE INDEX "mentorias_mentor_id_agendada_para_key"
    ON "mentorias"("mentor_id", "agendada_para");

ALTER TABLE "mentorias" ADD CONSTRAINT "mentorias_duracion_valida"
    CHECK ("duracion_min" > 0 AND "duracion_min" <= 480);

ALTER TABLE "mentorias" ADD CONSTRAINT "mentorias_partes_distintas"
    CHECK ("estudiante_id" <> "mentor_id");
```

Las claves foráneas usan `ON DELETE RESTRICT`: borrar un usuario o una
categoría con mentorías registradas falla, en lugar de borrarlas en cascada.

---

## Cómo levantarlo

```bash
npm install
cp .env.example .env     # y poner las conexiones reales
npx prisma migrate deploy
npm run start:dev
```

| Comando | Qué hace |
|---|---|
| `npm run start:dev` | Arranca en modo desarrollo |
| `npm run build` | Compila a `dist/` |
| `npm run lint` | Análisis estático con comprobación de tipos |
| `npm test` | Pruebas unitarias |

El archivo `.env` está excluido del control de versiones. Ni la cadena de
conexión ni ningún otro secreto aparecen en el repositorio ni en su historial.

---

## Pruebas

Ocho pruebas unitarias cubren lo que de verdad puede romperse:

- Se agenda cuando las tres partes existen y están activas.
- El mentor se busca **exigiendo el rol**: un estudiante no puede mentorear.
- 404 si el mentor, el estudiante o la categoría no existen o están inactivos.
- Aceptar exige el estado dentro del `UPDATE` y **no lee antes de escribir**.
- 409 al aceptar una mentoría que ya dejó de estar pendiente.
- 404 al aceptar una mentoría inexistente.
- Cancelar acepta tanto pendientes como aceptadas.
- Realizar solo cierra una mentoría que estaba aceptada.

```bash
npm test
```

---

## Autor

**Leonel Alejandro Zambrano Uriña** — Semestre 5, Tecnología Superior en
Desarrollo de Software.
Docente: Ing. Alex Alberto García Arias — Periodo 2026-2027.
