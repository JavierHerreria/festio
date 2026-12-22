/*
  Warnings:

  - A unique constraint covering the columns `[id_transaccion]` on the table `compra` will be added. If there are existing duplicate values, this will fail.
  - Made the column `id_festival` on table `abono` required. This step will fail if there are existing NULL values in that column.
  - Added the required column `cantidad` to the `compra` table without a default value. This is not possible if the table is not empty.
  - Made the column `verificacion` on table `empresa` required. This step will fail if there are existing NULL values in that column.
  - Made the column `id_compra` on table `entrada` required. This step will fail if there are existing NULL values in that column.
  - Made the column `saldo` on table `entrada` required. This step will fail if there are existing NULL values in that column.
  - Made the column `id_empresa` on table `festival` required. This step will fail if there are existing NULL values in that column.
  - Made the column `estado` on table `festival` required. This step will fail if there are existing NULL values in that column.
  - Made the column `bloqueada` on table `usuario` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "abono" ALTER COLUMN "id_festival" SET NOT NULL;

-- AlterTable
ALTER TABLE "cliente" ALTER COLUMN "apellidos" SET DATA TYPE VARCHAR(150);

-- AlterTable
ALTER TABLE "compra" ADD COLUMN     "cantidad" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "empresa" ALTER COLUMN "persona_contacto" SET DATA TYPE VARCHAR(150),
ALTER COLUMN "verificacion" SET NOT NULL;

-- AlterTable
ALTER TABLE "entrada" ALTER COLUMN "id_compra" SET NOT NULL,
ALTER COLUMN "saldo" SET NOT NULL;

-- AlterTable
ALTER TABLE "festival" ALTER COLUMN "id_empresa" SET NOT NULL,
ALTER COLUMN "ubicacion" DROP NOT NULL,
ALTER COLUMN "estado" SET NOT NULL;

-- AlterTable
ALTER TABLE "usuario" ALTER COLUMN "bloqueada" SET NOT NULL;

-- DropEnum
DROP TYPE "estado_festival";

-- CreateIndex
CREATE INDEX "idx_abono_festival" ON "abono"("id_festival");

-- CreateIndex
CREATE INDEX "idx_artista_nombre" ON "artista"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "compra_id_transaccion_key" ON "compra"("id_transaccion");

-- CreateIndex
CREATE INDEX "idx_compra_abono" ON "compra"("id_tipo_abono");

-- CreateIndex
CREATE INDEX "idx_compra_cliente" ON "compra"("id_cliente");

-- CreateIndex
CREATE INDEX "idx_entrada_compra" ON "entrada"("id_compra");

-- CreateIndex
CREATE INDEX "idx_festival_empresa" ON "festival"("id_empresa");

-- CreateIndex
CREATE INDEX "idx_festival_estado" ON "festival"("estado");

-- CreateIndex
CREATE INDEX "idx_usuario_correo" ON "usuario"("correo");

-- CreateIndex
CREATE INDEX "idx_usuario_rol" ON "usuario"("rol");

-- RenameForeignKey
ALTER TABLE "abono" RENAME CONSTRAINT "abono_id_festival_fkey" TO "fk_abono_festival";

-- RenameForeignKey
ALTER TABLE "cliente" RENAME CONSTRAINT "cliente_id_usuario_fkey" TO "fk_cliente_usuario";

-- RenameForeignKey
ALTER TABLE "compra" RENAME CONSTRAINT "compra_id_cliente_fkey" TO "fk_compra_cliente";

-- RenameForeignKey
ALTER TABLE "compra" RENAME CONSTRAINT "compra_id_tipo_abono_fkey" TO "fk_compra_abono";

-- RenameForeignKey
ALTER TABLE "empresa" RENAME CONSTRAINT "empresa_id_usuario_fkey" TO "fk_empresa_usuario";

-- RenameForeignKey
ALTER TABLE "entrada" RENAME CONSTRAINT "entrada_id_compra_fkey" TO "fk_entrada_compra";

-- RenameForeignKey
ALTER TABLE "festival" RENAME CONSTRAINT "festival_id_empresa_fkey" TO "fk_festival_empresa";

-- RenameForeignKey
ALTER TABLE "festival_artista" RENAME CONSTRAINT "festival_artista_id_artista_fkey" TO "fk_festival_artista_artista";

-- RenameForeignKey
ALTER TABLE "festival_artista" RENAME CONSTRAINT "festival_artista_id_festival_fkey" TO "fk_festival_artista_festival";
