import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { CreateUsuarioDto } from './dto/create-usuario.dto.js';
import { QueryUsuarioDto } from './dto/query-usuario.dto.js';
import { UpdateUsuarioDto } from './dto/update-usuario.dto.js';
import { UsuariosService } from './usuarios.service.js';

@ApiTags('usuarios')
@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly usuarios: UsuariosService) {}

  @Post()
  @ApiOperation({ summary: 'Registra un estudiante o un mentor' })
  @ApiResponse({ status: 201, description: 'Usuario creado' })
  @ApiResponse({ status: 409, description: 'El correo ya esta registrado' })
  crear(@Body() dto: CreateUsuarioDto) {
    return this.usuarios.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Lista usuarios con filtros y paginacion' })
  listar(@Query() query: QueryUsuarioDto) {
    return this.usuarios.findAll(query);
  }

  @Get(':id')
  @ApiResponse({ status: 404, description: 'No existe' })
  obtener(@Param('id', ParseIntPipe) id: number) {
    return this.usuarios.findOne(id);
  }

  @Patch(':id')
  actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateUsuarioDto) {
    return this.usuarios.update(id, dto);
  }

  @Delete(':id')
  @ApiResponse({ status: 409, description: 'Participa en mentorias' })
  eliminar(@Param('id', ParseIntPipe) id: number) {
    return this.usuarios.remove(id);
  }
}
