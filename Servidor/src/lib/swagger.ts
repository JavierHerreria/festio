import swaggerJSDoc from 'swagger-jsdoc';
import type { Options } from 'swagger-jsdoc';

const swaggerOptions: Options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'fest.io API',
      version: '1.0.0',
      description:
        'Documentación OpenAPI de la API REST de fest.io para la práctica final de PSE.',
    },
    servers: [
      {
        url: 'http://localhost:3003/api',
        description: 'Servidor local de desarrollo',
      },
    ],
    tags: [
      {
        name: 'Auth',
        description: 'Registro, inicio de sesión y autenticación',
      },
      {
        name: 'Admin',
        description: 'Gestión administrativa de empresas y usuarios',
      },
      {
        name: 'Festivales',
        description: 'Gestión y consulta de festivales',
      },
      {
        name: 'Artistas',
        description: 'Consulta e integración de información musical',
      },
      {
        name: 'Abonos',
        description: 'Compra, histórico y devolución de abonos',
      },
      {
        name: 'Config',
        description: 'Configuración pública del servidor',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Introduce el token JWT obtenido en el login.',
        },
      },
      schemas: {
        ErrorResponse: {
          type: 'object',
          properties: {
            error: {
              type: 'string',
              example: 'Mensaje de error',
            },
          },
        },
        LoginRequest: {
          type: 'object',
          required: ['correo', 'contrasenia'],
          properties: {
            correo: {
              type: 'string',
              format: 'email',
              example: 'cliente@festio.com',
            },
            contrasenia: {
              type: 'string',
              format: 'password',
              example: 'Password123',
            },
          },
        },
        CompraAbonoRequest: {
          type: 'object',
          required: [
            'id_tipo_abono',
            'cantidad',
            'cardHolder',
            'cardNumber',
            'expiryDate',
            'cvv',
          ],
          properties: {
            id_tipo_abono: {
              type: 'integer',
              example: 1,
            },
            cantidad: {
              type: 'integer',
              example: 2,
            },
            cardHolder: {
              type: 'string',
              example: 'Juan Fernández',
            },
            cardNumber: {
  type: 'string',
  example: 'NDI0MjQyNDI0MjQyNDI0Mg==',
  description:
    'Número completo de tarjeta codificado en Base64. Se decodifica en backend solo para enviarlo a la pasarela y nunca se persiste.',
},
            expiryDate: {
              type: 'string',
              example: '12/27',
            },
            cvv: {
  type: 'string',
  example: 'MTIz',
  description:
    'CVV/CVC codificado en Base64. Se decodifica en backend solo para enviarlo a la pasarela y nunca se persiste.',
},
          },
        },
      },
    },
  },
  apis: ['./src/routes/*.ts', './src/controllers/*.ts'],
};

export const swaggerSpec = swaggerJSDoc(swaggerOptions);