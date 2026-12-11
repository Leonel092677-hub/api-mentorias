import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateCategoriaDto } from './dto/create-categoria.dto.js';
import { QueryCategoriaDto } from './dto/query-categoria.dto.js';
import { UpdateCategoriaDto } from './dto/update-categoria.dto.js';

@Injectable()
export class CategoriasService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreateCategoriaDto) {
    return this.prisma.categoria.create({ data: dto });
  }

  async findAll(query: QueryCategoriaDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const where: Prisma.CategoriaWhereInput = query.search
      ? { nombre: { contains: query.search, mode: 'insensitive' } }
      : {};

    const [data, total] = await this.prisma.$transaction([
      this.prisma.categoria.findMany({
        where,
        orderBy: { nombre: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.categoria.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: number) {
    const categoria = await this.prisma.categoria.findUnique({ where: { id } });
    if (!categoria) throw new NotFoundException(`La categoria ${id} no existe`);
    return categoria;
  }

  async update(id: number, dto: UpdateCategoriaDto) {
    await this.findOne(id);
    return this.prisma.categoria.update({ where: { id }, data: dto });
  }

  async remove(id: number) {
    const mentorias = await this.prisma.mentoria.count({
      where: { categoriaId: id },
    });

    if (mentorias > 0) {
      throw new ConflictException(
        `La categoria ${id} tiene ${mentorias} mentorias registradas`,
      );
    }

    await this.findOne(id);
    return this.prisma.categoria.delete({ where: { id } });
  }
}
