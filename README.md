# fest.io

Plataforma web para gestionar festivales: las empresas los publican y venden abonos, y los clientes compran, reciben sus entradas con QR y recargan saldo para pagar dentro del recinto.

Proyecto final en equipo de la asignatura PSE, Ingeniería Informática de Servicios y Aplicaciones, Universidad de Valladolid (mayo de 2026).

## Qué hace

**Cliente**
- Consulta los festivales y sus artistas
- Compra abonos y recibe una entrada con QR por cada uno
- Recarga saldo en cada entrada
- Revisa su historial y pide la devolución si se cancela el festival

**Empresa**
- Crea, publica, edita y cancela festivales
- Gestiona tipos de abono, precios y stock
- Busca artistas en una API externa y los añade al cartel
- Consulta sus ventas y las exporta a Excel

**Administrador**
- Verifica o rechaza las empresas que se registran

## Tecnologías

| Parte | Tecnologías |
|---|---|
| Cliente | React 19, TypeScript, Vite, Material UI, React Router |
| Servidor | Node.js, Express 5, TypeScript, Zod, Passport (JWT), Pino |
| Datos | PostgreSQL, Prisma |
| Documentación | Swagger, en `/api/docs` |

El servidor separa rutas, controladores y servicios, y protege cada ruta según el rol del usuario.

## Cómo ejecutarlo

Necesitas Node.js 22 o superior y PostgreSQL.

**Servidor**

```bash
cd Servidor
npm install
cp .env.example .env
```

Edita `.env`:

- `DATABASE_URL`: tu conexión a PostgreSQL. Si lo instalaste con Homebrew, el usuario es el de tu equipo y no lleva contraseña: `postgresql://TU_USUARIO@localhost:5432/festio?schema=public`
- `JWT_SECRET`: cámbialo por un texto aleatorio de al menos 32 caracteres, por ejemplo el que genera `openssl rand -hex 32`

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

## API externa

La pasarela de pago simulada y la búsqueda de artistas usaban una API proporcionada por la asignatura durante el curso. Las credenciales no se incluyen, así que en esta copia **no funcionan las compras, las recargas, las devoluciones ni la búsqueda de artistas**. El resto sí, con los datos de prueba.

## Limitaciones conocidas

- El pago se cobra antes de reservar el stock. Si dos clientes compran a la vez la última entrada, uno puede pagar sin recibirla. Lo correcto sería reservar primero y confirmar o liberar según el resultado del pago.
- El estado de bloqueo viaja en el token, así que bloquear una cuenta no tiene efecto hasta que este caduca (8 horas).
- El inicio de sesión responde distinto si el correo no existe, lo que permite averiguar qué cuentas hay.
- No hay pruebas automáticas.

## Equipo

- **Javier Herrería Martín:** la mayor parte del cliente, festivales, ventas, entradas y saldo, e integración con la API de artistas
- **Álvaro Mercado:** modelo de datos, registro, inicio de sesión y verificación de empresas
- **Juan Fernández:** compra y devolución de abonos, integración con la pasarela de pago, documentación de la API y despliegue

Este repositorio es una copia limpia del original, sin su historial de commits.
