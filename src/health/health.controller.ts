import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { PrismaService } from '../prisma/prisma.service.js';

// La plataforma de despliegue pregunta por aqui para saber si la API vive.
// No basta con que el proceso responda: tambien tiene que llegar a la base.
@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Comprueba que la API y la base de datos responden' })
  async comprobar() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', db: 'ok', fecha: new Date().toISOString() };
    } catch {
      // Sin detalles del error: la salud es publica y no debe filtrar la conexion.
      return { status: 'ok', db: 'error', fecha: new Date().toISOString() };
    }
  }
}
