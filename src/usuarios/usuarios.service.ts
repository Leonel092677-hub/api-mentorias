import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateUsuarioDto } from './dto/create-usuario.dto.js';
import { QueryUsuarioDto } from './dto/query-usuario.dto.js';
import { UpdateUsuarioDto } from './dto/update-usuario.dto.js';

@Injectable()
export class UsuariosService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreateUsuarioDto) {
    return this.prisma.usuario.create({ data: dto });
  }

  async findAll(query: QueryUsuarioDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const where: Prisma.UsuarioWhereInput = {
      ...(query.rol && { rol: query.rol }),
      ...(query.search && {
        OR: [
          { nombre: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.usuario.findMany({
        where,
        orderBy: { nombre: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.usuario.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: number) {
    const usuario = await this.prisma.usuario.findUnique({ where: { id } });
    if (!usuario) throw new NotFoundException(`El usuario ${id} no existe`);
    return usuario;
  }

  async update(id: number, dto: UpdateUsuarioDto) {
    await this.findOne(id);
    return this.prisma.usuario.update({ where: { id }, data: dto });
  }

  /// Una persona con mentorias registradas no se borra: se desactiva.
  /// Borrarla dejaria mentorias sin una de sus partes.
  async remove(id: number) {
    const mentorias = await this.prisma.mentoria.count({
      where: { OR: [{ mentorId: id }, { estudianteId: id }] },
    });

    if (mentorias > 0) {
      throw new ConflictException(
        `El usuario ${id} participa en ${mentorias} mentorias; desactivelo en vez de eliminarlo`,
      );
    }

    await this.findOne(id);
    return this.prisma.usuario.delete({ where: { id } });
  }
}
