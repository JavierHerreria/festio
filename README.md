# fest.io

[![CI](https://github.com/JavierHerreria/festio/actions/workflows/ci.yml/badge.svg)](https://github.com/JavierHerreria/festio/actions/workflows/ci.yml)

Plataforma web para gestionar festivales: las empresas los publican y venden abonos, y los clientes compran, reciben sus entradas con QR y recargan saldo para pagar dentro del recinto.

Proyecto final en equipo de la asignatura PSE, Ingeniería Informática de Servicios y Aplicaciones, Universidad de Valladolid (mayo de 2026).

![Portada con los festivales disponibles](docs/capturas/portada.png)

## Qué hace

**Cliente**
- Consulta los festivales y sus artistas
- Compra abonos y recibe una entrada con QR por cada uno
- Recarga saldo en cada entrada
- Revisa su historial y pide la devolución si se cancela el festival

**Empresa**
- Crea, publica, edita y cancela festivales
- Gestiona tipos de abono, precios y stock
- Busca artistas y los añade al cartel
- Consulta sus ventas y las exporta a Excel

**Administrador**
- Verifica o rechaza las empresas que se registran

## Capturas

| | |
|---|---|
| ![Compra de dos abonos con el aviso de pago simulado](docs/capturas/compra.png) Compra | ![Entradas del cliente con su código QR](docs/capturas/entradas.png) Entradas con QR |
| ![Festivales de una empresa](docs/capturas/panel-empresa.png) Panel de empresa | ![Informe económico de una empresa](docs/capturas/ventas.png) Ventas |
| ![Solicitudes de empresas y empresas activas](docs/capturas/administracion.png) Administración | |

## Tecnologías

| Parte | Tecnologías |
|---|---|
| Cliente | React 19, TypeScript, Vite, Material UI, React Router |
| Servidor | Node.js, Express 5, TypeScript, Zod, Passport (JWT), Pino |
| Datos | PostgreSQL, Prisma |
| Tests y CI | Vitest, Supertest, GitHub Actions |
| Documentación | Swagger, en `/api/docs` |

El servidor separa rutas, controladores y servicios, y protege cada ruta según el rol del usuario.

## Cómo ejecutarlo

Necesitas Node.js 22 o superior y PostgreSQL. No hace falta ninguna API externa: los pagos y la búsqueda de artistas están simulados.

**Servidor**

```bash
cd Servidor
npm install
cp .env.example .env
```

Edita `.env`:

- `DATABASE_URL`: tu conexión a PostgreSQL. Si lo instalaste con Homebrew, el usuario es el de tu equipo y no lleva contraseña: `postgresql://TU_USUARIO@localhost:5432/festio?schema=public`
- `JWT_SECRET`: cámbialo por un texto aleatorio de al menos 32 caracteres, por ejemplo el que genera `openssl rand -hex 32`
- `DATABASE_URL_TEST`: solo para ejecutar los tests

El resto de valores sirven tal como están.

Después sigue con:

```bash
npx prisma migrate deploy
npx prisma db seed
npm start
```

**Cliente**, en otra terminal

```bash
cd cliente
npm install
cp .env.example .env
npm run dev
```

Abre http://localhost:5173 en el navegador.

**Cuentas de prueba** (solo para uso local)

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `administrador@fest.io` | `admin1234` |
| Empresa | `empresa@festio.com` | `empresa1234` |
| Cliente | `cliente@festio.com` | `cliente1234` |

## Pagos y artistas simulados

Durante el curso, los pagos y la búsqueda de artistas usaban una API de la asignatura que ya no está disponible. Ahora el servidor incluye una versión simulada de ambos servicios, activa por defecto (`EXTERNAL_API_MODE=simulada`), que funciona sin internet.

El resultado del pago depende del número de tarjeta. El titular, la caducidad y el CVV pueden ser cualquiera con formato válido:

| Tarjeta | Resultado |
|---|---|
| `4242 4242 4242 4242` | Aprobada |
| `4000 0000 0000 0002` | Rechazada |
| `4000 0000 0000 0119` | Pasarela no disponible |
| Cualquier otra | Rechazada |

No introduzcas una tarjeta real. Los 40 artistas son inventados y se buscan por nombre o género, por ejemplo "rock".

El código que llamaba a la API original se conserva con `EXTERNAL_API_MODE=real`, que necesita un servicio compatible y las variables `MUSIC_API_*`. No se ha podido volver a probar.

## Tests

Usan PostgreSQL real, en una base aparte que se vacía en cada ejecución. Por seguridad, su nombre debe terminar en `_test`. Pon su conexión en `DATABASE_URL_TEST`, dentro de `Servidor/.env`, y ejecuta:

```bash
cd Servidor
npm test
```

Si la base no existe, se crea sola. Los tests cubren el acceso y los permisos, la compra, la devolución y la recarga, con sus fallos y con peticiones simultáneas.

## Decisiones técnicas

- **Reservar antes de cobrar.** La compra descuenta el stock y queda `PENDIENTE`; después se cobra y se confirma o se libera. Si dos personas compran a la vez la última entrada, una recibe un 409 y no se le cobra.
- **Cobrar fuera de la transacción.** La pasarela puede tardar segundos. Dentro de una transacción, ese tiempo mantendría bloqueada la fila del stock y ocupada una conexión. A cambio, hay que deshacer a mano: si el cobro sale bien y falla la confirmación, se pide la devolución.
- **Reclamar la devolución con un cambio de estado condicionado.** Solo una petición consigue pasar la compra de `APROBADA` a `REEMBOLSADA`, así que no se devuelve dos veces. Si falla la pasarela, se deshace.
- **Consultar la cuenta en cada petición.** El token solo lleva el identificador. El rol, el bloqueo y la verificación se leen de la base de datos, de modo que bloquear una cuenta tiene efecto inmediato. Cuesta una consulta por clave primaria en cada petición autenticada.

## Limitaciones conocidas

- Si la pasarela no responde a tiempo, no se sabe si llegó a cobrar. La compra se da por rechazada. Lo correcto sería enviar una clave de idempotencia y consultar después el estado del cobro.
- Si el servidor se detiene a mitad de una compra, esta queda `PENDIENTE` y su stock reservado. Falta un proceso que revise esas compras.
- El registro indica si un correo ya existe, lo que permite averiguar qué cuentas hay.
- En el informe de ventas, las unidades restantes salen más bajas de lo real, porque se restan las vendidas de un stock que ya las tiene descontadas.
- El saldo recargado no se devuelve si se cancela el festival. La aplicación lo avisa antes de recargar.
- La biblioteca que genera los Excel (`xlsx`) tiene vulnerabilidades conocidas sin corregir en npm. Aquí solo se usa para escribir archivos, no para leerlos.
- Los tests cubren el servidor, no el cliente.

## Equipo

- **Javier Herrería Martín:** la mayor parte del cliente, festivales, ventas, entradas y saldo, e integración con la API de artistas
- **Álvaro Mercado:** modelo de datos, registro, inicio de sesión y verificación de empresas
- **Juan Fernández:** compra y devolución de abonos, integración con la pasarela de pago, documentación de la API y despliegue

Mejoras posteriores a la entrega (diciembre de 2026): Javier Herrería Martín. Servicios externos simulados, corrección de pagos, stock y acceso, tests y CI.

Este repositorio es una copia limpia del original, sin su historial de commits.
