import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { CerrarMentoriaDto } from './dto/cerrar-mentoria.dto.js';
import { CreateMentoriaDto } from './dto/create-mentoria.dto.js';
import { QueryMentoriaDto } from './dto/query-mentoria.dto.js';
import { MentoriasService } from './mentorias.service.js';

/// Tabla transaccional: se agenda y se le hace avanzar de estado.
/// No hay PUT ni DELETE. Una mentoria que no ocurrio se cancela, no se borra.
@ApiTags('mentorias')
@Controller('mentorias')
export class MentoriasController {
  constructor(private readonly mentorias: MentoriasService) {}

  @Post()
  @ApiOperation({ summary: 'Agenda una mentoria' })
  @ApiResponse({ status: 201, description: 'Mentoria agendada' })
  @ApiResponse({ status: 400, description: 'Datos invalidos' })
  @ApiResponse({ status: 404, description: 'Estudiante, mentor o categoria inexistente' })
  @ApiResponse({ status: 409, description: 'El mentor ya tiene esa hora ocupada' })
  crear(@Body() dto: CreateMentoriaDto) {
    return this.mentorias.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Lista mentorias con filtros y paginacion' })
  listar(@Query() query: QueryMentoriaDto) {
    return this.mentorias.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtiene una mentoria' })
  @ApiResponse({ status: 404, description: 'No existe' })
  obtener(@Param('id', ParseIntPipe) id: number) {
    return this.mentorias.findOne(id);
  }

  @Patch(':id/aceptar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'El mentor acepta una mentoria pendiente' })
  @ApiResponse({ status: 409, description: 'La mentoria no esta pendiente' })
  aceptar(@Param('id', ParseIntPipe) id: number) {
    return this.mentorias.aceptar(id);
  }

  @Patch(':id/realizar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cierra una mentoria aceptada y guarda sus notas' })
  @ApiResponse({ status: 409, description: 'La mentoria no esta aceptada' })
  realizar(@Param('id', ParseIntPipe) id: number, @Body() dto: CerrarMentoriaDto) {
    return this.mentorias.realizar(id, dto);
  }

  @Patch(':id/cancelar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancela una mentoria pendiente o aceptada' })
  @ApiResponse({ status: 409, description: 'Ya fue realizada o cancelada' })
  cancelar(@Param('id', ParseIntPipe) id: number) {
    return this.mentorias.cancelar(id);
  }
}
