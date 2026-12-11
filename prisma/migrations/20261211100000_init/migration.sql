-- CreateEnum
CREATE TYPE "RolUsuario" AS ENUM ('ESTUDIANTE', 'MENTOR');

-- CreateEnum
CREATE TYPE "EstadoMentoria" AS ENUM ('PENDIENTE', 'ACEPTADA', 'REALIZADA', 'CANCELADA');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "rol" "RolUsuario" NOT NULL DEFAULT 'ESTUDIANTE',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categorias" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "creada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "categorias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mentorias" (
    "id" SERIAL NOT NULL,
    "estudiante_id" INTEGER NOT NULL,
    "mentor_id" INTEGER NOT NULL,
    "categoria_id" INTEGER NOT NULL,
    "agendada_para" TIMESTAMP(3) NOT NULL,
    "duracion_min" INTEGER NOT NULL DEFAULT 60,
    "estado" "EstadoMentoria" NOT NULL DEFAULT 'PENDIENTE',
    "notas" TEXT,
    "creada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mentorias_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");
CREATE INDEX "usuarios_rol_idx" ON "usuarios"("rol");
CREATE UNIQUE INDEX "categorias_nombre_key" ON "categorias"("nombre");
CREATE INDEX "mentorias_estudiante_id_idx" ON "mentorias"("estudiante_id");
CREATE INDEX "mentorias_agendada_para_idx" ON "mentorias"("agendada_para");
CREATE INDEX "mentorias_estado_idx" ON "mentorias"("estado");

-- La agenda del mentor: no puede haber dos mentorias a la misma hora.
CREATE UNIQUE INDEX "mentorias_mentor_id_agendada_para_key"
    ON "mentorias"("mentor_id", "agendada_para");

-- La duracion debe ser positiva y razonable, lo diga quien lo diga.
ALTER TABLE "mentorias"
    ADD CONSTRAINT "mentorias_duracion_valida"
    CHECK ("duracion_min" > 0 AND "duracion_min" <= 480);

-- Un estudiante no se puede agendar consigo mismo.
ALTER TABLE "mentorias"
    ADD CONSTRAINT "mentorias_partes_distintas"
    CHECK ("estudiante_id" <> "mentor_id");

-- AddForeignKey
ALTER TABLE "mentorias" ADD CONSTRAINT "mentorias_estudiante_id_fkey"
    FOREIGN KEY ("estudiante_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "mentorias" ADD CONSTRAINT "mentorias_mentor_id_fkey"
    FOREIGN KEY ("mentor_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "mentorias" ADD CONSTRAINT "mentorias_categoria_id_fkey"
    FOREIGN KEY ("categoria_id") REFERENCES "categorias"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
