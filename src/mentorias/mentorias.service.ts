import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import { EstadoMentoria, RolUsuario } from '../generated/prisma/enums.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CerrarMentoriaDto } from './dto/cerrar-mentoria.dto.js';
import { CreateMentoriaDto } from './dto/create-mentoria.dto.js';
import { QueryMentoriaDto } from './dto/query-mentoria.dto.js';

/// Lo que todo listado de mentorias devuelve junto a la fila.
const INCLUIR_PARTES = {
  estudiante: { select: { id: true, nombre: true, email: true } },
  mentor: { select: { id: true, nombre: true, email: true } },
  categoria: { select: { id: true, nombre: true } },
} as const;

@Injectable()
export class MentoriasService {
  constructor(private readonly prisma: PrismaService) {}

  /// Agendar es la operacion transaccional del servicio: comprueba que las
  /// tres partes existen y escribe la mentoria.
  ///
  /// El recurso disputado es la hora del mentor, y esa no se defiende
  /// leyendo la agenda antes de escribir: entre la lectura y la escritura
  /// otra peticion puede tomar el mismo hueco. La defiende el indice unico
  /// (mentor_id, agendada_para), que la base evalua al insertar. Si choca,
  /// la insercion falla, la transaccion se deshace y se responde 409.
  create(dto: CreateMentoriaDto) {
    return this.prisma.$transaction(async (tx) => {
      const mentor = await tx.usuario.findFirst({
        where: { id: dto.mentorId, rol: RolUsuario.MENTOR, activo: true },
        select: { id: true },
      });
      if (!mentor) {
        throw new NotFoundException(
          `No hay un mentor activo con el id ${dto.mentorId}`,
        );
      }

      const estudiante = await tx.usuario.findFirst({
        where: { id: dto.estudianteId, activo: true },
        select: { id: true },
      });
      if (!estudiante) {
        throw new NotFoundException(
          `No hay un estudiante activo con el id ${dto.estudianteId}`,
        );
      }

      const categoria = await tx.categoria.findFirst({
        where: { id: dto.categoriaId, activa: true },
        select: { id: true },
      });
      if (!categoria) {
        throw new NotFoundException(
          `No hay una categoria activa con el id ${dto.categoriaId}`,
        );
      }

      try {
        return await tx.mentoria.create({
          data: {
            estudianteId: dto.estudianteId,
            mentorId: dto.mentorId,
            categoriaId: dto.categoriaId,
            agendadaPara: dto.agendadaPara,
            duracionMin: dto.duracionMin ?? 60,
            notas: dto.notas,
          },
          include: INCLUIR_PARTES,
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw new ConflictException(
            'El mentor ya tiene una mentoria agendada a esa hora',
          );
        }
        throw error;
      }
    });
  }

  async findAll(query: QueryMentoriaDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const where: Prisma.MentoriaWhereInput = {
      ...(query.estado && { estado: query.estado }),
      ...(query.mentorId && { mentorId: query.mentorId }),
      ...(query.estudianteId && { estudianteId: query.estudianteId }),
    };

    // Las dos consultas van juntas para que el total corresponda a la pagina.
    const [data, total] = await this.prisma.$transaction([
      this.prisma.mentoria.findMany({
        where,
        include: INCLUIR_PARTES,
        orderBy: { agendadaPara: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.mentoria.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: number) {
    const mentoria = await this.prisma.mentoria.findUnique({
      where: { id },
      include: INCLUIR_PARTES,
    });
    if (!mentoria) {
      throw new NotFoundException(`La mentoria ${id} no existe`);
    }
    return mentoria;
  }

  /// Las tres transiciones siguen el mismo patron: la condicion de estado
  /// viaja dentro del UPDATE, de modo que dos peticiones simultaneas no
  /// pueden aceptar o cancelar la misma mentoria dos veces. Solo cuando
  /// no se actualizo ninguna fila se lee, y unicamente para saber si el
  /// problema es que no existe (404) o que ya cambio de estado (409).
  aceptar(id: number) {
    return this.transicion(
      id,
      { estado: EstadoMentoria.PENDIENTE },
      { estado: EstadoMentoria.ACEPTADA },
      'Solo se puede aceptar una mentoria pendiente',
    );
  }

  realizar(id: number, dto: CerrarMentoriaDto) {
    return this.transicion(
      id,
      { estado: EstadoMentoria.ACEPTADA },
      { estado: EstadoMentoria.REALIZADA, ...(dto.notas && { notas: dto.notas }) },
      'Solo se puede cerrar una mentoria aceptada',
    );
  }

  cancelar(id: number) {
    return this.transicion(
      id,
      {
        estado: {
          in: [EstadoMentoria.PENDIENTE, EstadoMentoria.ACEPTADA],
        },
      },
      { estado: EstadoMentoria.CANCELADA },
      'La mentoria ya fue realizada o cancelada',
    );
  }

  private transicion(
    id: number,
    desde: Prisma.MentoriaWhereInput,
    hacia: Prisma.MentoriaUpdateManyMutationInput,
    conflicto: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.mentoria.updateMany({
        where: { id, ...desde },
        data: hacia,
      });

      if (count === 0) {
        const existe = await tx.mentoria.findUnique({
          where: { id },
          select: { id: true },
        });
        if (!existe) throw new NotFoundException(`La mentoria ${id} no existe`);
        throw new ConflictException(conflicto);
      }

      return tx.mentoria.findUniqueOrThrow({
        where: { id },
        include: INCLUIR_PARTES,
      });
    });
  }
}
