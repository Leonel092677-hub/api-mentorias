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

import { CategoriasService } from './categorias.service.js';
import { CreateCategoriaDto } from './dto/create-categoria.dto.js';
import { QueryCategoriaDto } from './dto/query-categoria.dto.js';
import { UpdateCategoriaDto } from './dto/update-categoria.dto.js';

@ApiTags('categorias')
@Controller('categorias')
export class CategoriasController {
  constructor(private readonly categorias: CategoriasService) {}

  @Post()
  @ApiOperation({ summary: 'Crea un area de mentoria' })
  @ApiResponse({ status: 409, description: 'El nombre ya existe' })
  crear(@Body() dto: CreateCategoriaDto) {
    return this.categorias.create(dto);
  }

  @Get()
  listar(@Query() query: QueryCategoriaDto) {
    return this.categorias.findAll(query);
  }

  @Get(':id')
  @ApiResponse({ status: 404, description: 'No existe' })
  obtener(@Param('id', ParseIntPipe) id: number) {
    return this.categorias.findOne(id);
  }

  @Patch(':id')
  actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCategoriaDto) {
    return this.categorias.update(id, dto);
  }

  @Delete(':id')
  @ApiResponse({ status: 409, description: 'Tiene mentorias registradas' })
  eliminar(@Param('id', ParseIntPipe) id: number) {
    return this.categorias.remove(id);
  }
}
