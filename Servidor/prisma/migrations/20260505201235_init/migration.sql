-- CreateEnum
CREATE TYPE "EstadoCompra" AS ENUM ('APROBADA', 'RECHAZADA', 'REEMBOLSADA');

-- CreateEnum
CREATE TYPE "EstadoFestival" AS ENUM ('BORRADOR', 'ACTIVO', 'CANCELADO', 'FINALIZADO');

-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('ADMIN', 'CLIENTE', 'EMPRESA');

-- CreateEnum
CREATE TYPE "estado_festival" AS ENUM ('Activo', 'Cancelado');

-- CreateTable
CREATE TABLE "artista" (
    "id_artista" SERIAL NOT NULL,
    "id_spotify" VARCHAR(255),
    "nombre" VARCHAR(255) NOT NULL,
    "popularidad" INTEGER,
    "imagen_url" TEXT,
    "seguidores" INTEGER,
    "generos" TEXT,

    CONSTRAINT "artista_pkey" PRIMARY KEY ("id_artista")
);

-- CreateTable
CREATE TABLE "cliente" (
    "id_usuario" INTEGER NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "apellidos" VARCHAR(100) NOT NULL,
    "dni" VARCHAR(20) NOT NULL,
    "fecha_nac" DATE NOT NULL,

    CONSTRAINT "cliente_pkey" PRIMARY KEY ("id_usuario")
);

-- CreateTable
CREATE TABLE "compra" (
    "id_compra" SERIAL NOT NULL,
    "id_cliente" INTEGER,
    "id_tipo_abono" INTEGER,
    "fecha" TIMESTAMP(6) NOT NULL,
    "compra_total" DECIMAL(10,2) NOT NULL,
    "estado" "EstadoCompra" NOT NULL,
    "id_transaccion" VARCHAR(255),
    "cardlast4" VARCHAR(4),

    CONSTRAINT "compra_pkey" PRIMARY KEY ("id_compra")
);

-- CreateTable
CREATE TABLE "empresa" (
    "id_usuario" INTEGER NOT NULL,
    "cif" VARCHAR(20) NOT NULL,
    "razon_social" VARCHAR(255) NOT NULL,
    "domicilio" VARCHAR(255) NOT NULL,
    "persona_contacto" VARCHAR(100) NOT NULL,
    "verificacion" BOOLEAN DEFAULT false,

    CONSTRAINT "empresa_pkey" PRIMARY KEY ("id_usuario")
);

-- CreateTable
CREATE TABLE "entrada" (
    "id_entrada" SERIAL NOT NULL,
    "id_compra" INTEGER,
    "codigo_qr" VARCHAR(255) NOT NULL,
    "saldo" DECIMAL(10,2) DEFAULT 0.00,

    CONSTRAINT "entrada_pkey" PRIMARY KEY ("id_entrada")
);

-- CreateTable
CREATE TABLE "festival" (
    "id_festival" SERIAL NOT NULL,
    "id_empresa" INTEGER,
    "nombre" VARCHAR(255) NOT NULL,
    "descripcion" TEXT,
    "ubicacion" VARCHAR(255) NOT NULL,
    "aforo" INTEGER NOT NULL,
    "estado" "EstadoFestival" DEFAULT 'BORRADOR',
    "fecha_ini" TIMESTAMP(6) NOT NULL,
    "fecha_fin" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "festival_pkey" PRIMARY KEY ("id_festival")
);

-- CreateTable
CREATE TABLE "festival_artista" (
    "id_festival" INTEGER NOT NULL,
    "id_artista" INTEGER NOT NULL,

    CONSTRAINT "festival_artista_pkey" PRIMARY KEY ("id_festival","id_artista")
);

-- CreateTable
CREATE TABLE "usuario" (
    "id" SERIAL NOT NULL,
    "correo" VARCHAR(255) NOT NULL,
    "contrasenia" VARCHAR(255) NOT NULL,
    "rol" "Rol" NOT NULL,
    "telefono" VARCHAR(20),
    "bloqueada" BOOLEAN DEFAULT false,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "abono" (
    "id_tipo_abono" SERIAL NOT NULL,
    "id_festival" INTEGER,
    "tipo_abono" VARCHAR(100) NOT NULL,
    "descripcion" TEXT DEFAULT 'Acceso al evento',
    "precio" DECIMAL(10,2) NOT NULL,
    "stock" INTEGER NOT NULL,

    CONSTRAINT "abono_pkey" PRIMARY KEY ("id_tipo_abono")
);

-- CreateIndex
CREATE UNIQUE INDEX "artista_id_spotify_key" ON "artista"("id_spotify");

-- CreateIndex
CREATE UNIQUE INDEX "cliente_dni_key" ON "cliente"("dni");

-- CreateIndex
CREATE UNIQUE INDEX "empresa_cif_key" ON "empresa"("cif");

-- CreateIndex
CREATE UNIQUE INDEX "entrada_codigo_qr_key" ON "entrada"("codigo_qr");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_correo_key" ON "usuario"("correo");

-- AddForeignKey
ALTER TABLE "cliente" ADD CONSTRAINT "cliente_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "compra" ADD CONSTRAINT "compra_id_cliente_fkey" FOREIGN KEY ("id_cliente") REFERENCES "cliente"("id_usuario") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "compra" ADD CONSTRAINT "compra_id_tipo_abono_fkey" FOREIGN KEY ("id_tipo_abono") REFERENCES "abono"("id_tipo_abono") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "empresa" ADD CONSTRAINT "empresa_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "entrada" ADD CONSTRAINT "entrada_id_compra_fkey" FOREIGN KEY ("id_compra") REFERENCES "compra"("id_compra") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "festival" ADD CONSTRAINT "festival_id_empresa_fkey" FOREIGN KEY ("id_empresa") REFERENCES "empresa"("id_usuario") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "festival_artista" ADD CONSTRAINT "festival_artista_id_artista_fkey" FOREIGN KEY ("id_artista") REFERENCES "artista"("id_artista") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "festival_artista" ADD CONSTRAINT "festival_artista_id_festival_fkey" FOREIGN KEY ("id_festival") REFERENCES "festival"("id_festival") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "abono" ADD CONSTRAINT "abono_id_festival_fkey" FOREIGN KEY ("id_festival") REFERENCES "festival"("id_festival") ON DELETE CASCADE ON UPDATE NO ACTION;
